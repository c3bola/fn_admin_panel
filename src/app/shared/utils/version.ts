declare const APP_VERSION: string;
declare const APP_COMMIT: string;

/** Versão e commit deste build, definidos por `scripts/build.mjs`. No `ng serve` e nos testes eles não existem. */
export const appVersion = typeof APP_VERSION === 'undefined' ? 'local' : versionLabel(APP_VERSION, APP_COMMIT);

export function versionLabel(version: string, commit?: string | null): string {
  return `v${version}${commit ? ` (${commit})` : ''}`;
}
