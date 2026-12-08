// End to end on the local chain with real signed transactions and real coin
// movements. Run `node scripts/localnet.mjs` first.
//
//   node scripts/e2e.mjs      writes docs/local-e2e-report.md
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { balance, call, query, read, state } from './lib/chain.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { pkg, accounts: a, deploy } = state();
const GNOT = 1_000_000;
const rows = [];
let failed = 0;
function check(label, ok, detail = '') {
  rows.push({ label, ok, detail });
  if (!ok) failed++;
  console.log(`${ok ? '  ok  ' : '  FAIL'} ${label}${detail ? `  [${detail}]` : ''}`);
}
const txs = [];
async function tx(label, account, func, args, opts) {
  const r = await call(account, pkg, func, args, opts);
  check(label, r.ok, r.ok ? `block ${r.height}` : r.reason);
  if (r.ok) txs.push({ label, func, account, hash: r.hash, height: r.height, gasUsed: r.gasUsed, cost: r.totalCost });
  return r;
}
async function refused(label, account, func, args, want, opts) {
  const r = await call(account, pkg, func, args, opts);
  check(label, !r.ok && r.out.includes(want), r.ok ? 'it went through' : want);
}

const vault = (await read(pkg, 'Stats()')).address;
const due = () => Math.floor(Date.now() / 1000) + 3 * 86400;
const before = { vault: await balance(vault), worker: await balance(a.worker), creator: await balance(a.creator) };

console.log(`realm ${pkg}\nescrow account ${vault}`);

// 1. The successful journey (B17, on the local chain).
const created = await tx('create a bounty with 10 GNOT', 'creator', 'CreateBounty',
  ['Document the orchard realm', 'docs', 'Write the README and an example for every exported function. Accepted when each function has a runnable example.', 10 * GNOT, a.arbiter, due()],
  { send: `${10 * GNOT}ugnot` });
const id = created.ret;
check('the realm holds exactly the reward', (await balance(vault)) - before.vault === 10 * GNOT);
await tx('worker applies', 'worker', 'Apply', [id, 'I documented two realms this year. I can deliver in two days.']);
await tx('creator assigns the worker', 'creator', 'AssignWorker', [id, a.worker]);
await refused('creator cannot cancel after assignment', 'creator', 'CancelOpenBounty', [id], 'this bounty is Assigned, not Open');
await tx('worker submits', 'worker', 'SubmitWork', [id, 'https://example.org/orchard-docs/pull/12']);
await refused('a stranger cannot approve', 'applicant', 'ApproveWork', [id], 'only the creator can approve the work');
const wBefore = await balance(a.worker);
await tx('creator approves', 'creator', 'ApproveWork', [id]);
const wAfter = await balance(a.worker);
check('the worker received exactly 10 GNOT', wAfter - wBefore === 10 * GNOT, `${wAfter - wBefore} ugnot`);
check('the realm holds nothing of this bounty', (await balance(vault)) === before.vault);
const paid = await read(pkg, `GetBounty(${id})`);
check('status Paid, escrow 0', paid.status === 'Paid' && paid.escrow === '0' && paid.workerPayout === String(10 * GNOT));
await refused('no second payout', 'creator', 'ApproveWork', [id], 'this bounty is Paid, not Submitted');

// 2. Cancel before assignment.
const c2 = (await tx('create a second bounty (3 GNOT)', 'creator', 'CreateBounty', ['Design a cover', 'design', 'One cover, 1600 by 900. Accepted when the title is readable at 400 px.', 3 * GNOT, a.arbiter, due()], { send: `${3 * GNOT}ugnot` })).ret;
const cBefore = await balance(a.creator);
const cancel = await tx('creator cancels it', 'creator', 'CancelOpenBounty', [c2]);
const cAfter = await balance(a.creator);
const cancelCost = Number(cancel.totalCost.replace(/[^0-9]/g, ''));
check('the creator got exactly 3 GNOT back, net of the costs of that call', cAfter - cBefore === 3 * GNOT - cancelCost, `${cAfter - cBefore} ugnot + ${cancelCost} ugnot of gas and storage deposit`);

// 3. A dispute decided by the arbiter.
const c3 = (await tx('create a third bounty (8 GNOT)', 'creator', 'CreateBounty', ['Fix the pagination bug', 'dev', 'ListRooms skips one entry. Accepted when a test shows every entry exactly once.', 8 * GNOT, a.arbiter, due()], { send: `${8 * GNOT}ugnot` })).ret;
await tx('worker applies', 'worker', 'Apply', [c3, 'I know the avl iteration order.']);
await tx('creator assigns', 'creator', 'AssignWorker', [c3, a.worker]);
await tx('worker submits', 'worker', 'SubmitWork', [c3, 'sha256:4f2c9b0d6a1e8c73']);
await tx('creator disputes', 'creator', 'OpenDispute', [c3, 'The test does not cover the last page.']);
await refused('the creator cannot decide it', 'creator', 'ResolveDispute', [c3, 0, 'mine'], 'only the arbiter can resolve this dispute');
const w3 = await balance(a.worker);
await tx('arbiter gives the worker 6 of 8 GNOT', 'arbiter', 'ResolveDispute', [c3, 6 * GNOT, 'The fix works; the last page test is missing.']);
check('worker received 6 GNOT', (await balance(a.worker)) - w3 === 6 * GNOT);

// 4. Money rules that need no clock.
await refused('a deposit that differs from the reward is refused', 'creator', 'CreateBounty', ['T', 'dev', 'D', 5 * GNOT, a.arbiter, due()], 'attached ugnot does not match the reward', { send: `${4 * GNOT}ugnot` });
await refused('coins on a call that takes none are refused', 'worker', 'Apply', [c2, 'x'], 'this call does not take coins', { send: '5ugnot' });
await refused('an early finalize is refused', 'applicant', 'FinalizeExpired', [id], 'cannot expire');

const stats = await read(pkg, 'Stats()');
check('nothing is left in escrow', stats.escrowed === '0', `escrowed ${stats.escrowed}`);
check('realm balance equals what it owes', (await balance(vault)) === Number(stats.escrowed) + before.vault);
check('gnoweb page renders', (await query('vm/qrender', `${pkg}:bounty/${id}`)).includes('# Document the orchard realm'));

const md = `# Local chain end to end

Run ${new Date().toISOString()} with \`node scripts/e2e.mjs\` against a throwaway local chain (chain id \`dev\`).
**This is not Onyx.** The transaction hashes below exist only on that local chain.

- Realm: \`${pkg}\`
- Escrow account: \`${vault}\`
- Deploy gas used: ${deploy.gasUsed}
- Result: ${rows.length - failed} of ${rows.length} checks passed

## Checks

| Check | Result | Detail |
|---|---|---|
${rows.map((r) => `| ${r.label} | ${r.ok ? 'pass' : 'FAIL'} | ${r.detail.replace(/\|/g, '\\|')} |`).join('\n')}

## Signed transactions

| Step | Function | Signer | Block | Gas used | Gas fee + storage deposit | Hash (local chain) |
|---|---|---|---|---|---|---|
${txs.map((t) => `| ${t.label} | \`${t.func}\` | ${t.account} | ${t.height} | ${t.gasUsed} | ${t.cost} | \`${t.hash}\` |`).join('\n')}
`;
mkdirSync(join(root, 'docs'), { recursive: true });
writeFileSync(join(root, 'docs', 'local-e2e-report.md'), md);
console.log(`\n${rows.length - failed}/${rows.length} checks passed`);
process.exit(failed ? 1 : 0);
