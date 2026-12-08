// Money is handled as ugnot integers (BigInt), never as floating point.
export const UGNOT = 1_000_000n;

export function gnot(ugnot: string | bigint | number, { digits = 6 } = {}): string {
  const v = BigInt(ugnot);
  const neg = v < 0n;
  const a = neg ? -v : v;
  const whole = (a / UGNOT).toLocaleString('en-US');
  const frac = (a % UGNOT).toString().padStart(6, '0').slice(0, digits).replace(/0+$/, '');
  return `${neg ? '−' : ''}${whole}${frac ? `.${frac}` : ''}`;
}

/** "12.5" GNOT → 12500000n. Returns null for anything that is not a positive amount with at most 6 decimals. */
export function parseGnot(text: string): bigint | null {
  const m = /^\s*(\d{1,9})(?:[.,](\d{0,6}))?\s*$/.exec(text);
  if (!m) return null;
  const v = BigInt(m[1]) * UGNOT + BigInt((m[2] ?? '').padEnd(6, '0') || '0');
  return v > 0n ? v : null;
}

export const short = (address: string) => (address ? `${address.slice(0, 6)}…${address.slice(-4)}` : '—');

export const isAddress = (s: string) => /^g1[0-9a-z]{38}$/.test(s.trim());

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const timeFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
export const day = (at: number) => (at ? dateFmt.format(at * 1000) : '—');
export const stamp = (at: number) => (at ? `${timeFmt.format(at * 1000)} UTC` : '—');

/** Time between two block times, in the two largest units. */
export function span(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d) return h ? `${d}d ${h}h` : `${d}d`;
  if (h) return m ? `${h}h ${m}m` : `${h}h`;
  return m ? `${m}m` : 'under 1m';
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
