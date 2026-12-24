/* Packs the whole game into one file, dist/lock-in.html, with its fonts inside. */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const root = new URL('..', import.meta.url), read = f => readFileSync(new URL(f, root), 'utf8'), b64 = f => readFileSync(new URL(f, root)).toString('base64');
const css = read('css/style.css').replace(/url\(\.\.\/(fonts\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${b64(f)})`);
const html = read('index.html').replace('<link rel="stylesheet" href="css/style.css">', () => `<style>\n${css}</style>`).replace(/<script src="([^"]+)"><\/script>/g, (_, f) => `<script>\n${read(f).replace(/<\/script/g, '<\\/script')}</script>`);
mkdirSync(new URL('dist/', root), { recursive: true });
writeFileSync(new URL('dist/lock-in.html', root), html);
console.log(Math.round(html.length / 1024) + ' KB');
