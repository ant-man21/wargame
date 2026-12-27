// What happens on the road between two battles: a painted scene, a few lines, and something to decide.
// How it's written: plain and serious. Say who everybody is and what they want, no jokes and no riddles, and no 'he' or 'they' that could be
// somebody else. The small letters under a choice say what it costs and what it brings, or what the risk is.
// To add one: an entry here and a set of the same name in looks/stage.ts. Some choices leave a mark, and somebody remembers it later.
import { type Run, ORDER, add, better, heal, men, wait, wounded } from './run.ts';
import type { Kind } from './units.ts';

export type Choice = {
  say: string;
  /** What it costs and what it brings, or what could go wrong, in small letters. */
  hint: string;
  ok?: (r: Run) => boolean;
  /** Does it, and says what came of it. `luck()` is 0 to 1, and always the same for the same run. */
  go: (r: Run, luck: () => number) => string;
};
export type Story = { id: string; title: string; text: string; /** Battles won before it can happen, and after which it's too late. */ from: number; to: number; ok?: (r: Run) => boolean; /** Comes before all others: it answers something you did. */ due?: boolean; choices: Choice[] };

/** The kind you have most of: when somebody has to go, it's them. */
const most = (r: Run): Kind => ORDER.reduce((a, b) => (men(r, b) > men(r, a) ? b : a));
const lose = (r: Run, n: number, k = most(r)): number => { const k_ = Math.min(n, Math.floor(men(r, k) / 2)); add(r, k, -k_); return k_; };
const all = (r: Run, by: number) => better(r, by, ...ORDER);
const mark = (r: Run, m: string) => { if (!r.marks.includes(m)) r.marks.push(m); };

export const STORIES: Story[] = [
  // ---- on the way out of the first battle: what kind of man he is
  { id: 'village', title: 'The burning village', text: 'Karasu\u2019s soldiers set this village on fire as they retreated, because the people here were loyal to your father. The villagers are trying to save their homes.', from: 1, to: 2, choices: [
    { say: 'Help them fight the fire', hint: '45 villagers join, Karasu gets 60 men', go: (r) => { add(r, 'spear', 45); wait(r); mark(r, 'kind'); return 'It takes all night, but most of the houses are saved. In the morning, 45 villagers pick up spears and join your army.'; } },
    { say: 'Take the horses and move on', hint: '14 more cavalry', go: (r) => { add(r, 'horse', 14); return 'You take 14 war horses that Karasu\u2019s men left in the stables. The villagers watch you ride away from the fire.'; } },
    { say: 'Chase the men who did this', hint: '12% fewer enemies in the next battle', go: (r) => { r.edge *= 0.88; return 'You catch the soldiers on the road at dusk and defeat them. Karasu will have fewer men in the next battle.'; } }] },
  { id: 'prisoner', title: 'The captured captain', text: 'Your men have captured Captain Sakuma. He served your father for twenty years, then helped Karasu take the castle. Now he waits for your decision.', from: 1, to: 2, choices: [
    { say: 'Set him free', hint: 'He may repay you later', go: (r) => { mark(r, 'spared'); return 'You cut the ropes yourself. \u201cYour father would have done the same,\u201d Sakuma says quietly. Then he walks away up the road.'; } },
    { say: 'Ask him to fight for you', hint: 'He may join you, or escape on your horses', go: (r, luck) => { if (luck() < 0.55) { const had = men(r, 'general') > 0; if (had) add(r, 'sword', 26); else add(r, 'general', 14); return had ? 'Sakuma is silent for a long time. Then he bows to you. He and 26 of his samurai will fight on your side.' : 'Sakuma is silent for a long time. Then he bows to you. He will lead his own guards on your side.'; } const n = lose(r, 8, 'horse'); return `Sakuma refuses. During the night he breaks free and escapes${n ? `, and ${n} of your horses are gone with him` : ''}.`; } },
    { say: 'Exchange him for prisoners', hint: '40 of your spearmen come back', go: (r) => { add(r, 'spear', 40); return 'Karasu agrees to the exchange. Forty of your spearmen, captured on the night the castle fell, walk back into your camp.'; } }] },
  // ---- the valley, and who lives in it
  { id: 'river', title: 'The broken bridge', text: 'Karasu has destroyed the bridge, and the river is high after the rain. A ferryman offers to take your army across in secret tonight. He wants ten horses for the risk.', from: 1, to: 4, choices: [
    { say: 'Pay the ferryman', hint: 'Lose 10 horses. 18% fewer enemies next', ok: (r) => men(r, 'horse') >= 20, go: (r) => { add(r, 'horse', -10); r.edge *= 0.82; return 'He rows back and forth all night. At dawn your whole army is across, and many of Karasu\u2019s men are still guarding the wrong place.'; } },
    { say: 'Wade through the river', hint: 'Fast, but you could lose 25 men', go: (r, luck) => { if (luck() < 0.35) { r.edge *= 0.92; return 'The water reaches your soldiers\u2019 chests, but everyone gets across. You arrive before all of Karasu\u2019s men are in place.'; } return `The current is too strong, and ${lose(r, 25)} of your soldiers drown before the rest reach the other side.`; } },
    { say: 'Go around, over the mountains', hint: 'You fight better, Karasu gets 120 men', go: (r) => { all(r, 0.08); wait(r, 2); return 'After two days on steep mountain paths your soldiers are tougher than before. Karasu has used the time to find more men.'; } }] },
  { id: 'inn', title: 'The mercenary', text: 'At an inn you meet Juzo, a mercenary with sixty archers. He is too expensive for you, but he likes to gamble. He offers you a game of dice.', from: 1, to: 4, choices: [
    { say: 'Bet 30 of your men', hint: 'Win 50 archers, or lose 30 men', go: (r, luck) => { if (luck() < 0.5) { add(r, 'bow', 50); return 'You win. Juzo keeps his word, and fifty of his archers join your army.'; } return `You lose, and ${lose(r, 30)} of your soldiers have to leave with Juzo.`; } },
    { say: 'Bet 15 of your horses', hint: 'Win 34 yumi samurai, or lose 15 cavalry', ok: (r) => men(r, 'horse') >= 24, go: (r, luck) => { if (luck() < 0.5) { add(r, 'ranger', 34); return 'You win. Juzo sends you his best fighters: 34 samurai who are as good with the bow as with the sword.'; } add(r, 'horse', -15); return 'You lose. Juzo takes fifteen of your horses and rides away.'; } },
    { say: 'Hire a few of his men', hint: '14 archers, no risk', go: (r) => { add(r, 'bow', 14); return 'Juzo is disappointed, but he takes your money. Fourteen of his archers join you.'; } }] },
  { id: 'road', title: 'The old mason', text: 'Sixty years ago this old man helped to build the wall of Hoshino Castle. He wants to show you where it is weak, but he can no longer walk that far.', from: 2, to: 4, choices: [
    { say: 'Give him a horse', hint: '1 horse, 12% fewer enemies at castle', ok: (r) => men(r, 'horse') > 10, go: (r) => { add(r, 'horse', -1); mark(r, 'stone'); return 'He rides beside you and explains every part of the wall. Now you know where the castle is hardest to defend.'; } },
    { say: 'Have your men carry him', hint: 'The same, but Karasu gets 60 men', go: (r) => { wait(r); mark(r, 'stone'); return 'Your men take turns carrying him. It costs you a day, but now you know where the castle is hardest to defend.'; } },
    { say: 'Ask him to describe the wall', hint: 'He may not remember enough', go: (r, luck) => { if (luck() < 0.4) { mark(r, 'stone'); return 'He draws the whole wall in the sand. Now you know where the castle is hardest to defend.'; } return 'He tries, but it was a long time ago, and he keeps mixing up the towers. You thank him and march on.'; } }] },
  { id: 'spring', title: 'The hot spring', text: 'Your scouts have found a hot spring in the mountains. Many of your wounded can hardly walk, and a rest in the warm water would help them.', from: 2, to: 4, ok: (r) => wounded(r) > 30, choices: [
    { say: 'Rest here for a night', hint: 'All wounded recover, Karasu gets 60 men', go: (r) => { heal(r, 1); for (const s of r.army) s.men += Math.round(s.men / 25); wait(r); return 'In the morning all of your wounded can fight again. Karasu has used the day to find more men.'; } },
    { say: 'Stop for a few hours', hint: 'More than half of your wounded recover', go: (r) => { heal(r, 0.6); return 'The wounded rest while the others stand guard. When you march on, more than half of them can fight again.'; } },
    { say: 'Keep marching', hint: '10% fewer enemies in the next battle', go: (r) => { r.edge *= 0.9; return 'You march through the night and carry the wounded with you. You arrive before all of Karasu\u2019s men are in place.'; } }] },
  // ---- what else lives in it
  { id: 'shrine', title: 'The white fox', text: 'A white fox is sitting on the steps of a shrine, and your soldiers fall silent. White foxes are messengers of the god Inari, who protects your family.', from: 2, to: 4, choices: [
    { say: 'Leave an offering and pray', hint: 'Your whole army fights better', go: (r) => { all(r, 0.05); mark(r, 'fox'); return 'You leave rice on the steps, and your soldiers pray beside you. In the morning the rice is gone. Your men believe that Inari is with them.'; } },
    { say: 'Follow the fox', hint: 'You may find help, or lose 20 men', go: (r, luck) => { if (luck() < 0.6) { add(r, 'ranger', 26); return 'The fox leads you to a hidden camp. 26 yumi samurai of your father\u2019s guard have been living there since the castle fell. They join you.'; } return `The fox disappears in the dark forest. In the morning ${lose(r, 20)} of the soldiers who followed it are still missing.`; } },
    { say: 'Keep marching', hint: '6% fewer enemies in the next battle', go: (r) => { r.edge *= 0.94; return 'You bow to the fox and march on while it is still light. Some of Karasu\u2019s men won\u2019t arrive in time for the next battle.'; } }] },
  { id: 'cave', title: 'The oni', text: 'In a mountain cave you find an oni, a giant demon with horns. Karasu\u2019s soldiers have hunted it for weeks. It asks if you have come to kill it too.', from: 2, to: 4, choices: [
    { say: 'Offer it sake and an alliance', hint: '2 oni join you. Your soldiers fear them', go: (r) => { add(r, 'giant', 2); all(r, -0.03); return 'The oni drinks and listens. Then it calls its brother. Both of them want revenge on Karasu. Your soldiers keep their distance.'; } },
    { say: 'Challenge it to a wrestling match', hint: 'Win 3 oni, or lose 14 men', go: (r, luck) => { if (luck() < 0.45) { add(r, 'giant', 3); return 'Your strongest samurai doesn\u2019t fall. The oni is impressed. It calls its two brothers, and all three join your army.'; } return `The oni beats everyone who tries, and ${lose(r, 14)} of your men are hurt too badly to march on.`; } },
    { say: 'Leave it alone', hint: 'Nothing changes', go: () => 'You tell the oni that you have no quarrel with it. It lowers its club and lets you go.' }] },
  { id: 'field', title: 'The old battlefield', text: 'Your grandfather\u2019s soldiers died here, defending this valley. At midnight their ghosts appear beside your camp. One of them asks if your family still holds the castle.', from: 2, to: 4, choices: [
    { say: 'Swear to take it back', hint: 'Your whole army fights better', go: (r) => { all(r, 0.05); return 'The ghosts bow and fade away, one after another. Your soldiers have heard the promise too, and they mean to keep it.'; } },
    { say: 'Ask the ghosts for help', hint: '22% fewer enemies next, or lose 25 men', go: (r, luck) => { if (luck() < 0.55) { r.edge *= 0.78; return 'Before dawn the ghosts walk through Karasu\u2019s camp. Many of his soldiers drop their weapons and run home.'; } return `The ghosts come closer, and your camp panics. In the dark, ${lose(r, 25)} of your soldiers run away.`; } },
    { say: 'Stay silent until they leave', hint: 'Nothing changes', go: () => 'Nobody in the camp speaks or sleeps. When the sun rises, the field is empty.' }] },
  { id: 'return', title: 'Sakuma returns', text: 'Captain Sakuma, the man you set free, is waiting for you on the road with forty samurai. He gets off his horse and bows. \u201cI chose the wrong lord,\u201d he says. \u201cLet me make it right.\u201d', from: 3, to: 5, due: true, ok: (r) => r.marks.includes('spared'), choices: [
    { say: 'Let him join you', hint: '40 samurai', go: (r) => { add(r, 'sword', 40); return 'Sakuma and his forty samurai take off Karasu\u2019s red and put on your blue.'; } },
    { say: 'Ask him to open the castle gate', hint: 'The gate will be open when you attack', go: (r) => { mark(r, 'gate'); return '\u201cKarasu still trusts me,\u201d Sakuma says. \u201cWhen you attack the castle, the gate will be open.\u201d He turns around and rides back.'; } }] },
  // ---- the night before the castle
  { id: 'letter', title: 'Karasu\u2019s offer', text: 'A messenger brings a letter from Lord Karasu. \u201cYou fight well, just as I taught you. Turn back now and you may live. If you come to the castle, you will die like your father.\u201d', from: 5, to: 5, due: true, choices: [
    { say: 'Tear up the letter', hint: 'Your whole army fights better', go: (r) => { all(r, 0.07); return 'You tear up the letter in front of your soldiers. They cheer so loudly that Karasu must hear it in the castle.'; } },
    { say: 'Pretend to think about it', hint: '60 spearmen join, Karasu gets 60 men too', go: (r) => { add(r, 'spear', 60); wait(r); return 'Karasu waits a day for your answer and collects more men. But sixty men from the valley come to your camp too, and ask for a spear.'; } },
    { say: 'Accept, then attack anyway', hint: '20% fewer enemies, but it is a lie', go: (r) => { r.edge *= 0.8; mark(r, 'liar'); return 'Karasu believes you and sends many of his soldiers home. The castle is weaker now. But everyone in the valley will hear that you broke your word.'; } }] },
];
export const story = (id: string) => STORIES.find((s) => s.id === id);
/** Which one happens now. Sakuma comes back as soon as he can, and the letter always comes the night before the castle. */
export function tale(r: Run, luck: () => number): Story | undefined {
  if (!r.step) return undefined; const fits = STORIES.filter((s) => r.step >= s.from && r.step <= s.to && !r.seen.includes(s.id) && (!s.ok || s.ok(r)));
  return fits.find((s) => s.due) ?? fits[Math.floor(luck() * fits.length)];
}
/** What a mark is good for, said when you get it. */
export const MARKS: Partial<Record<string, { text: string; up: boolean }>> = {
  kind: { text: 'The villagers won\u2019t forget this', up: true }, spared: { text: 'Sakuma owes you his life', up: true }, stone: { text: '12% fewer enemies at the castle', up: true },
  gate: { text: 'The castle gate will be open', up: true }, liar: { text: 'You broke your word', up: false },
};
/** The last page, after what you did on the way. */
export function epilogue(r: Run, won: string): string {
  const said = [
    r.marks.includes('gate') && 'Captain Sakuma, who opened the gate, will lead your guard.',
    r.marks.includes('kind') && 'The villagers you helped are already repairing the walls.',
    men(r, 'giant') > 0 && 'The oni return to their mountain, and nobody will hunt them again.',
    r.marks.includes('fox') && 'On the first morning, a white fox is sitting on the castle steps.',
  ].filter((t): t is string => !!t), lied = r.marks.includes('liar');
  return [won, ...said.slice(0, lied ? 1 : 2), ...(lied ? ['But you broke your word to get here, and nobody in the valley will forget it.'] : [])].join(' ');
}
