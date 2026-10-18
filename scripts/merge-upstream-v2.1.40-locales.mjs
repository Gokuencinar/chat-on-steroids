// One-time additive locale reconciliation for CoS's 2.1.46 upstream merge.
// Keep every fork translation; add only official keys absent in the fork.
// Never run against personal profile data. Idempotent and source-tag pinned.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const locales = ['de', 'es', 'fr', 'ja', 'ko', 'pt-BR', 'pt-PT', 'ru', 'tr', 'vi', 'zh-CN', 'zh-TW'];
for (const locale of locales) {
  const file = `src/renderer/locales/${locale}.json`;
  const current = JSON.parse(fs.readFileSync(file, 'utf8'));
  const upstream = JSON.parse(execFileSync('git', ['show', `v2.1.40:${file}`], { maxBuffer: 1024 * 1024 }).toString('utf8'));
  let missing = 0;
  for (const [key, value] of Object.entries(upstream)) {
    if (!Object.hasOwn(current, key)) {
      current[key] = value;
      missing += 1;
    }
  }
  if (missing) fs.writeFileSync(file, JSON.stringify(current, null, 2) + '\n', 'utf8');
  console.log(`${locale}: added ${missing} official keys, preserved ${Object.keys(current).length - missing} existing keys`);
}
