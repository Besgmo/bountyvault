// Fills the throwaway local chain with sample bounties in every state, so the app
// has something to show. Sample data made for development: no real people, work
// or money. Run once, right after `node scripts/localnet.mjs`.
//
//   node scripts/seed.mjs
import { call, read, state } from './lib/chain.mjs';

const { pkg, chainId, accounts } = state();
if (chainId !== 'dev') throw new Error('the seed only runs on the local chain');
if ((await read(pkg, 'Stats()')).bounties > 0) throw new Error('this chain already has bounties; restart localnet.mjs first');

const DAY = 86400;
const now = Math.floor(Date.now() / 1000);

async function must(account, func, args, options) {
  const out = await call(account, pkg, func, args, options);
  if (!out.ok) throw new Error(`${account} ${func}(${args[0]}): ${out.reason}`);
  return out;
}

async function bounty(creator, { title, category, reward, days, text }) {
  const ugnot = reward * 1_000_000;
  const out = await must(creator, 'CreateBounty', [title, category, text, ugnot, accounts.arbiter, now + days * DAY], { send: `${ugnot}ugnot` });
  console.log(`#${out.ret} ${title}`);
  return out.ret;
}

const apply = (who, id, message) => must(who, 'Apply', [id, message]);
const assign = (creator, id, who) => must(creator, 'AssignWorker', [id, accounts[who]]);

// Finished first, so the open work is newest and sits at the top of the market.
let id = await bounty('creator', {
  title: 'Document the orchard realm', category: 'docs', reward: 10, days: 6,
  text: 'Write the README for our orchard example realm: what each exported function does, who may call it, and what it returns.\n\nDone means a newcomer can plant and harvest on a local chain by following the page and nothing else.',
});
await apply('worker', id, 'I wrote the setup notes for two realms like this one. I can have a draft in three days.');
await assign('creator', id, 'worker');
await must('worker', 'SubmitWork', [id, 'https://example.org/orchard/readme']);
await must('creator', 'ApproveWork', [id]);

id = await bounty('studio', {
  title: 'Fix the focus order in the wallet sheet', category: 'dev', reward: 3, days: 5,
  text: 'Keyboard users land behind the sheet after signing. Focus should stay inside the sheet while it is open and return to the button that opened it.',
});
await apply('maker', id, 'I can reproduce this. The fix is in how the dialog is opened.');
await assign('studio', id, 'maker');
await must('maker', 'SubmitWork', [id, 'https://example.org/patches/focus-order']);
await must('studio', 'OpenDispute', [id, 'Focus returns correctly, but it still escapes with Shift+Tab.']);
await must('arbiter', 'ResolveDispute', [id, 2_000_000, 'Two of the three cases in the description are fixed. Shift+Tab is not, so two thirds of the reward goes to the worker.']);

id = await bounty('maker', {
  title: 'Short explainer video on escrow states', category: 'other', reward: 7, days: 12,
  text: 'A one-minute screen video that walks through Open, Assigned, Submitted and Paid with captions.',
});
await must('maker', 'CancelOpenBounty', [id]);

id = await bounty('studio', {
  title: 'Write a gnoweb Render for a DAO proposal list', category: 'dev', reward: 15, days: 9,
  text: 'Add Render to a small DAO realm: a list of proposals with status and vote counts, and a page per proposal.\n\nUser text must be escaped. Include tests for the empty list and for a title with Markdown in it.',
});
await apply('worker', id, 'I have written Render functions with paging. Escaping tests included.');
await assign('studio', id, 'worker');
await must('worker', 'SubmitWork', [id, 'https://example.org/dao-render/pull/4']);
await must('studio', 'OpenDispute', [id, 'The per-proposal page is missing; only the list renders.']);

id = await bounty('creator', {
  title: 'Translate the getting-started guide into Ukrainian', category: 'docs', reward: 5, days: 8,
  text: 'Translate the getting-started guide for new Gno developers into Ukrainian. Keep code blocks and command names unchanged.\n\nDeliver a single Markdown file.',
});
await apply('worker', id, 'Native speaker, and I follow the guide often enough to know where it trips people.');
await assign('creator', id, 'worker');
await must('worker', 'SubmitWork', [id, 'https://example.org/guide-uk/getting-started.md']);

id = await bounty('creator', {
  title: 'Add pagination to a bounty list query', category: 'dev', reward: 12, days: 10,
  text: 'The list query returns everything at once. Add a cursor and a limit with a hard maximum, newest first, and keep the JSON shape.\n\nTests must cover the last page and an empty realm.',
});
await apply('maker', id, 'I would use the avl tree reverse iteration and return the next cursor with each page.');
await apply('applicant', id, 'Happy to take this one. I can start today.');
await assign('creator', id, 'maker');

id = await bounty('creator', {
  title: 'Host an onboarding session for new contributors', category: 'community', reward: 8, days: 20,
  text: 'Run a 45-minute online session that takes five newcomers from installing gnokey to their first realm call on a testnet.\n\nDeliverable: the notes and a short summary of where people got stuck.',
});
await apply('applicant', id, 'I run a weekly study group and can bring the participants.');

await bounty('maker', {
  title: 'Icon set for realm statuses', category: 'design', reward: 4, days: 7,
  text: 'Eight status icons (open, assigned, submitted, disputed, paid, settled, refunded, cancelled) on a 24px grid, as SVG, one stroke weight.\n\nThey must stay readable at 16px.',
});

id = await bounty('studio', {
  title: 'Audit checklist for payable functions', category: 'dev', reward: 20, days: 14,
  text: 'A checklist a reviewer can run against any realm function that receives coins: caller checks, sent amount, order of state changes and transfers, events, and what happens on a repeated call.\n\nEach item needs a short failing example and the fix.',
});
await apply('maker', id, 'I have reviewed escrow realms and keep notes I can turn into this.');
await apply('worker', id, 'I would write each item as a gno test so it can be run, not only read.');

id = await bounty('studio', {
  title: 'Design a cover set for a Gno meetup', category: 'design', reward: 6, days: 11,
  text: 'Three cover sizes for a community meetup: event page, social post and slide title.\n\nOriginal work only. Deliver editable sources and PNG exports.',
});
await apply('maker', id, 'I design event identities. I will send two directions first.');
await apply('worker', id, 'I can deliver all three sizes with sources within the week.');

const stats = await read(pkg, 'Stats()');
console.log(`seeded ${stats.bounties} bounties, ${stats.escrowed} ugnot in escrow`);
