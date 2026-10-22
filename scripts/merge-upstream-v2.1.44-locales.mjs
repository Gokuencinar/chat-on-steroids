/** Preserve the fork's translated values, adding only missing official UI labels. */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const upstreamCommit = '9b5c69215fc7454b76bded52d407935db438f909';
const locales = ['de', 'es', 'fr', 'ja', 'ko', 'pt-BR', 'pt-PT', 'ru', 'tr', 'vi', 'zh-CN', 'zh-TW'];
const checkOnly = process.argv.includes('--check');
if (process.argv.slice(2).some(arg => arg !== '--check' && arg !== '--write')) {
  throw new Error('Use --check or --write');
}
let count = 0;
for (const lang of locales) {
  const path = `src/renderer/locales/${lang}.json`;
  const original = readFileSync(path, 'utf8');
  const existing = JSON.parse(original);
  const source = JSON.parse(execFileSync('git', ['show', `${upstreamCommit}:${path}`], { encoding: 'utf8' }));
  const additions = Object.entries(source).filter(([key]) => !Object.hasOwn(existing, key));
  count += additions.length;
  if (!checkOnly && additions.length) {
    const closing = /\r?\n}\s*$/.exec(original);
    if (!closing) throw new Error(`Unexpected JSON ending: ${path}`);
    const prefix = original.slice(0, closing.index).trimEnd();
    const rows = additions.map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(',\n');
    const next = `${prefix},\n${rows}\n}\n`;
    JSON.parse(next);
    writeFileSync(path, next, 'utf8');
  }
  console.log(`${lang}: ${additions.length} missing official labels`);
}
if (checkOnly && count) throw new Error(`${count} missing official labels in ${locales.length} locales`);
console.log(checkOnly ? 'Official additions complete; custom translations retained' : `Added ${count} labels without overwriting existing translations`);
