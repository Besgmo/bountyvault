// The account control: connect, switch network, or a menu for the connected account.
import { CONFIG } from './config';
import { short } from './format';
import { Chevron, Menu, type Item } from './Menu';
import { useStore } from './store';
import { Avatar, Icon } from './ui';
import { connect, devAccounts, disconnect, selectDevAccount, switchNetwork, walletStore } from './wallet';

export function AccountMenu({ bare = false }: { bare?: boolean }) {
  const wallet = useStore(walletStore);
  const accounts = useStore(devAccounts);

  if (!CONFIG.devSigner) {
    if (wallet.phase === 'wrongNetwork') return <button className="button button-danger button-small" onClick={() => void switchNetwork()}><Icon name="alert" /> Switch network</button>;
    if (wallet.phase !== 'ready') return <button className="button button-line" onClick={() => void connect()} disabled={wallet.phase === 'connecting'}><Icon name="wallet" /> <span>{wallet.phase === 'connecting' ? 'Connecting' : 'Connect'}</span></button>;
  }

  const current = accounts.find((a) => a.name === wallet.account);
  const items: Item[] = [];
  if (CONFIG.devSigner) {
    accounts.forEach((a, i) => items.push({
      key: a.name, group: i === 0 ? (CONFIG.demo ? 'Sample accounts' : 'Local test accounts') : undefined, label: a.name, hint: short(a.address),
      icon: <Avatar address={a.address} size={30} />, checked: a.name === wallet.account, onSelect: () => selectDevAccount(a.name),
    }));
  }
  if (wallet.address) {
    items.push(
      { key: 'copy', group: 'This account', label: 'Copy address', hint: short(wallet.address), icon: <span className="item-icon"><Icon name="copy" size={15} /></span>, onSelect: () => void navigator.clipboard?.writeText(wallet.address).catch(() => {}) },
      { key: 'mine', label: 'My bounties', href: '#/mine', icon: <span className="item-icon"><Icon name="brief" size={15} /></span> },
      { key: 'work', label: 'My work', href: '#/work', icon: <span className="item-icon"><Icon name="check" size={15} /></span> },
      { key: 'out', label: 'Disconnect', danger: true, icon: <span className="item-icon"><Icon name="close" size={15} /></span>, onSelect: disconnect },
    );
  }

  return (
    <Menu className={bare ? 'pop-account pop-bare' : 'pop-account'} align="right" label="Account" items={items}
      trigger={wallet.address ? (
        <>
          <Avatar address={wallet.address} size={30} />
          <span className="account-name">{current ? current.name : <span className="mono">{short(wallet.address)}</span>}</span>
          <Chevron />
        </>
      ) : (
        <>
          <span className="avatar avatar-none"><Icon name="wallet" size={16} /></span>
          <span className="account-name">Test account</span>
          <Chevron />
        </>
      )} />
  );
}
