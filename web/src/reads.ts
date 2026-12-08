// The reads a screen asks for, by cache key, so the preloader can ask for them first.
import { chain } from './chain';
import type { BountySummary, Role } from './types';

export const PAGE = 20;

/** The first `pages` pages of the list, newest first. */
export async function readList(pages: number) {
  const items: BountySummary[] = [];
  let next = 0;
  for (let i = 0; i < pages; i++) {
    const page = await chain.list('', next, PAGE);
    items.push(...page.items);
    next = page.next;
    if (!next) break;
  }
  return { items, next };
}

export type View = 'created' | 'work' | 'arbitration';

const ROLES: Record<View, Role[]> = { created: ['creator'], work: ['worker', 'applicant'], arbitration: ['arbiter'] };

/** One account's bounties for a "My …" screen, the ones that need it first. */
export async function readMine(view: View, me: string) {
  if (!me) return [] as BountySummary[];
  const pages = await Promise.all(ROLES[view].map((role) => chain.byAccount(me, role)));
  const seen = new Map<number, BountySummary>();
  for (const p of pages) for (const b of p.items) seen.set(b.id, b);
  const urgent = (b: BountySummary) => (view === 'arbitration' && b.status === 'Disputed' ? 2 : b.closedAt ? 0 : 1);
  return [...seen.values()].sort((a, b) => urgent(b) - urgent(a) || b.id - a.id);
}

export const mineKey = (view: View, me: string) => `mine-${view}-${me}`;
