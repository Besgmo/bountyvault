// The work deadline: quick spans, a month grid and a time, in the reader's own zone.
import { useState } from 'react';
import { Chevron, Popover } from './Menu';
import { Icon } from './ui';

const WEEK = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const SPANS = [3, 7, 14, 30];

const pad = (n: number) => String(n).padStart(2, '0');
/** `YYYY-MM-DDTHH:mm` in local time, the form the page keeps. */
export const localInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

export function DeadlinePicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const chosen = new Date(value);
  const [month, setMonth] = useState(() => new Date(chosen.getFullYear(), chosen.getMonth(), 1));
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const last = new Date(today.getTime() + 180 * 86400_000);

  const lead = (month.getDay() + 6) % 7; // Monday first
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const pick = (d: Date) => onChange(localInput(new Date(d.getFullYear(), d.getMonth(), d.getDate(), chosen.getHours(), chosen.getMinutes())));
  const shift = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));

  return (
    <Popover className="pop-field" kind="dialog" label="Work deadline"
      trigger={<><span>{chosen.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span><Chevron /></>}>
      {(close) => (
        <div className="calendar">
          <div className="calendar-spans">
            {SPANS.map((n) => (
              <button key={n} type="button" className="chip" onClick={() => {
                const d = new Date(Date.now() + n * 86400_000);
                onChange(localInput(d));
                setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
              }}>{n} days</button>
            ))}
          </div>
          <div className="calendar-head">
            <button type="button" className="icon-button" aria-label="Previous month" disabled={month <= today} onClick={() => shift(-1)}><Icon name="back" size={16} /></button>
            <strong aria-live="polite">{month.toLocaleString('en-GB', { month: 'long', year: 'numeric' })}</strong>
            <button type="button" className="icon-button" aria-label="Next month" disabled={new Date(month.getFullYear(), month.getMonth() + 1, 1) > last} onClick={() => shift(1)}><Icon name="arrow" size={16} /></button>
          </div>
          <div className="calendar-grid">
            {WEEK.map((w) => <span key={w} aria-hidden="true">{w}</span>)}
            {Array.from({ length: lead }, (_, i) => <i key={`lead-${i}`} />)}
            {Array.from({ length: days }, (_, i) => {
              const d = new Date(month.getFullYear(), month.getMonth(), i + 1);
              const on = sameDay(d, chosen);
              return (
                <button key={i} type="button" disabled={d < today || d > last} aria-pressed={on} aria-current={on ? 'date' : undefined}
                  aria-label={d.toDateString()} className={sameDay(d, today) ? 'today' : undefined} onClick={() => pick(d)}>{i + 1}</button>
              );
            })}
          </div>
          <div className="calendar-foot">
            <label>
              <span>Time</span>
              <input type="time" value={`${pad(chosen.getHours())}:${pad(chosen.getMinutes())}`} onChange={(e) => {
                const [h, m] = e.target.value.split(':').map(Number);
                if (h === undefined || m === undefined || Number.isNaN(h)) return;
                onChange(localInput(new Date(chosen.getFullYear(), chosen.getMonth(), chosen.getDate(), h, m)));
              }} />
            </label>
            <button type="button" className="button button-small button-plum" onClick={close}>Done</button>
          </div>
        </div>
      )}
    </Popover>
  );
}
