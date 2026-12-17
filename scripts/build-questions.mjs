// Turns data/questions.json into js/questions.js so the game works from file:// (no fetch).
// Run: node scripts/build-questions.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(join(root, 'data/questions.json'), 'utf8'));
const out = `// Generated from data/questions.json by scripts/build-questions.mjs. Do not edit by hand.
window.LOCKIN_QUESTIONS = ${JSON.stringify(data)};
`;
writeFileSync(join(root, 'js/questions.js'), out);
console.log(`Wrote js/questions.js: ${data.board.length} board questions, ${data.final_wager.length} final, ${data.closest_guess.length} closest guess.`);
