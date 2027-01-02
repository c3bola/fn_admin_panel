import type { CustomEmoji } from '../../core/api/generated';

export interface EmojiPack { name: string | null; title: string; emojis: CustomEmoji[] }

const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Emojis por pacote, na ordem da API. A busca olha o nome dado pela equipe, o emoji comum, o pacote e o código. */
export function emojiPacks(emojis: CustomEmoji[], search = ''): EmojiPack[] {
  const term = plain(search.trim());
  const packs = new Map<string | null, EmojiPack>();
  for (const item of emojis) {
    if (term && ![item.title, item.emoji, item.setTitle, item.id].some((value) => value && plain(value).includes(term))) continue;
    const pack = packs.get(item.setName) ?? { name: item.setName, title: item.setTitle ?? item.setName ?? 'Sem pacote', emojis: [] };
    pack.emojis.push(item);
    packs.set(item.setName, pack);
  }
  return [...packs.values()];
}
