// `ng build` com a versão do package.json e o commit atual, que aparecem no rodapé. Os argumentos seguem para o Angular.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
let commit = '';
try { commit = execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
catch { console.warn('Sem git nesta pasta: a versão fica sem o código do commit.'); }

console.log(`Versão ${version} (${commit || 'sem commit'})`);
const { status } = spawnSync(process.execPath, ['node_modules/@angular/cli/bin/ng.js', 'build', ...process.argv.slice(2),
  `--define=APP_VERSION=${JSON.stringify(version)}`, `--define=APP_COMMIT=${JSON.stringify(commit)}`], { cwd: root, stdio: 'inherit' });
process.exit(status ?? 1);
