import { FortcardsStory, FortcardsStoryClub, FortcardsStoryContent, FortcardsStoryEffect, FortcardsStoryInput, FortcardsStoryLayout, FortcardsStoryPage } from '../../core/api/generated';

export const EFFECTS: { value: FortcardsStoryEffect; label: string }[] = [
  { value: 'none', label: 'Nenhum' }, { value: 'snow', label: 'Neve' }, { value: 'embers', label: 'Brasas' }, { value: 'stars', label: 'Estrelas' }, { value: 'leaves', label: 'Folhas' }, { value: 'dust', label: 'Poeira' },
];
export const LAYOUTS: { value: FortcardsStoryLayout; label: string; hint: string }[] = [
  { value: 'faixa', label: 'Faixa', hint: 'Título e história à esquerda, espaço para cards embaixo' }, { value: 'diagonal', label: 'Diagonal', hint: 'História na base direita, espaço para cards nos dois lados' },
  { value: 'janela', label: 'Janela', hint: 'História no alto da direita' }, { value: 'horizonte', label: 'Horizonte', hint: 'Arte em destaque, poucos cards' },
  { value: 'destaque', label: 'Destaque', hint: 'Arte em destaque, um ou dois cards grandes' }, { value: 'panorama', label: 'Panorama', hint: 'Só a arte e a história' },
];

export const settingsOf = ({ title, description, chapter, chapterLabel, isPublished, effectsEnabled, soundEnabled, copyGuardEnabled, musicUrl, turnSoundUrl }: FortcardsStory): FortcardsStoryInput => (
  { title, description, chapter, chapterLabel, isPublished, effectsEnabled, soundEnabled, copyGuardEnabled: copyGuardEnabled ?? false, musicUrl, turnSoundUrl });

const folio = (value: number) => String(value).padStart(3, '0');
/** `001-002`, `Capa` ou `Oculta`. */
export const pageNumber = ({ isCover, order }: Pick<FortcardsStoryPage, 'isCover' | 'order'>) => isCover ? 'Capa' : order === null ? 'Oculta' : `${folio(order * 2 + 1)}-${folio(order * 2 + 2)}`;

const upper = (value: string) => value.trim().toLocaleUpperCase('pt-BR');
/** O que a imagem final escreve em cada campo. A mesma conta de `pageFields`, na API (`fortcards.story-pages.ts`). */
export function pageTexts({ season, section, title, scene, story }: FortcardsStoryContent, chapterLabel: string, order: number | null): Record<string, string> {
  return {
    'page.eyebrow': upper([season.trim() && `Temporada ${season.trim()}`, section.trim()].filter(Boolean).join('   /   ')),
    'page.title': upper(title), 'page.story': story.trim(), 'page.scene': upper(scene), 'page.chapter': upper(chapterLabel),
    'page.left': order === null ? '' : folio(order * 2 + 1), 'page.right': order === null ? '' : folio(order * 2 + 2),
  };
}

/** Páginas que só o Clubinho vê, entre as visíveis e na ordem do álbum. A mesma conta da API (`clubPages`, em `fortcards.story.ts`). */
export function clubPages(pages: Pick<FortcardsStoryPage, 'id' | 'isCover' | 'isClub'>[], { access, percent }: Pick<FortcardsStoryClub, 'access' | 'percent'>): Set<number> {
  const inside = pages.filter((page) => !page.isCover);
  const chosen = access === 'pages' ? inside.filter((page) => page.isClub) : access === 'percent' ? inside.slice(inside.length - Math.ceil((inside.length * percent) / 100)) : [];
  return new Set(chosen.map((page) => page.id));
}

/** A lista com um item em outro lugar. */
export function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const result = [...list];
  if (from < 0 || from >= list.length || to < 0 || to >= list.length) return result;
  result.splice(to, 0, ...result.splice(from, 1));
  return result;
}

/** A história do álbum em texto corrido, na ordem de leitura. */
export function storyText(title: string, pages: Pick<FortcardsStoryPage, 'isCover' | 'order' | 'title' | 'story' | 'season'>[]): string {
  return [title, ...pages.map((page) => [`${pageNumber(page)} · ${page.title}`, page.story.trim()].filter(Boolean).join('\n'))].join('\n\n');
}

/** Páginas agrupadas por temporada, na ordem do álbum. A capa e as sem temporada ficam no grupo em que aparecem. */
export function bySeason(pages: FortcardsStoryPage[]): { label: string; pages: FortcardsStoryPage[] }[] {
  const groups: { label: string; pages: FortcardsStoryPage[] }[] = [];
  for (const page of pages) {
    const label = page.season ? `Temporada ${page.season}` : 'Abertura e extras';
    const last = groups.at(-1);
    if (last?.label === label) last.pages.push(page);
    else groups.push({ label, pages: [page] });
  }
  return groups;
}
