export type Status =
  | 'Open' | 'Assigned' | 'Submitted' | 'Disputed'
  | 'Paid' | 'Settled' | 'Refunded' | 'Cancelled';

export type Category = 'dev' | 'design' | 'docs' | 'community' | 'other';

export const CATEGORIES: { id: Category; label: string }[] = [
  { id: 'dev', label: 'Development' },
  { id: 'design', label: 'Design' },
  { id: 'docs', label: 'Docs' },
  { id: 'community', label: 'Community' },
  { id: 'other', label: 'Other' },
];

export const categoryLabel = (c: string) => CATEGORIES.find((x) => x.id === c)?.label ?? c;

/** Amounts arrive as ugnot strings; times as unix seconds of block time. */
export interface BountySummary {
  id: number;
  title: string;
  category: Category;
  status: Status;
  creator: string;
  worker: string;
  arbiter: string;
  reward: string;
  escrow: string;
  createdAt: number;
  workDeadline: number;
  submittedAt: number;
  reviewDeadline: number;
  disputeDeadline: number;
  closedAt: number;
  workerPayout: string;
  creatorRefund: string;
  applications: number;
  now: number;
  excerpt?: string;
}

export interface Bounty extends BountySummary {
  description: string;
  submissionRef: string;
  disputeReason: string;
  disputedBy: string;
  resolutionReason: string;
  reviewPeriod: number;
  disputePeriod: number;
}

export interface Application { bountyId: number; applicant: string; message: string; createdAt: number }

export interface ActivityEntry { bountyId: number; action: string; actor: string; at: number; height: number; status: Status }

export interface Page<T> { items: T[]; next: number }

export interface Stats {
  address: string;
  bounties: number;
  escrowed: string;
  paidOut: string;
  refunded: string;
  counts: Record<Status, string | number>;
  reviewPeriod: number;
  disputePeriod: number;
  now: number;
  height: number;
}

export type Role = 'creator' | 'applicant' | 'worker' | 'arbiter';
