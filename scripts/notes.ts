// Reads battles the owner played (saved by src/record.ts) and says what stands out.
//   node scripts/notes.ts file        one JSON document per line, as db_list with as_file saves it
import { readFileSync } from 'node:fs';

type Seen = { t: number; you: number; them: number; fps: number; work: number; u: Map<string, { n: number; what: string; foe: string; hot: boolean; x: number; y: number; nerve: number }> };
for (const row of readFileSync(process.argv[2], 'utf8').split('\n')) {
  const open = row.indexOf('{"'); if (open < 0) continue;
  let doc: { id?: string; data?: { log?: string; [k: string]: unknown } }; try { doc = JSON.parse(row.slice(open)); } catch { continue; }
  const b = doc.data; if (!b?.log) continue;
  const lines = b.log.split('\n').map((l) => { const [real, at, ...rest] = l.split(' '); return { real: +real, t: +at || 0, text: rest.join(' ') }; }), acts = lines.filter((l) => !l.text.startsWith('= '));
  const seen: Seen[] = lines.filter((l) => l.text.startsWith('= ')).map((l) => {
    const [, men, fps, ...us] = l.text.split(' '), [you, them] = men.split('/').map(Number);
    return { t: l.t, you, them, fps: parseFloat(fps.slice(3)), work: +(fps.split('/')[1] ?? 0), u: new Map(us.map((s) => { const m = /^(.+):(\d+)([hma!])(\d*)(\*?)@(-?[\d.]+),(-?[\d.]+)~(-?[\d.]+)$/.exec(s); return m ? [m[1], { n: +m[2], what: m[3], foe: m[4], hot: !!m[5], x: +m[6], y: +m[7], nerve: +m[8] }] as const : [s, { n: 0, what: '?', foe: '', hot: false, x: 0, y: 0, nerve: 0 }] as const; })) };
  });
  const last = lines[lines.length - 1], count = (r: RegExp) => acts.filter((l) => r.test(l.text)).length;
  console.log(`\n${doc.id}  ${b.men} men, ${b.odds}, version ${b.version}: ${b.result} after ${last.t.toFixed(0)}s (${last.real.toFixed(0)}s with the phone in hand)`);
  if (b.place) console.log(`where    ${b.place} in ${b.season}, ${b.goal}, try ${+(b.go ?? 0) + 1}, map ${b.seed}; ${b.men} against ${b.foes}; army ${b.army}${b.took ? `; took ${b.took}` : ''}`);
  console.log(`men      ${seen.filter((_, i) => i % 3 === 0).map((s) => `${s.t.toFixed(0)}s ${s.you}/${s.them}`).join('  ')}`);
  console.log(`speed    ${Math.min(...seen.map((s) => s.fps))} to ${Math.max(...seen.map((s) => s.fps))} pictures a second, our own code up to ${Math.max(...seen.map((s) => s.work))}ms each${acts.filter((l) => l.text.startsWith('picture')).map((l) => `; ${l.text}`).join('')}`);
  console.log(`gave     ${count(/^tap .* attack|^pull .* attack/)} attacks, ${count(/^line/)} lines, ${count(/^pull (?!.*attack)|^tap .* go/)} marches, ${count(/^skill (?!not)/)} skills, ${count(/^halt/)} halts`);
  console.log(`took     ${count(/^undo/)} undone, ${count(/^deselect/)} deselects, ${count(/cancelled/)} cancelled, ${count(/too short/)} smudged, ${count(/^skill not/)} skills not ready, ${count(/move the map|zoom/)} map moves, ${count(/^watch/)} watches`);
  // somebody was picked, then a tap hit nothing: what did they want there?
  const lost = acts.flatMap((l, i) => { const next = acts[i + 1], hit = /^tap (\d+),(\d+) on nothing/.exec(l.text); return hit && next?.text.startsWith('let go of') ? [{ l, who: next.text.slice(10), again: acts.slice(i + 2, i + 4).some((a) => a.text.includes(next.text.slice(10))) }] : []; });
  console.log(`missed   ${lost.length} times somebody was picked and the next tap hit nothing; ${lost.filter((o) => o.again).length} of those were picked again at once: ${lost.map((o) => `${o.l.t.toFixed(0)}s ${o.who}`).join(', ')}`);
  const wait = acts.flatMap((l, i) => (/ pick |^card pick/.test(l.text) && acts[i + 1] && !/pick/.test(acts[i + 1].text) ? [acts[i + 1].real - l.real] : [])).sort((x, y) => x - y);
  console.log(`thinking ${wait[wait.length >> 1]?.toFixed(1)}s from picking to ordering, usually; the longest ${wait[wait.length - 1]?.toFixed(1)}s`);
  // units that stood about while others fought
  const idle = new Map<string, { secs: number; off: number }>();
  seen.forEach((s, i) => { const step = (seen[i + 1]?.t ?? last.t) - s.t, war = [...s.u].some(([k, v]) => !k.startsWith('foe-') && v.hot); if (war) for (const [k, v] of s.u) if (v.what === 'h' && !v.hot && !/bow|gun/.test(k)) { const o = idle.get(k) ?? { secs: 0, off: 0 }; o.secs += step; if (Math.abs(v.y) > 85) o.off += step; idle.set(k, o); } });
  const tell = (them: boolean) => [...idle].filter(([k, o]) => k.startsWith('foe-') === them && o.secs > 12).sort((x, y) => y[1].secs - x[1].secs).map(([k, o]) => `${k} ${o.secs.toFixed(0)}s${o.off ? ` (${o.off.toFixed(0)}s off the picture)` : ''}`).join(', ') || 'nobody';
  console.log(`idle     yours: ${tell(false)}\n         theirs: ${tell(true)}`);
  const first = seen[0], end = seen[seen.length - 1];
  if (first && end) console.log(`left     ${[...first.u].map(([k, v]) => `${k} ${end.u.get(k)?.n ?? 0}/${v.n}`).join(', ')}`);
  const ran = [...first?.u.keys() ?? []].flatMap((k) => { const s = seen.find((q) => q.u.get(k)?.what === '!'); return s ? [`${k} ${s.t.toFixed(0)}s`] : []; }); console.log(`ran      ${ran.join(', ') || 'nobody'}`);
}
