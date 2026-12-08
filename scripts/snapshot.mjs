// Copies what the app can read from the throwaway local chain into
// web/demo/snapshot.json, for the read-only preview (`npm run build:demo`).
// It holds public chain records and the test accounts' addresses; no keys.
//
//   node scripts/snapshot.mjs      (with the local chain running and seeded)
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { read, state } from './lib/chain.mjs';

const { pkg, chainId, accounts } = state();
if (chainId !== 'dev') throw new Error('snapshots are only taken from the local chain');

const answers = {};
// The expressions must be written exactly as web/src/chain.ts writes them.
const ask = async (expr) => (answers[expr] = await read(pkg, expr));
const q = (s) => JSON.stringify(s);

await ask('Stats()');
const ids = [];
let cursor = 0;
do {
  const page = await ask(`ListBounties("", ${cursor}, 20)`);
  ids.push(...page.items.map((b) => b.id));
  cursor = page.next;
} while (cursor);

for (const id of ids) {
  await ask(`GetBounty(${id})`);
  await ask(`ListApplications(${id}, 0, 50)`);
  await ask(`GetActivity(${id}, 0, 50)`);
}

const people = Object.entries(accounts).filter(([name]) => name !== 'deployer').map(([name, address]) => ({ name, address }));
for (const { address } of people) {
  for (const role of ['creator', 'applicant', 'worker', 'arbiter']) await ask(`ListByAccount(${q(address)}, ${q(role)}, 0, 50)`);
}

const out = fileURLToPath(new URL('../web/demo/', import.meta.url));
mkdirSync(out, { recursive: true });
writeFileSync(`${out}snapshot.json`, JSON.stringify({ takenAt: new Date().toISOString(), chainId, pkg, accounts: people, answers }));
console.log(`${ids.length} bounties, ${people.length} test accounts, ${Object.keys(answers).length} answers`);
for (const b of answers['ListBounties("", 0, 20)'].items) console.log(`#${b.id} ${b.status.padEnd(9)} ${b.title}`);
