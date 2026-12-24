/* data/questions.json + data/groups.json -> js/questions.js. Works out which wrong answer the last hint names, and stops if a question is broken. */
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('..', import.meta.url), read = f => JSON.parse(readFileSync(new URL(f, root), 'utf8')), qs = read('data/questions.json'), g0 = read('data/groups.json'), groups = g0.groups || g0;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), has = (hint, o) => new RegExp('(^|[^\\p{L}\\p{N}])' + esc(o.toLowerCase()) + '($|[^\\p{L}\\p{N}])', 'u').test(hint.toLowerCase());
const bad = [], ids = new Set();
const questions = qs.map(q => {
  let named = q.options.map((o, i) => i).filter(i => has(q.hints[3], q.options[i]));
  /* "a red kite" also contains "red": keep the longest matches */
  if (named.length > 2) named = named.filter(i => !named.some(j => j !== i && q.options[j].toLowerCase().includes(q.options[i].toLowerCase())));
  const decoy = q.decoy ?? named.find(i => i !== q.answer);
  if (decoy === q.answer) bad.push(q.id + ': decoy is the answer');
  if (q.options.length !== 4 || q.hints.length !== 4 || !(q.answer >= 0 && q.answer < 4) || ids.has(q.id) || !groups.some(g => g.id === q.group)) bad.push(q.id + ' is malformed');
  if (named.length !== 2 || !named.includes(q.answer) || decoy == null) bad.push(`${q.id}: last hint should name the answer and one other: "${q.hints[3]}"`);
  ids.add(q.id);
  return { id: q.id, group: q.group, q: q.q, options: q.options, answer: q.answer, decoy, hints: q.hints, fact: q.fact };
});
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
const out = { groups: groups.map(({ id, name, where, about, sonny }) => ({ id, name, where, about, sonny })), questions };
writeFileSync(new URL('js/questions.js', root), `/* Made by scripts/build-questions.mjs from data/. Don't edit by hand. */\n(function (root) {\n  const Q = ${JSON.stringify(out)};\n  if (typeof module !== 'undefined') module.exports = Q; else root.QUESTIONS = Q;\n})(globalThis);\n`);
console.log(questions.length + ' questions');
