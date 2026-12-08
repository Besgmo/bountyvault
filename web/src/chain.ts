// Reads the realm through the node's vm/qeval query. The chain is the source of
// truth: nothing is cached beyond what is on screen.
import { CONFIG, snapshot } from './config';
import type { ActivityEntry, Application, Bounty, BountySummary, Page, Role, Stats, Status } from './types';

export class ChainError extends Error {}

const toBase64 = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));
const fromBase64 = (b64: string) => new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));

/** A transaction hash as the node takes it. Adena can give it in hex, the lookup wants base64. */
export const txHash = (hash: string) =>
  /^[0-9a-f]{64}$/i.test(hash) ? btoa(String.fromCharCode(...hash.match(/../g)!.map((pair) => parseInt(pair, 16)))) : hash;

async function rpc(method: string, params: Record<string, unknown>): Promise<any> {
  let res: Response;
  try {
    res = await fetch(CONFIG.rpc, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
  } catch {
    throw new ChainError(`The ${CONFIG.chainName} node could not be reached.`);
  }
  if (!res.ok) throw new ChainError(`The ${CONFIG.chainName} node answered ${res.status}.`);
  return res.json();
}

/** The last panic text of a failed query or transaction. */
export function reasonOf(base: any): string {
  const text = [base?.Log, base?.Error?.Message, typeof base?.Error === 'string' ? base.Error : ''].filter(Boolean).join('\n');
  const panics = [...text.matchAll(/panic:\s*([^\n]+)/g)];
  if (panics.length) return panics[panics.length - 1][1].trim();
  return text.split('\n').find(Boolean)?.slice(0, 200) || 'The chain gave no reason.';
}

async function json<T>(expr: string): Promise<T> {
  if (!CONFIG.realm) throw new ChainError('No realm is configured yet.');
  if (CONFIG.demo) {
    const stored = snapshot.answers[expr];
    // A query the snapshot never asked has the realm's empty answer.
    return structuredClone(stored ?? (expr.startsWith('List') || expr.startsWith('GetActivity') ? { items: [], next: 0 } : null)) as T;
  }
  const j = await rpc('abci_query', { path: 'vm/qeval', data: toBase64(`${CONFIG.realm}.${expr}`), height: '0', prove: false });
  const base = j?.result?.response?.ResponseBase;
  if (!base) throw new ChainError('The node did not answer the query.');
  if (base.Error) throw new ChainError(reasonOf(base));
  const text = fromBase64(base.Data ?? '');
  const m = /^\(("(?:[^"\\]|\\.)*") string\)$/s.exec(text);
  if (!m) throw new ChainError('The realm answered in a form this page does not read.');
  return JSON.parse(JSON.parse(m[1])) as T;
}

const q = (s: string) => JSON.stringify(s);

export const chain = {
  stats: () => json<Stats>('Stats()'),
  list: (status: Status | '', cursor = 0, limit = 50) => json<Page<BountySummary>>(`ListBounties(${q(status)}, ${cursor}, ${limit})`),
  byAccount: (address: string, role: Role, cursor = 0, limit = 50) => json<Page<BountySummary>>(`ListByAccount(${q(address)}, ${q(role)}, ${cursor}, ${limit})`),
  bounty: (id: number) => json<Bounty | null>(`GetBounty(${id | 0})`),
  applications: (id: number, cursor = 0) => json<Page<Application>>(`ListApplications(${id | 0}, ${cursor}, 50)`),
  activity: (id: number) => json<Page<ActivityEntry>>(`GetActivity(${id | 0}, 0, 50)`),

  /** Coin balance of an account, in ugnot. */
  async balance(address: string): Promise<bigint> {
    const j = await rpc('abci_query', { path: `bank/balances/${address}`, data: '', height: '0', prove: false });
    const data = j?.result?.response?.ResponseBase?.Data;
    const m = data ? /(\d+)ugnot/.exec(fromBase64(data)) : null;
    return m ? BigInt(m[1]) : 0n;
  },

  /** A transaction by base64 hash: null while it is not in a block yet. */
  async tx(hash: string): Promise<{ height: number; error: string | null; data: string } | null> {
    const j = await rpc('tx', { hash });
    if (j?.error) {
      // Onyx words it "Could not find tx result for hash …" while the transaction is not in a block.
      if (/not found|not exist|could not find/i.test(JSON.stringify(j.error))) return null;
      throw new ChainError('The node could not look the transaction up.');
    }
    const r = j?.result;
    if (!r) return null;
    const base = r.tx_result?.ResponseBase ?? r.deliver_tx?.ResponseBase ?? {};
    return { height: Number(r.height), error: base.Error ? reasonOf(base) : null, data: base.Data ? fromBase64(base.Data) : '' };
  },
};

/** Words for the refusals the realm can give, shown instead of the raw panic. */
export function plainReason(reason: string): string {
  const r = reason.replace(/^.*?panic:\s*/, '').replace(/^"|"$/g, '');
  const first = r.charAt(0).toUpperCase() + r.slice(1);
  return /[.!?]$/.test(first) ? first : `${first}.`;
}
