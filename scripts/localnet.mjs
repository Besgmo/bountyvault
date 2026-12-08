// Starts a fresh local chain, deploys the realm and keeps running.
//
//   node scripts/localnet.mjs        (Ctrl+C stops it)
//
// Needs gnoland and gnokey v1.8.0 and a gno checkout (see docs/setup.md).
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ACCOUNTS, CHAIN_ID, GNOHOME, GNOLAND, GNOROOT, RPC, RUN, addpkg, ensureKeys, saveState, waitForNode } from './lib/chain.mjs';
import { writePackage } from './lib/package.mjs';

const node = join(RUN, 'node');
mkdirSync(RUN, { recursive: true });
rmSync(node, { recursive: true, force: true }); // every start is a new chain
rmSync(join(RUN, 'state.json'), { force: true });
mkdirSync(node, { recursive: true });

console.log('accounts');
const addr = await ensureKeys();

const balances = join(node, 'balances.txt');
const base = readFileSync(join(GNOROOT, 'gno.land', 'genesis', 'genesis_balances.txt'), 'utf8');
writeFileSync(balances, `${base.trimEnd()}\n${ACCOUNTS.map((n) => `${addr[n]}=1000000000ugnot # ${n}`).join('\n')}\n`);

console.log('node (first start replays the example packages, about a minute)');
const log = openSync(join(node, 'node.log'), 'w');
const child = spawn(GNOLAND, ['start', '--lazy', '--chainid', CHAIN_ID, '--data-dir', join(node, 'data'),
  '--genesis', join(node, 'genesis.json'), '--genesis-balances-file', balances,
  '--skip-genesis-sig-verification', '--gnoroot-dir', GNOROOT, '--log-level', 'error'],
{ cwd: node, stdio: ['ignore', log, log], env: { ...process.env, GNOROOT, GNOHOME } });
child.on('exit', (code) => { console.log(`node stopped (${code}); see ${join(node, 'node.log')}`); process.exit(code ?? 1); });
const stop = () => { child.kill(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

await waitForNode();

// The realm goes under the deployer's own address, which needs no name registration.
const pkg = `gno.land/r/${addr.deployer}/bountyvault`;
const dir = join(node, 'pkg');
writePackage(pkg, dir);

console.log(`deploy ${pkg}`);
const out = await addpkg('deployer', pkg, dir);
if (!out.ok) {
  console.error(out.out.slice(0, 4000));
  child.kill();
  process.exit(1);
}
saveState({ pkg, rpc: RPC, chainId: CHAIN_ID, accounts: addr, deploy: { hash: out.hash, gasUsed: out.gasUsed }, startedAt: new Date().toISOString() });
console.log(`ready: ${RPC}  (deploy gas ${out.gasUsed})`);
if (!existsSync(join(RUN, 'state.json'))) process.exit(1);
