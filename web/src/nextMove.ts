// The one thing waiting for the connected account, picked from the listed bounties.
import { gnot, plural, span } from './format';
import type { BountySummary } from './types';

export interface Move { kicker: string; title: string; text: string; cta: string; href: string; urgent: boolean }

export function nextMove(items: BountySummary[], me: string): Move {
  const left = (at: number, now: number) => (at > now ? `${span(at - now)} left` : 'time has passed');
  const to = (b: BountySummary, kicker: string, text: string, cta: string): Move => ({ kicker, title: b.title, text, cta, href: `#/b/${b.id}`, urgent: true });

  if (me) {
    const dispute = items.find((b) => b.arbiter === me && b.status === 'Disputed');
    if (dispute) return to(dispute, 'A dispute needs your decision', `${gnot(dispute.reward)} test GNOT to split, ${left(dispute.disputeDeadline, dispute.now)}.`, 'Decide the split');
    const review = items.find((b) => b.creator === me && b.status === 'Submitted');
    if (review) return to(review, 'Work is waiting for your review', `${gnot(review.reward)} test GNOT is paid when you accept, ${left(review.reviewDeadline, review.now)}.`, 'Review the work');
    const submit = items.find((b) => b.worker === me && b.status === 'Assigned');
    if (submit) return to(submit, 'You are assigned', `${gnot(submit.reward)} test GNOT is locked for you, ${left(submit.workDeadline, submit.now)}.`, 'Submit your work');
    const pick = items.find((b) => b.creator === me && b.status === 'Open' && b.applications > 0);
    if (pick) return to(pick, `${plural(pick.applications, 'person')} applied`.replace('persons', 'people'), `Pick one before the deadline, ${left(pick.workDeadline, pick.now)}.`, 'Pick a worker');
  }

  const best = items.filter((b) => b.status === 'Open' && b.arbiter !== me && b.creator !== me)
    .sort((a, b) => Number(BigInt(b.reward) - BigInt(a.reward)))[0];
  if (best) {
    return { kicker: 'Largest open reward', title: best.title, text: `${gnot(best.reward)} test GNOT is already locked. Apply and the creator picks.`, cta: 'See the bounty', href: `#/b/${best.id}`, urgent: false };
  }
  return { kicker: 'Start here', title: 'Post the first bounty', text: 'Lock a reward and describe what done looks like.', cta: 'Post a bounty', href: '#/new', urgent: false };
}
