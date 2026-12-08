// A bounty's category object travels with it: out of its row into its page, and back.
import { stillness } from './motion';

const bountyIn = (url: string) => /#\/b\/(\d+)/.exec(url)?.[1] ?? '';

/** The copy of this bounty's object that is on screen now, if any. */
const onScreen = (id: string) => [...document.querySelectorAll<HTMLElement>(`[data-art="${id}"]`)].find((el) => {
  const box = el.getBoundingClientRect();
  const coin = el.closest('.row-coin'); // shown only while its row is pointed at
  return box.width > 0 && box.bottom > 0 && box.top < innerHeight && (!coin || getComputedStyle(coin).opacity !== '0');
});

let left: { id: string; box: DOMRect } | null = null;

// Registered on import, ahead of React's own listener: the screen being left is still there to measure.
addEventListener('hashchange', (e) => {
  const id = bountyIn(e.newURL) || bountyIn(e.oldURL);
  const el = id && !stillness() ? onScreen(id) : undefined;
  left = el ? { id, box: el.getBoundingClientRect() } : null;
});

/** Called once the new screen is laid out and scrolled to its place. */
export function land() {
  const from = left;
  left = null;
  const target = from && onScreen(from.id);
  const picture = target?.querySelector('img');
  if (!from || !target || !picture) return;
  const to = target.getBoundingClientRect();
  const look = getComputedStyle(target);
  // The still picture flies, even where a live object takes its place on arrival.
  const flyer = document.createElement('span');
  flyer.className = 'carry';
  Object.assign(flyer.style, {
    left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`,
    background: look.backgroundColor, borderRadius: look.borderRadius,
  });
  const image = new Image();
  image.src = picture.src;
  image.style.width = image.style.height = `${(picture.offsetWidth / to.width) * 100}%`;
  flyer.append(image);
  document.body.append(flyer);
  target.style.visibility = 'hidden';
  const done = () => { target.style.visibility = ''; flyer.remove(); };
  const flight = flyer.animate(
    [{ transform: `translate(${from.box.left - to.left}px, ${from.box.top - to.top}px) scale(${from.box.width / to.width})` }, { transform: 'none' }],
    { duration: 520, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'forwards' },
  );
  flight.onfinish = done;
  flight.oncancel = done;
  // A hidden window runs no animations: never leave the object missing.
  setTimeout(done, 900);
}
