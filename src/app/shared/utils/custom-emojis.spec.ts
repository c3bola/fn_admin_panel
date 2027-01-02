import { describe, expect, it } from 'vitest';
import type { CustomEmoji } from '../../core/api/generated';
import { emojiPacks } from './custom-emojis';

const emoji = (id: string, title: string | null, setName: string | null) => ({ id, emoji: '🔥', title, setName, setTitle: setName && `Pacote ${setName}`, format: 'static', imageUrl: null, code: '' }) as CustomEmoji;
const list = [emoji('1', 'Coração', 'a'), emoji('2', null, 'a'), emoji('3', null, null)];

describe('emojis premium', () => {
  it('separa por pacote, com os avulsos à parte', () => {
    expect(emojiPacks(list).map(({ title, emojis }) => [title, emojis.length])).toEqual([['Pacote a', 2], ['Sem pacote', 1]]);
  });

  it('busca por nome sem acento, pacote, emoji e código', () => {
    const found = (search: string) => emojiPacks(list, search).flatMap(({ emojis }) => emojis.map(({ id }) => id));
    expect([found('coracao'), found('pacote a'), found('🔥'), found('3'), found('nada')]).toEqual([['1'], ['1', '2'], ['1', '2', '3'], ['3'], []]);
  });
});
