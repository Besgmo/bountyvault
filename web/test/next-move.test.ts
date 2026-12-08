import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextMove } from '../src/nextMove.ts';
import type { BountySummary } from '../src/types.ts';

const [me, other, third] = ['g1me', 'g1other', 'g1third'];
const bounty = (id: number, patch: Partial<BountySummary>): BountySummary => ({
  id, title: `Bounty ${id}`, category: 'dev', status: 'Open', creator: other, worker: '', arbiter: third, reward: '1000000', escrow: '1000000',
  createdAt: 0, workDeadline: 10_000, submittedAt: 0, reviewDeadline: 10_000, disputeDeadline: 10_000, closedAt: 0,
  workerPayout: '0', creatorRefund: '0', applications: 0, now: 100, ...patch,
});

test('a dispute I must decide comes before work I must review', () => {
  const move = nextMove([
    bounty(1, { status: 'Submitted', creator: me }),
    bounty(2, { status: 'Disputed', arbiter: me }),
  ], me);
  assert.equal(move.href, '#/b/2');
  assert.equal(move.urgent, true);
});

test('then review, then my assignment, then picking a worker', () => {
  const pick = bounty(3, { creator: me, applications: 2 });
  const submit = bounty(4, { status: 'Assigned', worker: me });
  const review = bounty(5, { status: 'Submitted', creator: me });
  assert.equal(nextMove([pick, submit, review], me).href, '#/b/5');
  assert.equal(nextMove([pick, submit], me).href, '#/b/4');
  assert.equal(nextMove([pick], me).kicker, '2 people applied');
});

test('a visitor is offered the largest open reward, or posting the first bounty', () => {
  const move = nextMove([bounty(6, { reward: '3000000' }), bounty(7, { reward: '9000000' }), bounty(8, { status: 'Paid', reward: '99000000' })], '');
  assert.equal(move.href, '#/b/7');
  assert.equal(move.urgent, false);
  assert.equal(nextMove([], '').href, '#/new');
});
