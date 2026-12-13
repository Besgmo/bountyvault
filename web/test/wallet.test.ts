// Wallet behaviour (spec B18) against a stand-in for Adena and for the node. This
// proves what the app does with each answer; it is not a run with the real wallet.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { chain, plainReason, reasonOf } from '../src/chain.ts';
import { CONFIG } from '../src/config.ts';
import { closeTx, connect, propose, sign, txStore, walletStore, type Intent } from '../src/wallet.ts';

const me = `g1${'q'.repeat(38)}`;
const intent: Intent = { func: 'ApproveWork', args: ['7'], send: 0n, title: 'Accept and pay', summary: 'Pays the worker.', done: 'Paid.' };

/** A stand-in for the Adena extension. Every call it receives is recorded. */
function adena(over: { chainId?: string; establish?: object; contract?: object } = {}) {
  const calls: { name: string; value?: any }[] = [];
  const fake = {
    calls,
    AddEstablish: async () => { calls.push({ name: 'AddEstablish' }); return over.establish ?? { status: 'success' }; },
    GetAccount: async () => { calls.push({ name: 'GetAccount' }); return { status: 'success', data: { address: me, chainId: over.chainId ?? CONFIG.chainId } }; },
    DoContract: async (value: any) => { calls.push({ name: 'DoContract', value }); return over.contract ?? { status: 'success', data: { hash: 'AAAA=' } }; },
  };
  (globalThis as any).window = { adena: fake };
  return fake;
}

const b64 = (text: string) => Buffer.from(text).toString('base64');
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
const included = (error?: string) => ({ result: { height: '42', tx_result: { ResponseBase: error ? { Error: {}, Log: `panic: ${error}\n` } : { Data: b64('') } } } });

beforeEach(() => {
  CONFIG.realm = 'gno.land/r/test/bountyvault';
  CONFIG.devSigner = false;
  CONFIG.demo = false;
  walletStore.set({ phase: 'idle', address: '', chainId: '', message: '' });
  txStore.set({ phase: 'idle', intent: null, hash: '', height: 0, reason: '', result: '' });
});

test('without Adena the app says so and signs nothing', async () => {
  (globalThis as any).window = {};
  assert.equal(await connect(), false);
  assert.equal(walletStore.get().phase, 'missing');
});

test('a declined connection stays disconnected and explains why', async () => {
  adena({ establish: { status: 'failure', type: 'CONNECTION_REJECTED' } });
  assert.equal(await connect(), false);
  assert.equal(walletStore.get().phase, 'idle');
  assert.match(walletStore.get().message, /declined/);
});

test('on another network nothing is signed', async () => {
  const wallet = adena({ chainId: 'onyx-1' }); // the testnet, not the configured chain
  assert.equal(await connect(), false);
  assert.equal(walletStore.get().phase, 'wrongNetwork');
  propose(intent);
  await sign();
  assert.equal(wallet.calls.some((c) => c.name === 'DoContract'), false);
  assert.notEqual(txStore.get().phase, 'confirmed');
});

test('closing the request in Adena is a rejection, not a failure or a success', async () => {
  adena({ contract: { status: 'failure', type: 'TRANSACTION_REJECTED' } });
  propose(intent);
  await sign();
  assert.equal(txStore.get().phase, 'rejected');
  assert.match(txStore.get().reason, /Nothing was sent/);
});

test('success is shown only once the transaction is in a block', async () => {
  const wallet = adena();
  let asked = 0;
  const seen: string[] = [];
  const stop = txStore.subscribe(() => seen.push(txStore.get().phase));
  // the first answer is Onyx's own wording for a transaction that is not in a block yet
  globalThis.fetch = async () => json(++asked === 1 ? { error: { code: -32603, message: 'Internal error', data: 'Could not find tx result for hash #0101' } } : included());
  propose(intent);
  await sign();
  stop();
  assert.deepEqual(seen, ['review', 'signing', 'pending', 'confirmed']);
  assert.equal(txStore.get().height, 42);
  assert.equal(txStore.get().hash, 'AAAA=');
  const sent = wallet.calls.find((c) => c.name === 'DoContract')!.value;
  assert.equal(sent.networkInfo.chainId, 'gnoland-1');
  assert.deepEqual(sent.messages[0].value, { caller: me, send: '', pkg_path: CONFIG.realm, func: 'ApproveWork', args: ['7'] });
});

test('a hex hash from Adena is looked up and shown in base64', async () => {
  // what Adena answered on Onyx, and the same bytes as the node takes them
  const hex = '8217047dc19c42049b4eb3c434d394bc7a5b11467fd9765f44ad61fdbf3c0b9e';
  const base64 = 'ghcEfcGcQgSbTrPENNOUvHpbEUZ/2XZfRK1h/b88C54=';
  adena({ contract: { status: 'success', data: { hash: hex } } });
  const asked: string[] = [];
  globalThis.fetch = async (_url, init) => { asked.push(JSON.parse(String(init?.body)).params.hash); return json(included()); };
  propose(intent);
  await sign();
  assert.deepEqual(asked, [base64]);
  assert.equal(txStore.get().hash, base64);
  assert.equal(txStore.get().phase, 'confirmed');
});

test('a call the realm refused in the block is a failure with its reason', async () => {
  adena();
  globalThis.fetch = async () => json(included('only the creator can approve the work'));
  propose(intent);
  await sign();
  assert.equal(txStore.get().phase, 'failed');
  assert.equal(txStore.get().reason, 'Only the creator can approve the work.');
});

test('coins are sent only when the call funds a bounty', async () => {
  const wallet = adena({ contract: { status: 'failure', type: 'TRANSACTION_REJECTED' } });
  propose({ ...intent, func: 'CreateBounty', send: 5_000_000n });
  await sign();
  assert.equal(wallet.calls.find((c) => c.name === 'DoContract')!.value.messages[0].value.send, '5000000ugnot');
  closeTx();
  assert.equal(txStore.get().phase, 'idle');
});

test('the read-only preview never signs', async () => {
  const wallet = adena();
  CONFIG.demo = true;
  propose(intent);
  await sign();
  assert.equal(wallet.calls.length, 0);
});

test('realm answers are decoded, refusals are worded', async () => {
  const answer = JSON.stringify(JSON.stringify({ bounties: 1, title: 'Кава ☕' }));
  globalThis.fetch = async () => json({ result: { response: { ResponseBase: { Data: b64(`(${answer} string)`) } } } });
  assert.deepEqual(await chain.stats(), { bounties: 1, title: 'Кава ☕' });
  globalThis.fetch = async () => json({ result: { response: { ResponseBase: { Error: {}, Log: 'x\npanic: bounty not found\nstack' } } } });
  await assert.rejects(chain.bounty(9), /bounty not found/);
  assert.equal(reasonOf({}), 'The chain gave no reason.');
  assert.equal(plainReason('VM panic: "this bounty is Paid, not Submitted"'), 'This bounty is Paid, not Submitted.');
});

test('a transaction that is not in a block yet reads as nothing, not as an error', async () => {
  globalThis.fetch = async () => json({ error: { code: -32603, message: 'Internal error', data: 'Could not find tx result for hash #0101' } });
  assert.equal(await chain.tx('AQE='), null);
});
