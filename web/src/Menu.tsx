// A dropdown with a keyboard: the button opens a panel, arrows move, Enter picks,
// Escape or a click outside closes. `Popover` is the shell, `Menu` the list.
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Icon } from './ui';

export function Popover({ trigger, label, className = '', align = 'left', kind = 'menu', children }: {
  trigger: ReactNode; label: string; className?: string; align?: 'left' | 'right'; kind?: 'menu' | 'dialog';
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const close = () => { setOpen(false); button.current?.focus(); };

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    // Opens upwards when there is no room below, and takes the keyboard.
    const box = root.current!.getBoundingClientRect();
    const height = panel.current!.offsetHeight;
    setUp(box.bottom + height + 12 > innerHeight && box.top > height + 12);
    const first = ['[aria-checked="true"]', '[aria-current="date"]', '[role^="menuitem"]', 'button', 'input']
      .map((query) => panel.current!.querySelector<HTMLElement>(query)).find(Boolean);
    first?.focus({ preventScroll: true });
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const keys = (e: KeyboardEvent) => {
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (kind !== 'menu') return;
    if (e.key === 'Tab') { setOpen(false); return; }
    const items = [...panel.current!.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const to = e.key === 'ArrowDown' ? at + 1 : e.key === 'ArrowUp' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    items[(to + items.length) % items.length]?.focus();
  };

  return (
    <div className={`pop ${className}`} ref={root} onKeyDown={keys}>
      <button ref={button} type="button" className="pop-trigger" aria-label={label} aria-haspopup={kind} aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={() => setOpen((v) => !v)} onKeyDown={(e) => { if (e.key === 'ArrowDown' && !open) { e.preventDefault(); setOpen(true); } }}>
        {trigger}
      </button>
      {open && (
        <div ref={panel} id={id} role={kind} aria-label={label} className={`pop-panel pop-${align}${up ? ' pop-up' : ''}`}>
          {children(close)}
        </div>
      )}
    </div>
  );
}

export interface Item {
  key: string;
  label: ReactNode;
  hint?: string;
  icon?: ReactNode;
  checked?: boolean;
  danger?: boolean;
  /** A small heading above this item. */
  group?: string;
  href?: string;
  onSelect?: () => void;
}

export function Menu({ items, ...rest }: { items: Item[]; trigger: ReactNode; label: string; className?: string; align?: 'left' | 'right' }) {
  return (
    <Popover {...rest}>
      {(close) => items.map((item) => {
        const inside = (
          <>
            {item.icon}
            <span className="item-text">{item.label}{item.hint && <small>{item.hint}</small>}</span>
            {item.checked && <span className="item-tick"><Icon name="check" size={12} /></span>}
          </>
        );
        const props = {
          className: item.danger ? 'item item-danger' : 'item',
          role: item.checked === undefined ? 'menuitem' : 'menuitemradio',
          'aria-checked': item.checked,
          tabIndex: -1,
          onClick: () => { item.onSelect?.(); close(); },
        };
        return (
          <div key={item.key} role="none">
            {item.group && <p className="item-group" role="presentation">{item.group}</p>}
            {item.href ? <a href={item.href} {...props}>{inside}</a> : <button type="button" {...props}>{inside}</button>}
          </div>
        );
      })}
    </Popover>
  );
}

/** The chevron of a trigger that opens a list. */
export const Chevron = () => <svg className="chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>;
