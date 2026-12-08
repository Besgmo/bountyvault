// One wallet and one transaction at a time.
// wallet.phase: idle | missing | connecting | ready | wrongNetwork
// tx.phase:     idle | review | signing | pending | confirmed | rejected | failed
// Success is shown only after the transaction is in a block without an error.
import { chain, plainReason, txHash } from './chain';
import { CONFIG, GAS, feeFor } from './config';
import { createStore, dataVersion } from './store';

export interface WalletState { phase: 'idle' | 'missing' | 'connecting' | 'ready' | 'wrongNetwork'; address: string; chainId: string; message: string; account?: string }

/** What is about to be signed, in words and in arguments. */
export interface Intent {
  func: string;
  args: string[];
  send: bigint; // ugnot sent with the call
  title: string; // "Fund and publish"
  summary: string; // one sentence about what happens
  done: string; // shown when confirmed
}

export interface TxState { phase: 'idle' | 'review' | 'signing' | 'pending' | 'confirmed' | 'rejected' | 'failed'; intent: Intent | null; hash: string; height: number; reason: string; result: string }

export const walletStore = createStore<WalletState>({ phase: 'idle', address: '', chainId: '', message: '' });
export const txStore = createStore<TxState>({ phase: 'idle', intent: null, hash: '', height: 0, reason: '', result: '' });
export const devAccounts = createStore<{ name: string; address: string }[]>([]);

declare global { interface Window { adena?: any } }

const DEV_KEY = 'bv.devAccount';

export function initWallet() {
  if (CONFIG.devSigner) {
    // A first-time visitor of the preview sees it as the creator, who has the most to look at.
    const saved = localStorage.getItem(DEV_KEY) ?? (CONFIG.demo ? 'creator' : null);
    const found = devAccounts.get().find((a) => a.name === saved);
    if (found) walletStore.set({ phase: 'ready', address: found.address, chainId: CONFIG.chainId, message: '', account: found.name });
    return;
  }
  if (!window.adena) return;
  window.adena.On?.('changedAccount', () => void refreshAccount());
  window.adena.On?.('changedNetwork', () => void refreshAccount());
}

export function selectDevAccount(name: string) {
  const found = devAccounts.get().find((a) => a.name === name);
  if (!found) return;
  localStorage.setItem(DEV_KEY, name);
  walletStore.set({ phase: 'ready', address: found.address, chainId: CONFIG.chainId, message: '', account: name });
  dataVersion.set((n) => n + 1);
}

export function disconnect() {
  localStorage.removeItem(DEV_KEY);
  walletStore.set({ phase: 'idle', address: '', chainId: '', message: '' });
}

async function refreshAccount() {
  const res = await window.adena?.GetAccount();
  const address: string = res?.data?.address ?? '';
  const chainId: string = res?.data?.chainId ?? '';
  if (res?.status === 'failure' || !/^g1[0-9a-z]{38}$/.test(address)) {
    walletStore.set({ phase: 'idle', address: '', chainId: '', message: res?.message ?? '' });
    return false;
  }
  const right = chainId === CONFIG.chainId;
  walletStore.set({ phase: right ? 'ready' : 'wrongNetwork', address, chainId, message: '' });
  return right;
}

/** Connects Adena. It asks for a signature permission only; never for a key or a phrase. */
export async function connect(): Promise<boolean> {
  if (CONFIG.devSigner) return walletStore.get().phase === 'ready';
  if (!window.adena) {
    walletStore.set({ phase: 'missing', address: '', chainId: '', message: 'Adena was not found in this browser.' });
    return false;
  }
  walletStore.set({ phase: 'connecting', address: '', chainId: '', message: '' });
  try {
    const res = await window.adena.AddEstablish('BountyVault');
    if (res?.status === 'failure' && res.type !== 'ALREADY_CONNECTED') {
      walletStore.set({ phase: 'idle', address: '', chainId: '', message: res.type === 'CONNECTION_REJECTED' ? 'You declined the connection in Adena.' : res.message || 'Adena did not connect.' });
      return false;
    }
    return await refreshAccount();
  } catch {
    walletStore.set({ phase: 'idle', address: '', chainId: '', message: 'Adena did not answer.' });
    return false;
  }
}

export async function switchNetwork() {
  const a = window.adena;
  if (!a) return;
  let res = await a.SwitchNetwork(CONFIG.chainId);
  if (res?.status === 'failure' && res.type === 'UNADDED_NETWORK') {
    await a.AddNetwork({ chainId: CONFIG.chainId, chainName: CONFIG.chainName, rpcUrl: CONFIG.rpc });
    res = await a.SwitchNetwork(CONFIG.chainId);
  }
  await refreshAccount();
}

/** Opens the review sheet. Nothing is signed until the person confirms there. */
export function propose(intent: Intent) {
  txStore.set({ phase: 'review', intent, hash: '', height: 0, reason: '', result: '' });
}

export function closeTx() {
  const { phase } = txStore.get();
  if (phase === 'signing' || phase === 'pending') return;
  txStore.set({ phase: 'idle', intent: null, hash: '', height: 0, reason: '', result: '' });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const resultId = (data: string) => /^\((\d+) uint64\)/.exec(data)?.[1] ?? '';

export async function sign() {
  const intent = txStore.get().intent;
  if (!intent || CONFIG.demo) return;
  const set = (patch: Partial<TxState>) => txStore.set((s) => ({ ...s, ...patch }));
  if (walletStore.get().phase !== 'ready' && !(await connect())) return;
  set({ phase: 'signing', reason: '' });
  try {
    if (CONFIG.devSigner) await signWithDevKey(intent, set);
    else await signWithAdena(intent, set);
  } catch (e) {
    set({ phase: 'failed', reason: e instanceof Error ? e.message : 'The call failed.' });
  }
  dataVersion.set((n) => n + 1);
}

async function signWithDevKey(intent: Intent, set: (p: Partial<TxState>) => void) {
  set({ phase: 'pending' });
  const res = await fetch('/__dev/call', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ account: walletStore.get().account, func: intent.func, args: intent.args, send: intent.send ? `${intent.send}ugnot` : '', gas: GAS[intent.func] }),
  });
  const out = await res.json();
  if (!res.ok) throw new Error(out.error || 'The local signer failed.');
  if (!out.ok) set({ phase: 'failed', hash: out.hash, reason: plainReason(out.reason) });
  else set({ phase: 'confirmed', hash: out.hash, height: out.height, result: out.ret });
}

async function signWithAdena(intent: Intent, set: (p: Partial<TxState>) => void) {
  // The network is checked again at the moment of signing.
  if (!(await refreshAccount())) {
    set({ phase: 'review' });
    return;
  }
  const res = await window.adena.DoContract({
    messages: [{
      type: '/vm.m_call',
      value: { caller: walletStore.get().address, send: intent.send ? `${intent.send}ugnot` : '', pkg_path: CONFIG.realm, func: intent.func, args: intent.args },
    }],
    memo: '',
    gasWanted: GAS[intent.func],
    gasFee: feeFor(intent.func),
    networkInfo: { chainId: CONFIG.chainId, rpcUrl: CONFIG.rpc },
  });
  if (res?.status !== 'success') {
    if (res?.type === 'TRANSACTION_REJECTED') set({ phase: 'rejected', reason: 'You closed the request in Adena. Nothing was sent.' });
    else set({ phase: 'failed', reason: plainReason(res?.data?.error?.message || res?.data?.log || res?.message || 'The call failed') });
    return;
  }
  const hash = txHash(res.data?.hash ?? '');
  if (!hash) throw new Error('Adena sent the call but gave no transaction hash.');
  set({ phase: 'pending', hash });
  const started = Date.now();
  while (Date.now() - started < 120_000) {
    const found = await chain.tx(hash).catch(() => null);
    if (found) {
      if (found.error) set({ phase: 'failed', height: found.height, reason: plainReason(found.error) });
      else set({ phase: 'confirmed', height: found.height, result: resultId(found.data) });
      return;
    }
    await sleep(2000);
  }
  throw new Error('No block after two minutes. Look the hash up on gnoweb before trying again.');
}
