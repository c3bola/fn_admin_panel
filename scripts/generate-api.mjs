// Gera o cliente da API a partir do contrato. O cliente atual só é apagado depois de o contrato ser encontrado.
// O projeto da API é localizado pelo nome da pasta; para outro lugar, defina FNBR_API_CONTRACT com o caminho do openapi.yaml.
import { spawnSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CONTRACT = 'src/openapi/v1/openapi/dist/openapi.yaml';
const candidates = process.env.FNBR_API_CONTRACT ? [resolve(process.env.FNBR_API_CONTRACT)]
  : ['API-FNBR', 'fnbr-api'].map((folder) => resolve(root, '..', folder, CONTRACT));
const contract = candidates.find((path) => existsSync(path));
if (!contract) {
  console.error(`Contrato não encontrado. Rode "npm run openapi:build" na API. Procurei em:\n${candidates.map((path) => `  ${path}`).join('\n')}`);
  process.exit(1);
}
// O gerador roda pelo arquivo do pacote instalado, nunca pelo `npx`: sem o pacote local, o `npx` baixaria e executaria o
// `openapi-generator-cli` público do registro, que é de terceiros (hoje um marcador que sai com sucesso sem gerar nada).
const generator = resolve(root, 'node_modules/@openapitools/openapi-generator-cli/main.js');
if (!existsSync(generator)) {
  console.error('O gerador não está instalado. Rode "npm ci" no painel.');
  process.exit(1);
}
rmSync(resolve(root, 'src/app/core/api/generated'), { recursive: true, force: true });
const { status } = spawnSync(process.execPath,
  [generator, 'generate', '-i', contract, '-g', 'typescript-angular', '-o', 'src/app/core/api/generated'],
  { cwd: root, stdio: 'inherit' });
process.exit(status ?? 1);
