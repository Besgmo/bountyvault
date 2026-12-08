import { useEffect, useRef } from 'react';
import { CONFIG, feeFor, storageFor } from './config';
import { gnot, short } from './format';
import { go } from './router';
import { Seal } from './Seal';
import { useStore } from './store';
import { Icon, Mark, Notice } from './ui';
import { closeTx, connect, sign, switchNetwork, txStore, walletStore } from './wallet';

const STEPS = ['Review', 'Sign', 'In a block'];

export function TxSheet() {
  const tx = useStore(txStore);
  const wallet = useStore(walletStore);
  const ref = useRef<HTMLDialogElement>(null);
  const open = tx.phase !== 'idle';

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const intent = tx.intent;
  const busy = tx.phase === 'signing' || tx.phase === 'pending';
  const step = tx.phase === 'confirmed' ? 3 : tx.phase === 'pending' ? 2 : tx.phase === 'signing' ? 1 : 0;

  const finish = () => {
    const made = intent?.func === 'CreateBounty' && tx.result;
    closeTx();
    if (made) go(`/b/${tx.result}`);
  };

  return (
    <dialog ref={ref} className="sheet" aria-labelledby="sheet-title" onCancel={(e) => { e.preventDefault(); closeTx(); }}>
      {intent && (
        <div className="sheet-body">
          <header className="sheet-head">
            <h2 id="sheet-title">{intent.title}</h2>
            <button className="icon-button" onClick={tx.phase === 'confirmed' ? finish : closeTx} disabled={busy} aria-label="Close"><Icon name="close" /></button>
          </header>

          <ol className="steps">
            {STEPS.map((s, i) => <li key={s} className={i < step ? 'done' : i === step ? 'on' : ''}>{i < step && <Icon name="check" size={12} />}{s}</li>)}
          </ol>

          {(tx.phase === 'review' || tx.phase === 'rejected' || tx.phase === 'failed') && (
            <>
              <p className="sheet-summary">{intent.summary}</p>
              <dl className="sheet-facts">
                <div><dt>Network</dt><dd>{CONFIG.chainName} <span className="mono muted">{CONFIG.chainId}</span></dd></div>
                <div><dt>Function</dt><dd className="mono">{intent.func}</dd></div>
                <div><dt>Signer</dt><dd className="mono">{wallet.address ? short(wallet.address) : 'not connected'}</dd></div>
                <div className="strong"><dt>Coins sent</dt><dd>{intent.send ? `${gnot(intent.send)} test GNOT` : 'none'}</dd></div>
                <div><dt>Network fee, at most</dt><dd>{gnot(feeFor(intent.func))} test GNOT</dd></div>
                <div><dt>Storage deposit, about</dt><dd>{gnot(storageFor(intent.func))} test GNOT</dd></div>
              </dl>
              {tx.phase === 'rejected' && <Notice tone="warn">{tx.reason}</Notice>}
              {tx.phase === 'failed' && <Notice tone="error"><strong>It did not go through.</strong> {tx.reason}{tx.hash && <span className="mono wrap"> Hash {tx.hash}</span>}</Notice>}
              {wallet.phase === 'wrongNetwork' ? (
                <>
                  <Notice tone="warn">Your wallet is on {wallet.chainId || 'another chain'}. Signing is blocked until it is on {CONFIG.chainName}.</Notice>
                  <button className="button button-wide" onClick={() => void switchNetwork()}>Switch to {CONFIG.chainName}</button>
                </>
              ) : wallet.phase === 'missing' ? (
                <Notice tone="warn">Adena was not found. <a href="https://www.adena.app/" target="_blank" rel="noreferrer noopener">Install Adena</a>, or use the command line steps in the project’s README.</Notice>
              ) : CONFIG.devSigner && wallet.phase !== 'ready' ? (
                <Notice tone="warn">Close this and choose a test account in the top bar.</Notice>
              ) : CONFIG.demo ? (
                <Notice tone="warn">This is a preview with sample data. Signing is switched off here, so nothing is sent.</Notice>
              ) : wallet.phase !== 'ready' ? (
                <button className="button button-wide" onClick={() => void connect()} disabled={wallet.phase === 'connecting'}><Icon name="wallet" /> {wallet.phase === 'connecting' ? 'Waiting for the wallet…' : 'Connect wallet'}</button>
              ) : (
                <button className="button button-plum button-wide" onClick={() => void sign()}>
                  {CONFIG.devSigner ? 'Sign with the test key' : tx.phase === 'review' ? 'Sign in Adena' : 'Try again'}
                </button>
              )}
            </>
          )}

          {busy && (
            <div className="sheet-wait" aria-live="polite">
              <Mark size={72} />
              <p><strong>{tx.phase === 'signing' ? 'Confirm in Adena' : 'Waiting for a block'}</strong></p>
              <p className="muted">{tx.phase === 'signing' ? 'Check the function and the amount there before you sign.' : 'Nothing is final until a block includes it.'}</p>
              {tx.hash && <p className="mono wrap small">{tx.hash}</p>}
            </div>
          )}

          {tx.phase === 'confirmed' && (
            <div className="sheet-done" aria-live="polite">
              <Seal />
              <p><strong>{intent.done}</strong></p>
              <dl className="sheet-facts">
                <div><dt>Block</dt><dd className="mono">{tx.height}</dd></div>
                <div><dt>Transaction</dt><dd className="mono wrap">{tx.hash}</dd></div>
              </dl>
              {CONFIG.devSigner && <p className="muted small">This is the local test chain: the hash exists only on this computer.</p>}
              <button className="button button-wide" onClick={finish}>{intent.func === 'CreateBounty' ? 'Open the bounty' : 'Done'}</button>
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}
