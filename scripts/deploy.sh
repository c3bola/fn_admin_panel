#!/usr/bin/env bash
# Instala e publica o painel a partir do que está versionado, direto em /home/ubuntu/public_html/dashboard.
# O cliente da API é gerado do contrato montado em ../openapi-fnbr/dist: rode antes o deploy do openapi-fnbr.
# Rode depois de `git pull --ff-only`: este script não atualiza o repositório, porque o bash lê o arquivo enquanto o executa.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

# A política `allowScripts` do package.json só vale a partir do npm 11.16; antes disso o npm a ignora e roda todos os scripts.
npm_version="$(npm -v)"
node -e 'const [a, b] = process.argv[1].split(".").map(Number); process.exit(a > 11 || (a === 11 && b >= 16) ? 0 : 1)' "$npm_version" \
  || { echo "npm $npm_version é antigo: o deploy exige npm 11.16 ou mais novo (npm install -g npm@11)." >&2; exit 1; }
command -v java >/dev/null || { echo "Java não encontrado: o cliente da API é gerado com o openapi-generator." >&2; exit 1; }

# Sem --legacy-peer-deps: a árvore do lockfile é válida, e a opção esconderia conflitos de versão.
npm ci --include=dev --no-audit --no-fund
npm run generate:api
npm run build:deploy
