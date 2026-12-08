// Preparing the Onyx deployment. This script never signs and never holds a key:
// it reads public chain data and prints the commands the developer runs.
//
//   node scripts/onyx.mjs status [g1address]   what the testnet says now (read only)
//   node scripts/onyx.mjs plan <g1address>     the exact package, path, costs and commands
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writePackage } from './lib/package.mjs';

const CHAIN_ID = 'onyx-1';
const RPC = 'https://rpc.onyx.testnets.gno.land:443';
const GNOWEB = 'https://onyx.testnets.gno.land';
// Measured by simulating the deploy on a local chain (Gno 1.8.0), 4 December 2026.
const MEASURED = { gasUsed: 49_101_060, storageBytes: 57_331 };
const GAS_WANTED = 55_000_000;
const UGNOT_PER_BYTE = 100;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [command, address] = process.argv.slice(2);
const gnot = (ugnot) => `${(ugnot / 1e6).toFixed(3)} GNOT`;
const isAddress = (s) => /^g1[0-9a-z]{38}$/.test(s ?? '');

async function rpc(method, params = {}) {
  const res = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  if (!res.ok) throw new Error(`${RPC} answered ${res.status}`);
  return (await res.json()).result;
}

async function query(path, data = '') {
  const result = await rpc('abci_query', { path, data: Buffer.from(data).toString('base64'), height: '0', prove: false });
  const base = result?.response?.ResponseBase;
  return { error: base?.Error ? base.Log || 'refused' : '', text: Buffer.from(base?.Data ?? '', 'base64').toString('utf8') };
}

async function status() {
  const s = await rpc('status');
  const live = s?.node_info?.network;
  console.log(`node        ${RPC}`);
  console.log(`chain id    ${live}${live === CHAIN_ID ? '' : `   <-- expected ${CHAIN_ID}: stop`}`);
  console.log(`block       ${s?.sync_info?.latest_block_height} at ${s?.sync_info?.latest_block_time}`);
  console.log(`catching up ${s?.sync_info?.catching_up}`);
  const price = await query('auth/gasprice');
  console.log(`gas price   ${price.error ? 'not answered' : price.text.replace(/\s+/g, ' ')}`);
  if (live !== CHAIN_ID) process.exitCode = 1;
  if (!address) return;
  if (!isAddress(address)) throw new Error('that is not a g1 address');
  const balance = await query(`bank/balances/${address}`);
  console.log(`balance     ${balance.text.replaceAll('"', '') || '0ugnot'}  (${address})`);
  const pkg = `gno.land/r/${address}/bountyvault`;
  const files = await query('vm/qfile', pkg);
  console.log(`package     ${pkg}: ${files.error ? 'not published' : `published (${files.text.split('\n').join(', ')})`}`);
}

function plan() {
  if (!isAddress(address)) throw new Error('usage: node scripts/onyx.mjs plan <g1address of the deployer test account>');
  const pkg = `gno.land/r/${address}/bountyvault`;
  const dir = join(root, 'build', 'onyx-package');
  const files = writePackage(pkg, dir);
  const fee = Math.ceil(GAS_WANTED / 1000);
  const deposit = MEASURED.storageBytes * UGNOT_PER_BYTE;
  const maxDeposit = Math.ceil((deposit * 1.12) / 100_000) * 100_000;
  const tx = `gnokey maketx addpkg -pkgpath "${pkg}" -pkgdir "${dir}" -gas-fee ${fee}ugnot -gas-wanted ${GAS_WANTED} -max-deposit ${maxDeposit}ugnot -broadcast -chainid ${CHAIN_ID} -remote ${RPC}`;
  const path = new URL(`https://${pkg}`).pathname;

  console.log(`ONYX DEPLOYMENT PLAN (nothing has been sent)

chain id     ${CHAIN_ID}
rpc          ${RPC}
deploy path  ${pkg}
signer       ${address}   (a test account with test GNOT only)

package      ${dir}`);
  for (const f of files) console.log(`  ${f.name.padEnd(16)} ${String(f.bytes).padStart(6)} bytes  sha256 ${f.sha256}`);
  console.log(`  total            ${String(files.reduce((s, f) => s + f.bytes, 0)).padStart(6)} bytes

expected cost (measured on a local chain; Onyx may differ)
  gas used          ${MEASURED.gasUsed.toLocaleString('en-US')} of ${GAS_WANTED.toLocaleString('en-US')} asked
  gas fee           ${gnot(fee)}
  storage deposit   ${gnot(deposit)}  (${MEASURED.storageBytes.toLocaleString('en-US')} bytes, capped at ${gnot(maxDeposit)})
  total             ${gnot(fee + deposit)}

commands (gnokey asks for the key's password in your terminal)
  1. node scripts/onyx.mjs status ${address}
  2. simulate, sends nothing:
     ${tx} -simulate only <keyname>
  3. publish, only after you have read the simulation:
     ${tx} <keyname>
  4. check:  node scripts/onyx.mjs status ${address}
     page:   ${GNOWEB}${path}
     if the package was refused: https://gpas.onyx.testnets.gno.land

web app for this realm
  PowerShell:  $env:VITE_REALM_PATH='${pkg}'; npm run build     (in web/)`);
}

if (command === 'status') await status();
else if (command === 'plan') plan();
else {
  console.error('usage: node scripts/onyx.mjs status [g1address] | plan <g1address>');
  process.exitCode = 1;
}
