// What happens on the road between two battles: a painted scene, a few lines, and something to decide.
// To add one: an entry here and a set of the same name in looks/stage.ts. Some choices leave a mark, and somebody remembers it later.
import { type Run, ORDER, add, better, men } from './run.ts';
import type { Kind } from './units.ts';

export type Choice = {
  say: string;
  /** What you'd expect of it, in small letters. Not a promise. */
  hint: string;
  ok?: (r: Run) => boolean;
  /** Does it, and says what came of it. `luck()` is 0 to 1, and always the same for the same run. */
  go: (r: Run, luck: () => number) => string;
};
export type Story = { id: string; title: string; text: string; /** Battles won before it can happen, and after which it's too late. */ from: number; to: number; ok?: (r: Run) => boolean; choices: Choice[] };

/** The kind you have most of: when somebody has to go, it's them. */
const most = (r: Run): Kind => ORDER.reduce((a, b) => (men(r, b) > men(r, a) ? b : a));
const lose = (r: Run, n: number, k = most(r)) => add(r, k, -Math.min(n, Math.floor(men(r, k) / 2)));
const all = (r: Run, by: number) => better(r, by, ...ORDER);
const heal = (r: Run, share: number) => { for (const s of r.army) s.men += Math.round(s.men * share); };
const mark = (r: Run, m: string) => { if (!r.marks.includes(m)) r.marks.push(m); };

export const STORIES: Story[] = [
  { id: 'village', title: 'Smoke over the rice', text: 'The village ahead is burning. They lit it on their way out, so there\u2019d be nothing left for you. People are carrying water in their hats.', from: 1, to: 3, choices: [
    { say: 'Help them put it out', hint: 'It\u2019ll cost you a day', go: (r) => { add(r, 'spear', 45); r.edge *= 1.08; mark(r, 'kind'); return 'It takes all night. In the morning 45 of them pick up spears and come with you.'; } },
    { say: 'Take the horses they left', hint: '14 good ones', go: (r) => { add(r, 'horse', 14); return 'Fourteen good horses. Nobody waves when you leave.'; } },
    { say: 'Go after the ones who did it', hint: 'They won\u2019t be ready for you', go: (r) => { r.edge *= 0.88; return 'You catch their last carts at dusk. There\u2019ll be fewer of them tomorrow.'; } }] },
  { id: 'prisoner', title: 'The man in red', text: 'You\u2019ve caught one of their captains. He\u2019s kneeling in the mud in very good armour, and he isn\u2019t asking for anything.', from: 1, to: 3, choices: [
    { say: 'Cut the rope and let him go', hint: 'He might remember it', go: (r) => { mark(r, 'spared'); return 'He looks at you for a while. Then he walks off up the road, and nobody stops him.'; } },
    { say: 'Offer him a blue coat', hint: 'He might say no', go: (r, luck) => { if (luck() < 0.55) { if (men(r, 'general')) add(r, 'sword', 26); else add(r, 'general', 14); return men(r, 'general') > 14 ? 'He thinks about it until the fire is low.' : 'He thinks about it until the fire is low. Then he asks where you keep the coats.'; } lose(r, 8, 'horse'); return '\u201cNo,\u201d he says, quite politely. In the morning he\u2019s gone, and he didn\u2019t go on foot.'; } },
    { say: 'Trade him back', hint: 'They have some of yours', go: (r) => { add(r, 'spear', 40); return 'Forty of your own for one of theirs. He seems insulted by the price.'; } }] },
  { id: 'shrine', title: 'The fox on the steps', text: 'There\u2019s a white fox on the shrine steps. It\u2019s been walking ahead of you since the last battle. Somebody says it\u2019s only a fox. Nobody else says anything.', from: 1, to: 4, choices: [
    { say: 'Leave it your supper', hint: 'It\u2019s only a fox', go: (r) => { all(r, 0.05); mark(r, 'fox'); return 'In the morning the bowl is clean, and every blade in camp has been sharpened. Nobody will say who did it.'; } },
    { say: 'Follow it into the trees', hint: 'Could be anything', go: (r, luck) => { if (luck() < 0.6) { add(r, 'ranger', 26); return 'It leads you to 26 archers who\u2019ve been waiting for an army for some time. Their armour is very old.'; } lose(r, 20); return 'It leads you round in circles until dawn. Twenty men are still in there.'; } },
    { say: 'Walk on', hint: 'You\u2019re in a hurry', go: (r) => { r.edge *= 0.94; return 'You don\u2019t look back. You\u2019d swear it bowed.'; } }] },
  { id: 'river', title: 'The ferryman', text: 'The bridge is down and the river is high. One man has a boat, and he\u2019d like to know what it\u2019s worth to you.', from: 1, to: 4, choices: [
    { say: 'Ten horses', hint: 'You\u2019d be over before they know', ok: (r) => men(r, 'horse') >= 20, go: (r) => { add(r, 'horse', -10); r.edge *= 0.82; return 'He rows all night without a word. At dawn you\u2019re standing where they think you can\u2019t be.'; } },
    { say: 'Wade it', hint: 'It looks deep', go: (r, luck) => { if (luck() < 0.35) { r.edge *= 0.92; return 'It comes up to your chin and no further. Everybody is very wet and very pleased.'; } lose(r, 25); return 'It\u2019s deeper than it looks. You\u2019re across by noon, 25 men short.'; } },
    { say: 'Go round by the mountains', hint: 'Slow, and good for the legs', go: (r) => { all(r, 0.05); r.edge *= 1.08; return 'Three days of steps and goats. They\u2019ve had time to get ready. So have you.'; } }] },
  { id: 'cave', title: 'Something in the cave', text: 'The snoring stops when you come in. What gets up is red, and has horns, and would like to know if you brought anything to drink.', from: 2, to: 4, choices: [
    { say: 'Give it all your sake', hint: 'The men won\u2019t like it', go: (r) => { add(r, 'giant', 2); all(r, -0.03); return 'It drinks for an hour, wakes its brother, and picks up a club. It seems they\u2019re coming with you.'; } },
    { say: 'Arm-wrestle it', hint: 'It\u2019s very big', go: (r, luck) => { if (luck() < 0.45) { add(r, 'giant', 3); return 'It lets you win. Everybody can see it lets you win. Then it goes to fetch its brothers.'; } lose(r, 14); return 'It wins. It goes on winning until fourteen of you can\u2019t hold a cup.'; } },
    { say: 'Say sorry and back out', hint: 'Nobody would blame you', go: () => '\u201cShut the door,\u201d it says. There isn\u2019t a door.' }] },
  { id: 'spring', title: 'Hot water', text: 'Steam between the rocks, and warm water under it. The men have seen it. There\u2019s no taking that back.', from: 2, to: 4, choices: [
    { say: 'One night', hint: 'Good for the wounded, and for the enemy', go: (r) => { heal(r, 1 / 7); r.edge *= 1.1; return 'Men you\u2019d given up on walk out of it pink and hungry. Up the road they\u2019re digging in.'; } },
    { say: 'Only the wounded', hint: 'An hour or two', go: (r) => { heal(r, 1 / 16); return 'They come out steaming. The others don\u2019t speak to them until evening.'; } },
    { say: 'Keep walking', hint: 'You\u2019d gain a day', go: (r) => { r.edge *= 0.9; return 'You can feel them looking at the back of your head all day. But you make good time.'; } }] },
  { id: 'inn', title: 'Dice', text: 'An inn, at last. The man in the corner has very good dice, and sixty archers who follow him about. He\u2019d like to play.', from: 1, to: 4, choices: [
    { say: 'Bet thirty men', hint: 'Thirty of yours against fifty of his', go: (r, luck) => { if (luck() < 0.5) { add(r, 'bow', 50); return 'Two sixes. He looks at them for a long time. Fifty archers get up and stand behind you.'; } lose(r, 30); return 'Two ones. Thirty men get up and stand behind him, and won\u2019t look at you.'; } },
    { say: 'Bet your horse, and fourteen more', hint: 'For his best, who carry swords', ok: (r) => men(r, 'horse') >= 24, go: (r, luck) => { if (luck() < 0.5) { add(r, 'ranger', 34); return 'You win, and get to walk out with your horse and 34 men in good armour.'; } add(r, 'horse', -15); return 'It\u2019s a long way home on foot.'; } },
    { say: 'Buy him a drink', hint: 'Safer', go: (r) => { add(r, 'bow', 14); return 'He talks until morning. Fourteen of his men have heard it all before, and would rather walk with you.'; } }] },
  { id: 'letter', title: 'A letter from the castle', text: 'It\u2019s on very good paper. Go home, it says, and you can keep this valley. The rider is waiting for an answer.', from: 3, to: 5, choices: [
    { say: 'Send it back in pieces', hint: 'Your men are watching', go: (r) => { all(r, 0.07); return 'They\u2019ve heard about it in the last tent before the rider is on his horse. There\u2019s singing.'; } },
    { say: 'Say you\u2019ll think about it', hint: 'It buys you time. Them too', go: (r) => { add(r, 'spear', 60); r.edge *= 1.07; return 'While he waits for you to think, sixty more men find their way to your camp.'; } },
    { say: 'Say yes, and march tonight', hint: 'It isn\u2019t nice', go: (r) => { r.edge *= 0.8; if (r.step < 5) mark(r, 'liar'); return 'They\u2019re still drinking to it when you come over the hill. They won\u2019t forget that.'; } }] },
  { id: 'road', title: 'The man who built the wall', text: 'He says he laid the castle wall, sixty years ago, and that he left a stone loose. He\u2019d show you which one, but he can\u2019t walk that far.', from: 2, to: 4, choices: [
    { say: 'Give him a horse', hint: 'He looks as if he\u2019d fall off', ok: (r) => men(r, 'horse') > 10, go: (r) => { add(r, 'horse', -1); mark(r, 'stone'); return 'He\u2019s asleep before you\u2019ve found him a saddle. But he points the right way.'; } },
    { say: 'Carry him', hint: 'It\u2019ll slow you down', go: (r) => { r.edge *= 1.05; mark(r, 'stone'); return 'He weighs nothing. He sings, though.'; } },
    { say: 'Buy him breakfast', hint: 'And leave him here', go: (r, luck) => { if (luck() < 0.4) { mark(r, 'stone'); return '\u201cThird from the left,\u201d he says with his mouth full. \u201cUnder the window.\u201d'; } return '\u201cThird from the left!\u201d he shouts after you. Left of what?'; } }] },
  { id: 'return', title: 'The man in red, again', text: 'He\u2019s on the road in front of you with a column behind him, and everybody reaches for something. Then he gets off his horse and bows.', from: 3, to: 5, ok: (r) => r.marks.includes('spared'), choices: [
    { say: 'Take them all in', hint: '40 samurai', go: (r) => { add(r, 'sword', 40); return 'Forty samurai in red coats. By evening they\u2019re in blue ones, more or less.'; } },
    { say: 'Send him home again', hint: 'Somebody has to open the gate', go: (r) => { mark(r, 'gate'); return '\u201cCome in the morning,\u201d he says. \u201cI\u2019ll see to the gate.\u201d'; } }] },
  { id: 'field', title: 'The old battlefield', text: 'Two armies met here a long time ago. After midnight they\u2019re all standing at the edge of the firelight. They\u2019d like to know who won.', from: 2, to: 4, choices: [
    { say: 'Tell them they did', hint: 'All of them', go: (r) => { all(r, 0.05); return 'That\u2019s all they wanted. They go, one after the other, and your men sleep better than they have for weeks.'; } },
    { say: 'Ask them to come along', hint: 'Could be anything', go: (r, luck) => { if (luck() < 0.55) { r.edge *= 0.78; return 'They don\u2019t answer. But in the morning a good part of the enemy has gone home, and won\u2019t say why.'; } lose(r, 25); return 'They take it badly. By dawn 25 of your men have left, running.'; } },
    { say: 'Keep very still', hint: 'It can\u2019t hurt', go: () => 'Nobody sleeps, and nobody\u2019s hurt. In the morning the grass is very flat.' }] },
];
export const story = (id: string) => STORIES.find((s) => s.id === id);
/** Which one happens now. What somebody remembers comes first. */
export function tale(r: Run, luck: () => number): Story | undefined {
  if (!r.step) return undefined; const fits = STORIES.filter((s) => r.step >= s.from && r.step <= s.to && !r.seen.includes(s.id) && (!s.ok || s.ok(r))), due = fits.find((s) => s.ok);
  return due ?? fits[Math.floor(luck() * fits.length)];
}
