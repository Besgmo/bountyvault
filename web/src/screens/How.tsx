import { chain } from '../chain';
import { Story } from '../Story';
import { Words } from '../motion';
import { CONFIG } from '../config';
import { short } from '../format';
import { useRead } from '../store';
import { Address, Icon, Notice } from '../ui';

const RULES = [
  ['The creator accepts the work', '100%', '0%'],
  ['48 hours pass with no acceptance and no dispute', '100%', '0%'],
  ['The creator cancels before assigning anyone', '—', '100%'],
  ['The work deadline passes with nothing submitted', '0%', '100%'],
  ['Dispute: the arbiter decides within 48 hours', 'any share', 'the rest'],
  ['Dispute: the arbiter does not decide in time', 'half, rounded down', 'the rest'],
];

export function How() {
  const stats = useRead('stats', chain.stats);
  return (
    <>
      <header className="page-head" data-reveal data-mask>
        <h1><Words text="How money moves" /></h1>
        <p>The rules are fixed in the realm. No account, ours included, can change a bounty’s terms or take its escrow.</p>
      </header>
      <Story />
      <section className="card">
        <h2>Every way a bounty can end</h2>
        <div className="table-wrap">
          <table className="rules-table">
            <thead><tr><th>What happens</th><th>Worker</th><th>Creator</th></tr></thead>
            <tbody>{RULES.map((r) => <tr key={r[0]}><td>{r[0]}</td><td>{r[1]}</td><td>{r[2]}</td></tr>)}</tbody>
          </table>
        </div>
        <p className="muted small">A realm does not run on a clock. After a deadline someone has to press the button, and anyone can: the result and the recipients are already fixed.</p>
      </section>
      <div className="two">
        <section className="card">
          <h2><Icon name="alert" /> What it cannot do</h2>
          <p>The realm cannot judge whether a design or a pull request is good. That is the creator’s call, then the arbiter’s. The half-and-half fallback is a compromise for this version, not a fair court.</p>
          <p>This is a hackathon build on Gno.land mainnet, so GNOT here is real money. It has not been audited: use small amounts only.</p>
        </section>
        <section className="card">
          <h2><Icon name="lock" /> Check it yourself</h2>
          {CONFIG.realm ? (
            <dl className="parties parties-plain">
              <div><dt>Realm</dt><dd className="mono wrap">{CONFIG.realm.replace(/(g1[0-9a-z]{38})/, (a) => short(a))}</dd></div>
              <div><dt>Escrow account</dt><dd>{stats.data ? <Address value={stats.data.address} label="escrow account" /> : '—'}</dd></div>
              <div><dt>Chain</dt><dd className="mono">{CONFIG.chainId}</dd></div>
              <div><dt>Block</dt><dd className="mono">{stats.data?.height ?? '—'}</dd></div>
            </dl>
          ) : <Notice tone="warn">No realm is configured for this build.</Notice>}
        </section>
      </div>
    </>
  );
}
