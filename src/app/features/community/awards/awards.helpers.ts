import type { AwardEventStatus } from '../../../core/api/generated';

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set([
  'youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com',
  'youtu.be', 'www.youtu.be', 'youtube-nocookie.com', 'www.youtube-nocookie.com',
]);

export const AWARD_ICON_OPTIONS: { value: number | null; label: string }[] = [
  { value: null, label: 'Padrão (estrela)' },
  { value: 0, label: 'Ícone 1 — Skin / Traje' },
  { value: 1, label: 'Ícone 2 — Temporada' },
  { value: 2, label: 'Ícone 3 — Modo de jogo' },
  { value: 3, label: 'Ícone 4 — Evento' },
  { value: 4, label: 'Ícone 5 — Absurdo' },
  { value: 5, label: 'Ícone 6 — Adm / Coroa' },
];

export const STATUS_META: Record<AwardEventStatus, { label: string; classes: string }> = {
  draft: { label: 'Rascunho', classes: 'bg-gray-500/15 text-gray-300 border border-gray-700/60' },
  open: { label: 'Votação aberta', classes: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' },
  closed: { label: 'Encerrado', classes: 'bg-amber-500/15 text-amber-300 border border-amber-500/30' },
  archived: { label: 'Arquivado', classes: 'bg-purple-500/15 text-purple-300 border border-purple-500/30' },
};

export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function extractYoutubeId(input: string | null | undefined): string | null {
  const raw = (input ?? '').trim();
  if (!raw) return null;
  if (YOUTUBE_ID.test(raw)) return raw;
  let parsed: URL;
  try {
    parsed = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  if (!YOUTUBE_HOSTS.has(host)) return null;
  const parts = parsed.pathname.split('/').filter(Boolean);
  let id: string | null = null;
  if (host === 'youtu.be' || host === 'www.youtu.be') id = parts[0] ?? null;
  else if (parts[0] === 'watch') id = parsed.searchParams.get('v');
  else if (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live' || parts[0] === 'v') id = parts[1] ?? null;
  else id = parsed.searchParams.get('v');
  return id && YOUTUBE_ID.test(id) ? id : null;
}

export function youtubeEmbedUrl(input: string | null | undefined): string | null {
  const id = extractYoutubeId(input);
  return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}

export function toDatetimeLocal(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromDatetimeLocal(value: string): string | null {
  const clean = value.trim();
  if (!clean) return null;
  const date = new Date(clean);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
