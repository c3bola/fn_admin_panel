// Gera o cliente da API a partir do contrato. Só refaz quando o contrato ou o gerador mudam; `--force` refaz sempre.
// O contrato vem de /openapi-fnbr, a pasta ao lado deste projeto; para outro lugar, defina FNBR_API_CONTRACT com o caminho do openapi.yaml.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const contract = process.env.FNBR_API_CONTRACT ? resolve(process.env.FNBR_API_CONTRACT) : resolve(root, '../openapi-fnbr/dist/openapi.yaml');
if (!existsSync(contract)) {
  console.error(`Contrato não encontrado em ${contract}. Rode "npm ci && npm run build" na pasta openapi-fnbr.`);
  process.exit(1);
}
// O gerador roda pelo arquivo do pacote instalado, nunca pelo `npx`: sem o pacote local, o `npx` baixaria e executaria o
// `openapi-generator-cli` público do registro, que é de terceiros (hoje um marcador que sai com sucesso sem gerar nada).
const generator = resolve(root, 'node_modules/@openapitools/openapi-generator-cli/main.js');
if (!existsSync(generator)) {
  console.error('O gerador não está instalado. Rode "npm ci" no painel.');
  process.exit(1);
}
const output = resolve(root, 'src/app/core/api/generated');
const stamp = resolve(output, '.contract');
const hash = createHash('sha256').update(readFileSync(contract)).update(readFileSync(resolve(root, 'openapitools.json'))).digest('hex');
/** Sem isto, o cliente inteiro entra no arquivo inicial do painel; com isto, cada serviço vai só para as páginas que o usam. */
const markPure = () => writeFileSync(resolve(output, 'package.json'), '{ "sideEffects": false }\n');
if (!process.argv.includes('--force') && existsSync(stamp) && readFileSync(stamp, 'utf8') === hash) {
  markPure();
  console.log('O cliente da API já corresponde ao contrato.');
  process.exit(0);
}
rmSync(output, { recursive: true, force: true });
const { status } = spawnSync(process.execPath,
  [generator, 'generate', '-i', contract, '-g', 'typescript-angular', '-o', 'src/app/core/api/generated'],
  { cwd: root, stdio: 'inherit' });
if (status === 0) {
  markPure();
  writeFileSync(stamp, hash);
}
process.exit(status ?? 1);
