// A picture for each kind of unit: once as smooth shapes, once in pixels.
import type { Kind } from './units.ts';

const LINES: Record<Kind, { line: string; fill?: string }> = {
  spear: { line: 'M4 21 L17 7', fill: 'M14.5 7 L21.5 1.5 L17.5 10 Z' },
  guard: { line: 'M3 22 L15 9', fill: 'M13 7.5 Q14.5 2 21.5 1 Q23 8.5 16.6 11.2 Z' },
  ranger: { line: 'M5 2.5 Q15 5 14.5 12 Q15 19 5 21.5 M5 2.5 L5 21.5 M11.5 21.5 L21 6 M10.5 16.5 L16.5 20.5' },
  sword: { line: 'M3.5 20.5 L7.5 16.5 M5.5 13 L11 18.5 M8.5 15.5 Q16.5 10 20.5 3' },
  bow: { line: 'M6 2.5 Q19 5 18 12 Q19 19 6 21.5 M6 2.5 L6 21.5 M2.5 12 L20 12', fill: 'M17.5 8.6 L23 12 L17.5 15.4 Z' },
  gun: { line: 'M8 8.5 L22 8.5 M12.5 11 L11.5 14.5', fill: 'M1.5 9 L9 7 L16 7 L16 10.5 L9 11 L3 15.5 Z' },
  horse: { line: '', fill: 'M6 22 C6 15 7 10.5 10.5 7.5 L10.5 2.5 L14 6 C18.5 7 20.5 11 22 14.5 L18.5 17.5 L14 14 C13.8 17 17.5 18.5 17.5 22 Z' },
  general: { line: 'M12 13 L12 22.5', fill: 'M12 1.5 C19 1 21.5 5.5 19.5 9.5 C18 12 14.5 11.8 12 14.5 C9.5 11.8 6 12 4.5 9.5 C2.5 5.5 5 1 12 1.5 Z' },
  giant: { line: '', fill: 'M3 1.5 L8.5 7 Q12 5.6 15.5 7 L21 1.5 L20 13 Q18 21.5 12 22.5 Q6 21.5 4 13 Z' },
};
export function drawIcon(c: CanvasRenderingContext2D, k: Kind, x: number, y: number, s: number, colour: string): void {
  c.save(); c.translate(x, y); c.scale(s / 24, s / 24); c.strokeStyle = c.fillStyle = colour; c.lineWidth = 2.4; c.lineCap = 'round'; c.lineJoin = 'round';
  const i = LINES[k]; if (i.line) c.stroke(new Path2D(i.line)); if (i.fill) c.fill(new Path2D(i.fill)); c.restore();
}
const BITS: Record<Kind, string> = {
  spear: '........#|.......##|......##.|.....#...|....#....|...#.....|..#......|.#.......|#........',
  guard: '.....####|....#####|....####.|....###..|...##....|..#......|.#.......|#........|.........',
  ranger: '.##....##|.#.#...##|.#..#.##.|.#..###..|.#..##...|.#.####..|.#.#.....|.##......|.........',
  sword: '.......#.|.......##|......##.|......##.|.....##..|.#..##...|..###....|..##.....|##..#....',
  bow: '.###.....|.#..##...|.#....#..|.#....#.#|#########|.#....#.#|.#....#..|.#..##...|.###.....',
  gun: '.........|.........|...######|.########|####.....|###.#....|#........|.........|.........',
  horse: '...#.....|...##....|..#####..|..######.|.########|.####.###|.###.....|.####....|.#####...',
  general: '..#####..|.#######.|#########|#########|.#######.|...###...|....#....|....#....|....#....',
  giant: '#.......#|##.....##|.#######.|.#######.|.#..#..#.|.#######.|.#.#.#.#.|..#####..|...###...',
};
/** 9 by 9 squares of side `p`. */
export function drawBits(c: CanvasRenderingContext2D, k: Kind, x: number, y: number, p: number, colour: string): void {
  c.fillStyle = colour;
  BITS[k].split('|').forEach((row, j) => [...row].forEach((b, i) => { if (b === '#') c.fillRect(x + i * p, y + j * p, p, p); }));
}
