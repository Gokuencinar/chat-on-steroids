/** Add new official translations without replacing the fork's existing texts. */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const pinned = 'b276145890d91f68e268b7582dff3479598305c8';
const languages = ['de', 'es', 'fr', 'ja', 'ko', 'pt-BR', 'pt-PT', 'ru', 'tr', 'vi', 'zh-CN', 'zh-TW'];
if (process.argv.slice(2).some(arg => !['--check', '--write'].includes(arg))) {
  throw new Error('Supported modes: --check and --write');
}
const check = process.argv.includes('--check');
let missing = 0;
for (const language of languages) {
  const path = `src/renderer/locales/${language}.json`;
  const original = readFileSync(path, 'utf8');
  const existing = JSON.parse(original);
  const upstream = JSON.parse(execFileSync('git', ['show', `${pinned}:${path}`], { encoding: 'utf8' }));
  const added = Object.entries(upstream).filter(([key]) => !Object.hasOwn(existing, key));
  missing += added.length;
  if (!check && added.length) {
    const closing = /\r?\n}\s*$/.exec(original);
    if (!closing) throw new Error(`Unexpected JSON ending in ${path}`);
    const prefix = original.slice(0, closing.index).trimEnd();
    const rows = added.map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(',\n');
    const next = `${prefix},\n${rows}\n}\n`;
    JSON.parse(next);
    writeFileSync(path, next, 'utf8');
  }
  console.log(`${language}: ${added.length} new official labels`);
}
if (check && missing) throw new Error(`${missing} upstream labels still missing`);
console.log(check ? 'All upstream labels are present; custom translations kept' : `Added ${missing} labels without overwriting fork translations`);
