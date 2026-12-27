// Fingers on the battlefield, turned into a few plain events. Knows nothing about armies.
export type Touch = {
  /** A finger went down: return true to draw with it, false to move the camera. Asked once it has moved a little. */
  begin(x: number, y: number): boolean;
  draw(x: number, y: number): void;
  /** `ok` false: a second finger landed, so forget it. */
  finish(ok: boolean): void;
  tap(x: number, y: number): void;
  /** From one place on the screen to another, and how much two fingers spread. */
  move(x0: number, y0: number, x1: number, y1: number, zoom: number): void;
};
const SLOP = 11;

export function listen(el: HTMLElement, on: Touch): void {
  const at = new Map<number, { x: number; y: number }>();
  let mode: 'none' | 'wait' | 'draw' | 'move' = 'none', from = { x: 0, y: 0 };
  el.addEventListener('pointerdown', (e) => {
    at.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { el.setPointerCapture(e.pointerId); } catch { /* already gone */ }
    if (at.size === 1) { mode = 'wait'; from = { x: e.clientX, y: e.clientY }; }
    else { if (mode === 'draw') on.finish(false); mode = 'move'; }
  });
  el.addEventListener('pointermove', (e) => {
    const was = at.get(e.pointerId); if (!was) return;
    const now = { x: e.clientX, y: e.clientY };
    if (at.size >= 2) {
      const o = [...at].find(([k]) => k !== e.pointerId)![1], a = Math.hypot(was.x - o.x, was.y - o.y), b = Math.hypot(now.x - o.x, now.y - o.y);
      on.move((was.x + o.x) / 2, (was.y + o.y) / 2, (now.x + o.x) / 2, (now.y + o.y) / 2, a > 10 && b > 10 ? a / b : 1);
    } else {
      if (mode === 'wait' && Math.hypot(now.x - from.x, now.y - from.y) > SLOP) { mode = on.begin(from.x, from.y) ? 'draw' : 'move'; if (mode === 'draw') on.draw(from.x, from.y); }
      if (mode === 'draw') on.draw(now.x, now.y); else if (mode === 'move') on.move(was.x, was.y, now.x, now.y, 1);
    }
    at.set(e.pointerId, now);
  });
  const up = (ok: boolean) => (e: PointerEvent) => {
    if (!at.delete(e.pointerId)) return;
    if (at.size) return; // the finger that stays goes on moving the camera
    if (mode === 'draw') on.finish(ok); else if (mode === 'wait' && ok) on.tap(from.x, from.y);
    mode = 'none';
  };
  el.addEventListener('pointerup', up(true)); el.addEventListener('pointercancel', up(false));
  el.addEventListener('wheel', (e) => { e.preventDefault(); on.move(e.clientX, e.clientY, e.clientX, e.clientY, Math.exp(e.deltaY * 0.0015)); }, { passive: false });
  // iPhones: no magnifier, no pull to refresh, no double-tap zoom
  // (but not on things you press or scroll: a finger that's been stopped here never becomes a click)
  for (const t of ['touchstart', 'touchmove', 'contextmenu', 'selectstart']) document.addEventListener(t, (e) => { if (e.cancelable && !(e.target as HTMLElement).closest?.('button, summary, claude-share, .sheet, #sheet, .card2')) e.preventDefault(); }, { passive: false });
}
