// The people you meet in camp, and what stands about there. Each is drawn round its feet, facing right, a man being about 100 tall.
import { hash } from '../util.ts';
import { Brush, type Cut, INK, type P } from './brush.ts';

const SKIN = '#ecc49c', STRAW = '#dcb768', STRAW_D = '#b98d45', WOOD = '#9a6a42', STEEL = '#cfd6de', GOLD = '#e8b23c', RED = '#cf4630', NAVY = '#2f4f7d', PAPER = '#f4ead2', HAIR = '#29222c';
type Cloth = { colour: string; cut?: Cut; mark?: string; size?: number };
type Hat = 'kasa' | 'jingasa' | 'topknot' | 'band' | 'bald' | 'hood' | 'helmet' | 'brim' | 'grey' | 'scarf';
type Arms = 'fold' | 'hold' | 'hip' | 'carry';
export type Who = { robe: Cloth; legs: Cloth & { wide?: boolean }; sash?: string; collar?: string; arms: Arms; hat: Hat; skin?: string; beard?: boolean; over?: (b: Brush) => void; behind?: (b: Brush) => void; front?: (b: Brush) => void };
const how = (c: Cloth) => ({ cut: c.cut, mark: c.mark, size: c.size });

function legs(b: Brush, w: Who): void {
  const l = w.legs;
  if (l.wide) { // hakama: wide, pleated, over the feet
    for (const x of [-9, 9]) b.shape([[x - 7, -1], [x - 4, -5], [x + 5, -5], [x + 10, -2], [x + 9, 1], [x - 6, 1]], PAPER, { line: 1.1 }).stroke([[x + 3, -5], [x + 5, -2]], 1);
    b.shape([[-10, -54, 1], [10, -54, 1], [14, -34], [21, -5, 1], [8, -2], [2, -5], [-6, -2], [-19, -5, 1], [-13, -34]], l.colour, how(l));
    b.stroke([[2, -50], [3, -30], [2, -5]], 1.7).stroke([[-4, -50], [-7, -28], [-11, -5]], 1.1).stroke([[7, -50], [10, -28], [14, -6]], 1.1).stroke([[-7, -48], [-11, -26], [-15, -7]], 0.9);
  } else {
    const leg = (x: number, k: number) => { // breeches to the knee, wrapped shins, straw sandals
      b.shape([[x - 3, -3], [x - 2, -7], [x + 4, -7], [x + 9, -2.6], [x + 9, 0], [x - 4, 0]], SKIN, { line: 1.1 }).stroke([[x - 5, 0.4], [x + 2, 1], [x + 10, 0.2]], 2.2, STRAW_D).stroke([[x + 2, -5.5], [x + 5, -1]], 1, STRAW_D);
      b.shape([[x - 4.4, -22, 1], [x + 4.4, -22, 1], [x + 4.6, -14], [x + 3.4, -5, 1], [x - 2.8, -5, 1], [x - 5, -14]], PAPER, { line: 1.2 }); for (const y of [-18, -13.5, -9]) b.stroke([[x - 4.4, y + 1.4], [x + 4.2, y - 1]], 0.8);
      b.shape([[x - 7 * k, -50, 1], [x + 7 * k, -50, 1], [x + 7.4, -34], [x + 5.2, -20, 1], [x - 5.4, -20, 1], [x - 8, -34]], l.colour, how(l));
    };
    leg(-7, 0.7); leg(6, 0.9);
  }
}
function torso(b: Brush, w: Who): void {
  b.shape([[-10, -80], [0, -84], [9, -81], [13, -70], [12, -52, 1], [-11, -52, 1], [-14, -68]], w.robe.colour, how(w.robe));
  b.shape([[-3, -84, 1], [2, -84, 1], [8, -66], [6, -57, 1], [2, -57, 1], [2, -68]], w.collar ?? PAPER, { line: 1 }).shape([[7, -84, 1], [10, -82, 1], [7, -72], [1, -62, 1], [-1, -65, 1], [4, -74]], w.collar ?? PAPER, { line: 1 });
  if (w.sash) b.shape([[-11.6, -57, 1], [12, -57.6, 1], [12.4, -50, 1], [-11.6, -49.6, 1]], w.sash, { line: 1.2 });
}
/** The near arm, in a wide sleeve. */
function arm(b: Brush, w: Who): void {
  const s = w.robe, skin = w.skin ?? SKIN;
  if (w.arms === 'fold') { b.shape([[-15, -73], [-8, -78], [0, -71], [12, -67], [17, -61], [14, -53], [2, -51], [-9, -52], [-16, -60]], s.colour, how(s)).stroke([[-3, -71], [4, -63], [13, -58]], 1.4).stroke([[-10, -62], [-2, -56], [6, -54]], 1); return; }
  if (w.arms === 'hip') { b.shape([[-9, -80], [-2, -77], [-4, -68], [-13, -63], [-3, -58], [-5, -53], [-19, -58], [-22, -65], [-16, -75]], s.colour, how(s)); b.dot(-2.5, -55.5, 3.1, skin, 1.1); return; }
  b.dot(18.6, -61, 3.6, skin, 1.2).stroke([[17, -63], [21, -62.4]], 0.8).stroke([[17, -60.4], [21.4, -60]], 0.8);
  b.shape([[-11, -79], [-3, -80], [3, -71], [16, -66, 1], [17, -56, 1], [9, -47], [2, -50], [-7, -54], [-14, -66]], s.colour, how(s)).stroke([[-5, -66], [2, -61], [13, -60]], 1.1);
}
export function head(b: Brush, w: Who): void {
  const s = w.skin ?? SKIN, h = w.hat;
  if (h !== 'hood') b.shape([[-3, -88, 1], [6, -88, 1], [6, -80, 1], [2, -77], [-3, -80, 1]], s, { line: 1.1 });
  b.shape([[-6, -99], [2, -102], [9, -99], [10.6, -94], [12.9, -90.4], [10.6, -89], [10.8, -85.6], [7, -82], [0, -83], [-5, -87], [-7.6, -94]], s, { line: 1.4 });
  if (w.beard) b.shape([[1, -84.4], [6, -86.6], [10.6, -86.2], [10, -82], [6, -78], [2, -80]], h === 'grey' || h === 'bald' ? '#ddd8d0' : HAIR, { line: 0.9 });
  b.stroke([[4.6, -93], [7, -93.8], [9.8, -93]], 1.5).stroke([[4, -96.4], [7, -97.6], [10, -96.6]], 1.7, h === 'grey' ? '#8d8890' : INK).stroke([[7, -86.6], [10.2, -86.9]], 1.2, '#9c3a2c').stroke([[-3.4, -93], [-1.6, -94.6], [-1, -91.6], [-2.6, -89.8]], 1);
  if (h === 'topknot' || h === 'grey' || h === 'band' || h === 'scarf') {
    const c = h === 'grey' ? '#c9c4c4' : HAIR;
    if (h !== 'scarf') b.shape([[-3, -90, 1], [-1.6, -96], [2, -100.6], [8.6, -99.4, 1], [3, -104.6], [-5, -103.4], [-9.6, -97], [-7.4, -88.6]], c, { line: 1 });
    if (h === 'topknot' || h === 'grey') b.shape([[-6, -102], [-9, -108], [-5, -110], [3, -108.6], [6, -106], [0, -105], [-1, -102.6]], c, { line: 1 }).stroke([[-6.6, -103.6], [-2, -104.6]], 1.6, PAPER);
    if (h === 'band') b.shape([[-8.6, -98, 1], [2, -101], [10, -97.6, 1], [10.2, -94.8, 1], [2, -97.8], [-8.4, -94.4, 1]], PAPER, { line: 1 }).shape([[-8, -96], [-15, -99], [-18, -95], [-13, -94], [-17, -89], [-11, -90]], PAPER, { line: 1 });
    if (h === 'scarf') b.shape([[-3, -90, 1], [-2, -95], [3, -98.6], [10.4, -96.4, 1], [9, -102], [1, -106], [-7, -103], [-10, -95], [-8, -87]], '#6c7f4c', { line: 1.3, cut: 'dots', mark: PAPER, size: 5 }).shape([[-8, -90], [-14, -88], [-16, -82], [-10, -83], [-7, -86]], '#6c7f4c', { line: 1.1 });
  } else if (h === 'kasa') b.shape([[-20, -92, 1], [-6, -103], [2, -112, 1], [10, -103], [25, -91, 1], [12, -88.6], [-7, -89]], STRAW, { line: 1.6 }).stroke([[2, -110], [-10, -92]], 1, STRAW_D).stroke([[2, -110], [2, -90]], 1, STRAW_D).stroke([[2, -110], [14, -91]], 1, STRAW_D).stroke([[-13, -97], [2, -95], [17, -96.6]], 0.8, STRAW_D);
  else if (h === 'jingasa') b.shape([[-19, -94, 1], [-6, -102], [2, -109], [10, -102], [23, -93, 1], [11, -91], [-7, -91.4]], NAVY, { line: 1.6 }).stroke([[-12, -96.6], [2, -99], [16, -96]], 1.1, '#5f86b5').crest(3, -101.4, 3.1, PAPER);
  else if (h === 'bald') b.stroke([[-6, -101], [0, -103]], 0.8, '#fff');
  else if (h === 'hood') b.shape([[-2, -84], [-1, -94], [4, -99.4], [10, -97, 1], [9, -104], [0, -108], [-10, -102], [-13, -88], [-14, -76], [-2, -72], [9, -76], [6, -80]], PAPER, { line: 1.5 }).stroke([[-7, -100], [-8, -88], [-6, -78]], 1);
  else if (h === 'brim') b.shape([[-22, -97], [-8, -101.6], [11, -101], [25, -96], [12, -94.6], [-10, -94.4]], '#4a3a48', { line: 1.5 }).shape([[-8, -100, 1], [-6, -113], [3, -114.6], [10, -111], [11, -100, 1]], '#4a3a48', { line: 1.5 }).shape([[-8, -103, 1], [11, -103, 1], [11, -99.6, 1], [-8, -99.6, 1]], RED, { line: 0.9 }).shape([[-6, -108], [-16, -121], [-24, -118], [-20, -108], [-10, -103]], PAPER, { line: 1.1 });
  else if (h === 'helmet') { b.shape([[-7, -101], [-20, -92], [-19, -82], [-8, -81, 1], [-3, -92, 1]], '#2e3550', { line: 1.4 }); for (const y of [-94, -89.4, -85]) b.stroke([[-17, y + 1], [-6, y - 2.4]], 1.1, RED); b.shape([[-9, -96, 1], [-8, -106], [2, -112], [11, -106], [13, -96, 1], [2, -99]], '#2e3550', { line: 1.6 }).shape([[1, -99.4], [13, -96.4, 1], [16, -94.6, 1], [2, -96.4]], RED, { line: 1.1 }); b.shape([[6, -103], [-3, -115], [-2, -127], [2, -117], [9, -108], [17, -115], [22, -125], [21, -112], [11, -102]], GOLD, { line: 1.3 }).dot(8, -104.6, 2.6, GOLD, 1.1); }
}
export function person(b: Brush, w: Who): void { w.behind?.(b); legs(b, w); torso(b, w); w.over?.(b); head(b, w); w.front?.(b); arm(b, w); }

// ---- things in their hands and on their backs
const pole = (x: number, y0: number, y1: number, lean = 0) => (b: Brush) => { b.shape([[x - 1.3, y0, 1], [x + 1.3, y0, 1], [x + lean + 1.1, y1, 1], [x + lean - 1.1, y1, 1]], WOOD, { line: 1 }); };
export const spear = (x: number, top: number, lean = 0) => (b: Brush) => { pole(x, 1, top, lean)(b); const y = top, q = x + lean; b.shape([[q - 2.6, y + 1], [q - 2.4, y - 10], [q, y - 19, 1], [q + 2.6, y - 10], [q + 2.6, y + 1]], STEEL, { line: 1.2 }).shape([[q - 2.4, y + 1, 1], [q + 2.4, y + 1, 1], [q + 3.4, y + 8], [q, y + 11, 1], [q - 3.4, y + 8]], RED, { line: 1 }); };
/** A sword in its sheath, through the sash. */
export const swords = (b: Brush) => { for (const [d, l] of [[0, 1], [4.4, 0.72]]) { b.shape([[8 * l + 6, -61 - d * 0.6, 1], [10, -58 - d * 0.6, 1], [-14, -45 + d * 0.4], [-35 * l, -36 + d, 1], [-36 * l, -39 + d, 1], [-14, -49 + d * 0.4]], '#7a2f35', { line: 1.2 }); b.shape([[9, -61.6 - d, 1], [11, -58 - d, 1], [23 * l + 2, -66 - d, 1], [21 * l + 2, -70 - d, 1]], '#3a3444', { line: 1, cut: 'checks', mark: PAPER, size: 2.4 }); b.dot(9.4, -60 - d, 3, GOLD, 1); } };
export const quiver = (b: Brush) => { for (let i = 0; i < 6; i++) { const x = -18 - i * 2.2; b.stroke([[x + 9, -62], [x, -96 - (i % 3) * 2]], 1.3, WOOD).shape([[x + 1.4, -92], [x - 2.4, -98], [x - 3, -106], [x + 1, -103], [x + 3, -96]], i % 2 ? PAPER : RED, { line: 0.8 }); } b.shape([[-24, -78, 1], [-9, -84, 1], [-3, -60], [-7, -47, 1], [-16, -45, 1]], '#7a4c2c', { line: 1.4, cut: 'bars', mark: '#5a3520', size: 5 }); };

/** Who brings what. The names are the offers' (run.ts). */
export const GUESTS: Record<string, (b: Brush) => void> = {
  // a farmer in his straw coat
  farmers: (b) => person(b, { robe: { colour: '#8a9a5b' }, legs: { colour: '#5e6b46' }, arms: 'hold', hat: 'kasa', beard: true, behind: spear(18.6, -118), over: (q) => q.shape([[-10, -81], [0, -84], [10, -81], [15, -66], [18, -43], [9, -39], [1, -42], [-8, -38], [-18, -42], [-16, -64]], STRAW, { cut: 'straw', mark: STRAW_D, size: 8 }), front: (q) => q.shape([[-12, -80], [0, -76], [11, -80], [13, -68], [6, -63], [-2, -66], [-10, -62], [-15, -69]], '#e8c983', { cut: 'straw', mark: STRAW_D, size: 6, line: 1.2 }) }),
  // a monk who has read everything and would still rather fight
  monks: (b) => person(b, { robe: { colour: '#33303f' }, legs: { colour: PAPER, wide: true }, sash: '#c98a2c', arms: 'hold', hat: 'hood', behind: (q) => { q.shape([[17.2, 1, 1], [20, 1, 1], [20.4, -122, 1], [18, -122, 1]], '#7a2f35', { line: 1 }).shape([[17.4, -122, 1], [21.4, -122, 1], [24, -138], [32, -153, 1], [20, -147], [16.6, -134]], STEEL, { line: 1.4 }).stroke([[20.4, -125], [22, -138], [29, -150]], 0.9, '#8d97a6').shape([[15.6, -122, 1], [22.8, -122, 1], [22.4, -119, 1], [16, -119, 1]], GOLD, { line: 0.9 }); }, over: (q) => { q.shape([[-12, -78, 1], [0, -75], [12, -78, 1], [13, -58], [12, -52, 1], [-12, -52, 1], [-14, -62]], '#26324c', { line: 1.4, cut: 'bars', mark: '#5f86b5', size: 5 }); for (let i = 0; i < 9; i++) { const a = 0.35 + i * 0.3; q.dot(1 + Math.cos(a) * 10.5, -77 + Math.sin(a) * 13, 1.9, '#8a4a2a', 0.8); } } }),
  // he'd rather shoot you, but he doesn't mind the other thing
  yumi: (b) => person(b, { robe: { colour: '#46618c', cut: 'hemp', mark: '#6f92bd', size: 5 }, legs: { colour: '#26324c', wide: true }, sash: RED, arms: 'hold', hat: 'helmet', behind: (q) => { quiver(q); swords(q); q.stroke([[16, -2], [27, -36], [21, -62], [27, -98], [10, -138]], 3.6, '#3a2430').stroke([[25, -28], [23, -46]], 4, RED).stroke([[23, -70], [25.6, -86]], 4, RED).stroke([[16, -2], [15.6, -62], [10, -138]], 0.9); }, over: (q) => { q.shape([[-12, -78, 1], [0, -74], [12, -78, 1], [13, -58], [12, -52, 1], [-12, -52, 1], [-14, -62]], '#26324c', { line: 1.5 }).stroke([[-12, -66], [0, -64], [13, -66]], 1, RED).crest(3, -70, 4.6, GOLD); for (const x of [-13, -4.6, 4]) q.shape([[x, -52, 1], [x + 8.6, -52, 1], [x + 9.4, -39, 1], [x - 0.8, -39, 1]], '#26324c', { line: 1.2, cut: 'bars', mark: RED, size: 4.4 }); } }),
  // a swordsman nobody pays
  ronin: (b) => person(b, { robe: { colour: '#3d3a52', cut: 'stripes', mark: '#575372', size: 4 }, legs: { colour: '#8a7f78', wide: true }, sash: '#c9b48a', arms: 'fold', hat: 'topknot', beard: true, behind: swords }),
  hunters: (b) => person(b, { robe: { colour: '#a8794a' }, legs: { colour: '#6b5138' }, sash: '#4e6a4a', arms: 'hold', hat: 'scarf', behind: (q) => { quiver(q); q.stroke([[14, -4], [27, -34], [21, -60], [26, -92], [9, -122]], 3.6, '#7a3f28').stroke([[14, -4], [15, -62], [9, -122]], 0.9); }, over: (q) => q.shape([[-12, -80], [-3, -83], [-1, -66], [-3, -46], [-9, -42], [-15, -46], [-16, -66]], '#6f4a30', { cut: 'straw', mark: '#4c3020', size: 6 }) }),
  // her best horse comes along (see `horse`)
  herd: (b) => person(b, { robe: { colour: '#b9573f', cut: 'checks', mark: '#a24632', size: 5 }, legs: { colour: '#3f4a6a' }, sash: NAVY, arms: 'hold', hat: 'kasa' }),
  // a trader from over the sea
  guns: (b) => person(b, { robe: { colour: '#a83a34', cut: 'stripes', mark: '#c9583f', size: 7 }, legs: { colour: '#d2a040', cut: 'stripes', mark: '#b27f2c', size: 5 }, sash: '#3a3444', arms: 'hold', hat: 'brim', skin: '#f0cdaa', beard: true, behind: (q) => q.shape([[16, 0, 1], [23, -1, 1], [22, -16], [20.6, -24, 1], [20, -108, 1], [17, -108, 1], [17, -24, 1]], WOOD, { line: 1.2 }).shape([[18, -26, 1], [20.4, -26, 1], [20, -112, 1], [18, -112, 1]], '#5a6078', { line: 0.9 }), front: (q) => { for (let i = 0; i < 6; i++) q.dot(-6 + i * 3.2, -81.6 + Math.sin(i * 1.1) * 1.6, 3, PAPER, 1); } }),
  captain: (b) => armour(b, false),
  fletcher: (b) => person(b, { robe: { colour: '#7f8fa8' }, legs: { colour: '#4c5a70' }, sash: STRAW_D, arms: 'carry', hat: 'grey', beard: true, behind: quiver, front: (q) => { for (let i = 0; i < 7; i++) { const y = -57 - i * 1.8; q.stroke([[-14, y + 7], [40, y - 7 - i * 0.6]], 1.2, WOOD).shape([[30, y - 7], [36, y - 10.6], [43, y - 10], [38, y - 5]], i % 2 ? RED : PAPER, { line: 0.7 }); } } }),
  smith: (b) => person(b, { robe: { colour: PAPER }, legs: { colour: NAVY }, sash: '#5a3a28', arms: 'hold', hat: 'band', skin: '#d9a678', behind: (q) => q.shape([[17.6, -62, 1], [20.6, -62, 1], [25, -96], [33, -122, 1], [22, -100]], STEEL, { line: 1.3 }).stroke([[21.6, -66], [24.6, -96], [31, -117]], 1, '#8d97a6').shape([[17, -47, 1], [20, -47, 1], [21, -62, 1], [18, -62, 1]], '#3a3444', { line: 1 }).dot(19.4, -64.6, 4, GOLD, 1.1, 1.6), over: (q) => q.shape([[-7, -70, 1], [9, -70, 1], [13, -48], [15, -22, 1], [-11, -22, 1], [-11, -48]], '#8a5a36', { line: 1.4 }) }),
  // he brings one along to show you: planks, a strut, and your crest already on it
  boards: (b) => person(b, { robe: { colour: '#b08a5a', cut: 'stripes', mark: '#94713f', size: 6 }, legs: { colour: '#4c5a70' }, sash: NAVY, arms: 'hold', hat: 'band', skin: '#d9a678', behind: (q) => q.shape([[-34, -6, 1], [-6, -2, 1], [-9, -98, 1], [-34, -102, 1]], '#d2a468', { line: 1.6, cut: 'stripes', mark: '#b0814c', size: 7, fade: '#a9793f' }).shape([[-34, -72, 1], [-8, -69, 1], [-8.4, -59, 1], [-34, -62, 1]], NAVY, { line: 1.1 }).crest(-23, -84, 5.4, INK), front: (q) => q.stroke([[17, -44], [24, -82]], 3, WOOD).shape([[17, -86, 1], [32, -82, 1], [30, -73, 1], [16, -77, 1]], '#4a4552', { line: 1.3 }) }),
  // she'll be you, for one night only: a mask on her head and your colours over her arm
  actors: (b) => person(b, { robe: { colour: '#d98a5a', cut: 'waves', mark: '#f0b98a', size: 5 }, legs: { colour: '#6a4a80', wide: true, cut: 'dots', mark: '#b79ac8', size: 6 }, sash: '#5f8f8a', arms: 'fold', hat: 'topknot', behind: (q) => q.stroke([[-12, -72], [-22, -40], [-20, -14]], 11, NAVY).stroke([[-12, -72], [-22, -40], [-20, -14]], 2, '#5f86b5'), front: (q) => q.shape([[2, -108], [-7, -122, 1], [3, -117], [12, -124, 1], [14, -108], [8, -99]], PAPER, { line: 1.4 }).stroke([[2, -111], [5, -110]], 1.5, RED).stroke([[9, -110], [12, -111]], 1.5, RED).dot(7.6, -103, 1.5, INK).shape([[16, -64], [20, -86], [34, -92], [44, -84], [44, -72], [30, -62]], RED, { line: 1.5 }).dot(33, -78, 6, GOLD).stroke([[17, -62], [27, -72]], 1.2, INK) }),
  spears: (b) => person(b, { robe: { colour: NAVY }, legs: { colour: '#3a4560' }, sash: PAPER, arms: 'hold', hat: 'jingasa', behind: (q) => { spear(13, -134, -7)(q); spear(18.6, -150)(q); spear(24, -130, 8)(q); }, over: plate }),
  drill: (b) => { drum(b); person(b, { robe: { colour: NAVY, cut: 'waves', mark: '#5f86b5', size: 5 }, legs: { colour: PAPER }, sash: RED, arms: 'carry', hat: 'band', behind: (q) => q.stroke([[16, -60], [31, -76]], 2.6, WOOD), front: (q) => q.stroke([[18, -62], [35, -58]], 2.8, WOOD) }); },
  healer: (b) => person(b, { robe: { colour: '#5f7f74' }, legs: { colour: '#48635b', wide: true }, sash: '#d9b45a', arms: 'hold', hat: 'hood', behind: (q) => { q.shape([[-30, -84, 1], [-10, -84, 1], [-10, -50, 1], [-30, -50, 1]], '#a8683c', { line: 1.5 }); for (const y of [-76, -67, -58]) q.stroke([[-29, y], [-11, y]], 1).dot(-20, y - 4, 1.2, GOLD); pole(18.6, 1, -116)(q); q.dot(18.6, -121, 5, 'rgba(0,0,0,0)', 1.8); for (const x of [-3, 3]) q.dot(18.6 + x, -116, 2, GOLD, 0.9); }, over: (q) => q.shape([[-11, -80], [-2, -84], [8, -66], [13, -52, 1], [4, -52, 1], [-6, -66]], '#d9b45a', { cut: 'bars', mark: '#b98d3c', size: 6, line: 1.2 }) }),
};
/** An iron plate with your crest on it. */
export function plate(b: Brush): void { b.shape([[-12, -78, 1], [0, -74], [12, -78, 1], [13, -58], [12, -52, 1], [-12, -52, 1], [-14, -62]], '#26324c', { line: 1.5 }).stroke([[-12, -64], [0, -62], [13, -64]], 1, '#5f86b5').crest(3, -67, 5, GOLD); for (const x of [-13, -4.6, 4]) b.shape([[x, -52, 1], [x + 8.6, -52, 1], [x + 9.4, -39, 1], [x - 0.8, -39, 1]], '#26324c', { line: 1.2, cut: 'bars', mark: RED, size: 4.4 }); }
function drum(b: Brush): void { b.stroke([[32, 0], [46, -34]], 3.2, WOOD).stroke([[60, 0], [44, -34]], 3.2, WOOD).shape([[33, -76], [52, -81], [60, -76], [61, -40], [52, -34], [33, -38]], '#a83a34', { line: 1.6 }).shape([[34, -78], [40, -70], [41, -57], [40, -43], [34, -36], [28, -43], [26, -57], [28, -70]], PAPER, { line: 1.5 }).crest(33.6, -57, 8, INK); for (let i = 0; i < 6; i++) b.dot(43 + (i % 2) * 1.5, -74 + i * 7.4, 1.1, GOLD); }
/** Full armour, helmet and all. `sat`: on a camp stool, a fan on his knee. */
export function armour(b: Brush, sat: boolean): void {
  const lace = (p: P[], n = 5) => b.shape(p, '#2e3550', { line: 1.4, cut: 'bars', mark: RED, size: n }), D = sat ? 26 : 0, c = b.c;
  if (sat) {
    b.stroke([[-16, 0], [8, -27]], 3, WOOD).stroke([[10, 0], [-15, -27]], 3, WOOD).shape([[-18, -29, 1], [12, -29, 1], [12, -25, 1], [-18, -25, 1]], RED, { line: 1.3 });
    for (const [x, d] of [[25, 0], [17, 2]]) { b.shape([[x - 4, d - 2], [x - 3, d - 7], [x + 4, d - 7], [x + 12, d - 3], [x + 12, d], [x - 4, d]], '#3a3444', { line: 1.3 }).shape([[x - 6, d - 27, 1], [x + 5, d - 27, 1], [x + 5, d - 5, 1], [x - 4, d - 5, 1]], '#26324c', { line: 1.4, cut: 'stripes', mark: GOLD, size: 5 }); b.shape([[-14, -38], [6, -40 + d], [x + 4, -37 + d], [x + 7, -28 + d], [x - 4, -24 + d], [-10, -25]], '#b9453a', { line: 1.4, cut: 'hemp', mark: '#d98a5a', size: 4 }); }
  } else { swords(b); legs(b, { legs: { colour: '#b9453a', cut: 'hemp', mark: '#d98a5a', size: 4 }, robe: { colour: NAVY }, arms: 'hold', hat: 'helmet' }); }
  c.save(); c.translate(0, D);
  b.shape([[-15, -82], [-7, -84], [-13, -60], [-20, -34, 1], [-31, -31, 1], [-23, -60]], '#e8dcc0', { line: 1.5 }); // the coat behind
  b.shape([[-10, -80], [0, -84], [10, -80], [14, -68], [12, -52, 1], [-12, -52, 1], [-14, -68]], '#26324c', { line: 1.5 }).stroke([[-12, -70], [0, -68], [13, -70]], 1, RED).stroke([[-12, -62], [0, -60], [13, -62]], 1, RED).crest(4, -73.6, 4.6, GOLD);
  for (const x of [-13, -4.4, 4.2]) lace([[x, -53, 1], [x + 8.6, -53, 1], [x + 10, sat ? -40 : -34, 1], [x - 1, sat ? -40 : -34, 1]], 4.6);
  b.shape([[-12.4, -56, 1], [12.4, -56, 1], [12.6, -51, 1], [-12.6, -51, 1]], PAPER, { line: 1.1 });
  head(b, { robe: { colour: NAVY }, legs: { colour: NAVY }, arms: 'hold', hat: 'helmet', beard: true });
  if (sat) b.stroke([[20, -58], [26, -72]], 2.4, WOOD).shape([[22, -72], [16, -84], [21, -96], [31, -97], [39, -88], [36, -76], [28, -70]], '#26324c', { line: 1.5 }).dot(28, -84, 5.6, RED);
  b.dot(19.6, -58, 3.7, SKIN, 1.2); lace([[2, -72], [16, -63, 1], [17, -54, 1], [6, -54], [-5, -62]], 4); lace([[-17, -81, 1], [-2, -80, 1], [0, -58, 1], [-19, -58, 1]], 4.6);
  c.restore();
}
/** One of yours on the ground by the fire: `kind` says what he has with him. */
export function sitter(b: Brush, kind: string, n: number): void {
  const straw = n % 3 === 1;
  if (kind === 'ranger') kind = 'bow'; if (kind === 'guard') b.shape([[-23.4, 0, 1], [-20.6, 0, 1], [-23, -92, 1], [-25.4, -92, 1]], '#7a2f35', { line: 1 }).shape([[-26, -92, 1], [-22.4, -92, 1], [-20, -106], [-13, -118, 1], [-24, -112], [-27.4, -101]], STEEL, { line: 1.3 });
  if (kind === 'spear') spear(-22, -92, -3)(b); else if (kind === 'bow') b.stroke([[-22, 0], [-11, -28], [-16, -50], [-13, -78], [-26, -102]], 3.2, '#7a3f28').stroke([[-22, 0], [-26, -102]], 0.8); else if (kind === 'gun') b.shape([[-24, 0, 1], [-18, 0, 1], [-20, -20], [-24, -84, 1], [-27, -84, 1], [-26, -20]], WOOD, { line: 1.1 });
  if (kind === 'sword') { b.c.save(); b.c.translate(-2, 28); swords(b); b.c.restore(); }
  b.shape([[-19, -3], [-17, -13], [0, -18], [17, -14], [24, -5], [17, 1], [-10, 2]], kind === 'sword' ? '#8a7f78' : '#3a4560', { line: 1.5 }).stroke([[-6, -3], [6, -8], [17, -11]], 1.2);
  b.shape([[-13, -12], [-15, -32], [-7, -44], [3, -46], [10, -38], [12, -24], [10, -12]], kind === 'sword' ? '#3d3a52' : kind === 'bow' ? '#a8794a' : NAVY, { line: 1.5 });
  if (kind !== 'sword') b.shape([[-13, -40, 1], [0, -37], [10, -40, 1], [12, -26], [10, -16, 1], [-12, -16, 1], [-15, -28]], '#26324c', { line: 1.3 }).crest(3, -28, 4.6, GOLD);
  b.c.save(); b.c.translate(1, 38); head(b, { robe: { colour: NAVY }, legs: { colour: NAVY }, arms: 'hold', hat: kind === 'sword' ? 'topknot' : straw ? 'kasa' : 'jingasa' }); b.c.restore();
  b.dot(23, -26, 3.4, SKIN, 1.1).shape([[-10, -42], [-2, -42], [6, -33], [20, -30, 1], [20, -21, 1], [6, -20], [-8, -26], [-13, -34]], kind === 'sword' ? '#3d3a52' : kind === 'bow' ? '#a8794a' : NAVY, { line: 1.4 });
}

// ---- what stands about
/** A saddled horse from the side, about 105 to its ears. */
export function horse(b: Brush, coat = '#8a5636', mane = '#33241f'): void {
  const leg = (x: number, bend: number, k: string) => b.shape([[x - 6, -50], [x + 7, -50], [x + 4 + bend * 0.4, -34], [x + 3.4 + bend, -22], [x + 3 + bend * 0.4, -7, 1], [x - 2.6 + bend * 0.4, -7, 1], [x - 2.6 + bend, -22], [x - 5 + bend * 0.4, -34]], k, { line: 1.4 }).shape([[x - 3 + bend * 0.4, -7, 1], [x + 3.2 + bend * 0.4, -7, 1], [x + 6 + bend * 0.4, 0, 1], [x - 3.4 + bend * 0.4, 0, 1]], '#3a3036', { line: 1.1 });
  leg(-30, -4, '#6d4229'); leg(20, 2, '#6d4229');
  b.shape([[-44, -70], [-54, -60], [-56, -38], [-50, -22], [-47, -40], [-41, -56]], mane, { line: 1.2 });
  b.shape([[-46, -64], [-38, -77], [-22, -79], [-2, -74], [14, -79], [28, -94], [38, -108, 1], [41, -112, 1], [44, -106], [52, -99], [62, -84], [65, -76], [60, -72], [52, -76], [44, -84], [38, -78], [34, -62], [26, -47], [8, -43], [-14, -42], [-32, -46], [-43, -52]], coat, { line: 1.8 });
  b.shape([[40, -108], [30, -104], [20, -92], [8, -78], [14, -74], [24, -84], [34, -96], [40, -102]], mane, { line: 1.1 }).shape([[41, -110], [48, -108], [51, -98], [46, -102]], mane, { line: 0.8 });
  b.dot(50.6, -92, 1.7, INK).stroke([[60, -78], [63, -79]], 1.3).stroke([[43, -84], [48, -90], [47, -102]], 1.8, RED).stroke([[48, -90], [60, -85]], 1.8, RED).stroke([[44, -84], [30, -74], [12, -72]], 1.6, RED);
  leg(-37, -5, coat); leg(26, 3, coat);
  b.shape([[-16, -80, 1], [10, -80, 1], [15, -58], [12, -50, 1], [-15, -50, 1], [-19, -62]], NAVY, { line: 1.5, cut: 'hemp', mark: '#5f86b5', size: 5 }).shape([[-13, -78], [-15, -88], [-8, -83], [2, -82], [9, -90], [11, -79], [4, -75], [-6, -75]], '#7a2f35', { line: 1.4 }).stroke([[-2, -76], [-1, -48]], 1.8, '#7a2f35').shape([[-6, -48], [4, -48], [6, -41], [-6, -41]], GOLD, { line: 1.2 });
}
/** The striped curtain round a general's camp, `w` wide, crest in the middle of every other piece. */
export function curtain(b: Brush, w: number, h: number): void {
  const n = Math.round(w / 30), d = w / n; for (let i = 0; i < n; i++) { const x = -w / 2 + i * d, s = (k: number) => Math.sin((k / n) * Math.PI * 3) * 3; b.shape([[x, -h + s(i), 1], [x + d, -h + s(i + 1), 1], [x + d - 1.5, -h * 0.5], [x + d + s(i + 2) * 0.6, -5, 1], [x + d / 2, -3], [x + s(i + 1) * 0.6, -5, 1], [x + 1.5, -h * 0.5]], i % 2 ? PAPER : '#34578a', { line: 1.3, fade: i % 2 ? '#dccfb2' : '#284672' }); if (i % 2) b.crest(x + d / 2, -h * 0.56, d * 0.3, '#34578a'); }
  b.stroke([[-w / 2 - 6, -h - 1], [0, -h + 1], [w / 2 + 6, -h - 1]], 2, INK); for (const x of [-w / 2 - 2, w / 2 + 2]) b.shape([[x - 2, 0, 1], [x + 2, 0, 1], [x + 1.6, -h - 13, 1], [x - 1.6, -h - 13, 1]], '#3a3444', { line: 1 }).dot(x, -h - 16, 3.2, GOLD, 1.1);
}
export function tent(b: Brush, w = 90, h = 62): void {
  b.shape([[-w / 2, 0, 1], [-w * 0.2, -h * 0.72], [-w * 0.06, -h, 1], [w * 0.3, -h * 0.94, 1], [w * 0.4, -h * 0.5], [w * 0.56, -3, 1]], '#d8c9a8', { line: 1.6, fade: '#b7a585' }).shape([[-w / 2, 0, 1], [-w * 0.24, -h * 0.66], [-w * 0.06, -h, 1], [w * 0.03, -h * 0.5], [w * 0.1, 0, 1]], PAPER, { line: 1.6 }).shape([[-w * 0.24, 0, 1], [-w * 0.12, -h * 0.4], [-w * 0.07, -h * 0.7, 1], [-w * 0.05, -h * 0.3], [-w * 0.04, 0, 1]], '#4a3a40', { line: 1.3 });
  b.shape([[-w * 0.39, -h * 0.24, 1], [-w * 0.3, -h * 0.44, 1], [w * 0.05, -h * 0.4, 1], [w * 0.075, -h * 0.2, 1], [-w * 0.03, -h * 0.22, 1], [-w * 0.055, -h * 0.4, 1], [-w * 0.12, -h * 0.4, 1], [-w * 0.18, -h * 0.22, 1]], '#34578a', { line: 0 }).stroke([[-w * 0.06, -h], [-w * 0.1, -h - 9]], 2.4, '#3a3444').stroke([[w * 0.3, -h * 0.94], [w * 0.33, -h - 5]], 2.4, '#3a3444').stroke([[w * 0.56, -3], [w * 0.7, 2]], 1.1);
}
export function spears(b: Brush): void { for (const [x, l] of [[-16, 15], [-8, 8], [0, 1], [9, -7], [17, -14]]) spear(x, -104 - (x & 3) * 2, l)(b); b.stroke([[-9, -56], [0, -53], [9, -57]], 3, RED); }
export const kegs = (b: Brush): void => { const keg = (x: number, y: number, r: number) => { b.shape([[x - r, y - 1], [x - r * 1.12, y - r], [x - r, y - r * 1.9], [x + r, y - r * 1.9], [x + r * 1.12, y - r], [x + r, y - 1], [x, y + 2]], '#e3c790', { line: 1.5, cut: 'straw', mark: '#c09a58', size: 6 }).dot(x, y - r * 1.95, r * 0.95, '#f0dcae', 1.2, r * 0.3).stroke([[x - r * 1.08, y - r * 0.5], [x, y - r * 0.28], [x + r * 1.08, y - r * 0.5]], 1.8, '#8a6a3a').stroke([[x - r * 1.08, y - r * 1.4], [x, y - r * 1.18], [x + r * 1.08, y - r * 1.4]], 1.8, '#8a6a3a').crest(x, y - r * 0.9, r * 0.36, RED); }; keg(-13, 0, 12.5); keg(14, 1, 12.5); keg(1, -22, 12.5); };
/** The logs and stones, without the flames. */
export function hearth(b: Brush): void { b.shape([[-25, 0], [0, -7], [25, 0], [0, 7]], '#4a3a40', { line: 0 }); for (let i = 0; i < 7; i++) b.shape([[-28 + i * 9, -1], [-25 + i * 9, -6 - hash(i) * 2], [-19 + i * 9, -4], [-19 + i * 9, 1 + (i % 2) * 3], [-26 + i * 9, 3 + (i % 2) * 3]], i % 2 ? '#8d8f98' : '#74767f', { line: 1.3 }); for (const [a, c] of [[-19, 14], [19, -13]]) b.shape([[a, 0], [a * 0.9, -6], [c, -15], [c * 1.1, -9]], '#6a4530', { line: 1.4 }).dot(a * 0.97, -3, 2.8, '#d9a868', 1); }
