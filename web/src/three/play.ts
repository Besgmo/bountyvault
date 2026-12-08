// How an object answers the pointer: it leans toward it wherever it is on the page, swells
// when pointed at, turns with a drag and keeps turning, and jumps when clicked or tapped.

const clamp = (v: number) => Math.max(-1, Math.min(1, v));
const TURN = Math.PI * 2;

/** `faces`: the object has a front, so after a spin it comes to rest facing it again. */
export function play(el: HTMLElement, faces = false) {
  const want = { x: 0, y: 0, over: 0 };
  const now = { x: 0, y: 0, hover: 0, turn: 0, pop: 0 };
  let spin = 0; // radians a frame at 60 frames a second
  let jump = 1; // how far through the last jump, 1 = done
  let drag: { x: number; far: number } | null = null;

  const look = (e: PointerEvent) => {
    if (drag) {
      const dx = e.clientX - drag.x;
      drag.x = e.clientX;
      drag.far += Math.abs(dx);
      spin = dx * 0.012;
      now.turn += spin;
    }
    if (e.pointerType === 'touch' && !drag) return;
    const box = el.getBoundingClientRect();
    if (!box.width) return;
    const reach = Math.max(box.width, 420);
    want.x = clamp((e.clientX - box.left - box.width / 2) / reach);
    want.y = clamp((e.clientY - box.top - box.height / 2) / reach);
  };
  const enter = (e: PointerEvent) => { if (e.pointerType === 'mouse') want.over = 1; };
  const leave = () => { want.over = 0; };
  const down = (e: PointerEvent) => {
    drag = { x: e.clientX, far: 0 };
    el.style.cursor = 'grabbing';
    el.setPointerCapture(e.pointerId);
  };
  const up = () => {
    if (drag && drag.far < 6) { jump = 0; spin = 0.3; }
    drag = null;
    el.style.cursor = 'grab';
  };
  const cancel = () => { drag = null; el.style.cursor = 'grab'; };

  el.style.cursor = 'grab';
  addEventListener('pointermove', look, { passive: true });
  el.addEventListener('pointerenter', enter);
  el.addEventListener('pointerleave', leave);
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', cancel);

  return {
    step(dt: number) {
      const k = Math.min(1, dt * 7);
      now.x += (want.x - now.x) * k;
      now.y += (want.y - now.y) * k;
      now.hover += (want.over - now.hover) * k;
      if (!drag) {
        now.turn += spin * dt * 60;
        spin *= 0.94 ** (dt * 60);
        if (faces && Math.abs(spin) < 0.02) now.turn += (Math.round(now.turn / TURN) * TURN - now.turn) * Math.min(1, dt * 3);
      }
      jump = Math.min(1, jump + dt / 0.5);
      now.pop = Math.sin(jump * Math.PI);
      return now;
    },
    dispose() {
      removeEventListener('pointermove', look);
      el.removeEventListener('pointerenter', enter);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', cancel);
      el.style.cursor = '';
    },
  };
}
