import { Pipe, PipeTransform } from '@angular/core';
import { environment } from '../../../environments/environment';

const API_ORIGIN = new URL(environment.apiUrl).origin;

/** Imagens salvas pela API vêm como `/uploads/...`, relativas à origem dela. */
export function assetUrl(url: string | null | undefined, fallback = ''): string {
  if (!url) return fallback;
  return url.startsWith('/') ? `${API_ORIGIN}${url}` : url;
}

/** Mídias configuradas nos bots são o endereço de uma imagem ou o identificador de um arquivo guardado no Telegram. */
export const isImageUrl = (media: string | null | undefined): boolean => /^(https?:\/)?\//i.test(media ?? '');

/** Avatar com as iniciais, gerado aqui: um serviço externo receberia o nome dos membros. */
export function avatarUrl(person: { name?: string | null; username?: string | null; avatar?: string | null; avatar_url?: string | null } | null | undefined): string {
  const image = person?.avatar ?? person?.avatar_url;
  if (image) return assetUrl(image);
  const words = (person?.name || person?.username || '?').replace(/^@/, '').trim().split(/\s+/);
  const initials = (words.length > 1 ? [words[0], words[words.length - 1]] : words).map((word) => [...word][0] ?? '').join('').toUpperCase();
  const safe = initials.replace(/[<>&"']/g, '') || '?';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#7c3aed"/><text x="32" y="33" fill="#fff" font-family="sans-serif" font-size="26" font-weight="600" text-anchor="middle" dominant-baseline="central">${safe}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function relativeTime(date: string | null | undefined, now = Date.now()): string {
  if (!date) return '—';
  const minutes = Math.round((now - new Date(date).getTime()) / 60_000);
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `há ${minutes} min`;
  if (minutes < 1440) return `há ${Math.floor(minutes / 60)} h`;
  if (minutes < 43_200) return `há ${Math.floor(minutes / 1440)} d`;
  return new Date(date).toLocaleDateString('pt-BR');
}

/** Valor digitado em reais ("38,50") para número. `null` quando não é um valor. */
export function parseMoney(value: string | number | null | undefined): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const text = (value ?? '').replace(/[R$\s]/g, '');
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+([.,]\d{1,2})?$/.test(text)) return null;
  return Number(text.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(text) ? text.replace(/\./g, '').replace(',', '.') : text);
}

@Pipe({ name: 'assetUrl' })
export class AssetUrlPipe implements PipeTransform {
  transform(url: string | null | undefined, fallback = ''): string { return assetUrl(url, fallback); }
}

@Pipe({ name: 'avatar' })
export class AvatarPipe implements PipeTransform {
  transform(person: Parameters<typeof avatarUrl>[0]): string { return avatarUrl(person); }
}

@Pipe({ name: 'relativeTime' })
export class RelativeTimePipe implements PipeTransform {
  transform(date: string | null | undefined): string { return relativeTime(date); }
}
