// Smoke, dust, sparks and petals: made from what happens in the battle, drawn by each look its own way.
import type { Sim } from '../sim.ts';
import { height, land, streamY } from '../land.ts';

export type Puff = { kind: 'smoke' | 'dust' | 'flash' | 'spark' | 'splash' | 'petal' | 'wisp' | 'ember' | 'slash' | 'blot'; x: number; y: number; h: number; vx: number; vy: number; vh: number; size: number; grow: number; t: number; T: number; seed: number };

export class Fx {
  puffs: Puff[] = [];
  /** What drifts through the air. */
  air: 'petal' | 'wisp';
  constructor(air: 'petal' | 'wisp') { this.air = air; }
  add(kind: Puff['kind'], x: number, y: number, h: number, vx: number, vy: number, vh: number, size: number, grow: number, T: number): void {
    if (this.puffs.length < (kind === 'smoke' || kind === 'flash' ? 700 : 560)) this.puffs.push({ kind, x, y, h, vx, vy, vh, size, grow, t: 0, T, seed: Math.random() });
  }
  update(sim: Sim, dt: number): void {
    const r = (n: number) => (Math.random() - 0.5) * n;
    if (land.sky === 'rain') for (let i = 0; i < 2; i++) if (Math.random() < dt * 40) { const x = r(100), y = r(160) - 6; this.add('splash', x, y, height(x, y) + 0.2, 0, 0, 0.6, 0.18, 0.9, 0.3); }
    for (const e of sim.events) {
      const h = height(e.x, e.y);
      if (e.t === 'gun') {
        const c = Math.cos(e.f), s = Math.sin(e.f);
        this.add('flash', e.x + c * 2.6, e.y + s * 2.6, h + 2, 0, 0, 0, 1.5, 0, 0.09);
        for (let i = 0; i < 3; i++) if (Math.random() < 0.62) this.add('smoke', e.x + c * (2.8 + i), e.y + s * (2.8 + i), h + 2, c * (3 - i) + r(1), s * (3 - i) + r(1), 0.4 + Math.random() * 0.5, 0.8 + i * 0.25, 0.9, 2.4 + Math.random() * 2.2);
      } else if (e.t === 'charge') for (let i = 0; i < 3; i++) this.add('dust', e.x + r(2), e.y + r(2), h + 0.4, r(4), r(4), 1, 0.8, 1.6, 0.9);
      else if (e.t === 'clash') {
        if (Math.random() < 0.35) this.add('spark', e.x, e.y, h + 2, r(4), r(4), 3, 0.35, 0, 0.18);
        if ((e.kind === 'sword' || e.kind === 'general' || e.kind === 'giant' || e.kind === 'guard' || e.kind === 'ranger') && Math.random() < 0.6) this.add('slash', e.x, e.y, h + 2, Math.cos(e.f) * 2, Math.sin(e.f) * 2, 0, e.kind === 'giant' ? 3.4 : 1.5, 1.5, 0.2);
      } else if (e.t === 'die') for (let i = 0; i < 4; i++) this.add('blot', e.x, e.y, h + 1.8, r(6), r(6), 2 + Math.random() * 3, 0.1 + Math.random() * 0.16, 0, 0.55);
      else if (e.t === 'land' && Math.random() < 0.3) this.add('dust', e.x, e.y, h + 0.2, 0, 0, 0.5, 0.35, 0.8, 0.4);
      else if (e.t === 'gate') for (let i = 0; i < 26; i++) this.add('dust', e.x + r(9), e.y + r(3), h + Math.random() * 5, r(6), r(6), 1.5, 1.2, 1.8, 1.6);
      else if (e.t === 'splash') this.add('splash', e.x, e.y, h + 0.5, r(2), r(2), 2.5, 0.5, 0.8, 0.4);
    }
    for (const u of sim.units) if (u.state !== 'gone') for (const m of u.men) {
      const v = Math.hypot(m.vx, m.vy);
      if (v > 7 && Math.random() < dt * 3 && (!u.side || u.seen)) this.add(land.sky === 'rain' ? 'splash' : 'dust', m.x - m.vx * 0.12, m.y - m.vy * 0.12, height(m.x, m.y) + 0.3, r(1), r(1), 0.6, 0.6, 1.5, 0.9);
    }
    for (const a of sim.shots) if (a.fire && Math.random() < dt * 14) { const k = a.t / a.T; this.add('ember', a.x0 + (a.x1 - a.x0) * k, a.y0 + (a.y1 - a.y0) * k, a.h0 + (a.h1 - a.h0) * k + 4 * k * (1 - k) * a.T * a.T * 2.6, 0, 0, 0.5, 0.45, -0.4, 0.4); }
    const snow = land.season === 'snow', sky = land.sky ?? 'clear'; if (sky === 'clear' && Math.random() < dt * (this.air === 'petal' ? (snow ? 40 : 9) : 4)) {
      if (this.air === 'petal') this.add('petal', -55 + Math.random() * 100, -70 + Math.random() * 140, 14, (snow ? 1.4 : 3.5) + r(2), r(2), snow ? -1.8 : -1.3, snow ? 0.24 : 0.34, 0, 9);
      else { const x = r(110), y = land.stream && Math.random() < 0.5 ? streamY(x) + r(14) : 20 + Math.random() * 70; this.add('wisp', x, y, height(x, y) + 1.5, r(1.4), r(1.4), 0.35, 0.8, 0, 6); }
    }
    for (const f of land.props) if (f.kind === 'fire') { const h = height(f.x, f.y);
      if (Math.random() < dt * 9) this.add('ember', f.x + r(0.7), f.y + r(0.7), h + 1.2, 0.3 + r(0.6), r(0.6), 1.5 + Math.random() * 1.3, 0.16, -0.05, 1.6);
      if (Math.random() < dt * 1.3) this.add('smoke', f.x + r(0.3), f.y + r(0.3), h + 2.6, 0.4, 0.3, 1.5, 0.45, 0.5, 4.6);
    }
    let n = 0;
    for (const p of this.puffs) {
      if ((p.t += dt) >= p.T) continue;
      const drag = p.kind === 'smoke' || p.kind === 'dust' ? Math.exp(-1.6 * dt) : 1;
      p.vx *= drag; p.vy *= drag;
      p.x += (p.vx + (p.kind === 'smoke' ? 0.9 : 0)) * dt; p.y += p.vy * dt; p.h += p.vh * dt; p.size = Math.max(0.05, p.size + p.grow * dt * (p.kind === 'smoke' ? Math.max(0.25, 1 - p.t / 2) : 1));
      if (p.kind === 'spark' || p.kind === 'splash' || p.kind === 'blot') p.vh -= 12 * dt;
      this.puffs[n++] = p;
    }
    this.puffs.length = n;
  }
}
