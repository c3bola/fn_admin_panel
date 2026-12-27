import { FortcardsStoryPage } from '../../core/api/generated';
import { bySeason, moved, pageNumber, pageTexts } from './stories';

const page = (id: number, season: string) => ({ id, season }) as FortcardsStoryPage;

describe('álbuns ilustrados', () => {
  it('escreve os textos da página como a API', () => {
    const texts = pageTexts({ season: 'X', section: 'A Ilha', title: 'Título à parte', scene: 'Cratera', story: ' Texto ', effect: 'none' }, 'Capítulo 1', 4);
    expect(texts['page.eyebrow']).toBe('TEMPORADA X   /   A ILHA');
    expect(texts['page.title']).toBe('TÍTULO À PARTE');
    expect([texts['page.left'], texts['page.right'], texts['page.story']]).toEqual(['009', '010', 'Texto']);
  });

  it('numera as duplas, menos a capa e as ocultas', () => {
    expect(pageNumber({ isCover: true, order: null })).toBe('Capa');
    expect(pageNumber({ isCover: false, order: null })).toBe('Oculta');
    expect(pageNumber({ isCover: false, order: 0 })).toBe('001-002');
  });

  it('muda uma página de lugar sem perder nenhuma', () => {
    expect(moved([1, 2, 3, 4], 0, 2)).toEqual([2, 3, 1, 4]);
    expect(moved([1, 2, 3, 4], 3, 0)).toEqual([4, 1, 2, 3]);
    expect(moved([1, 2], 0, 5)).toEqual([1, 2]);
  });

  it('agrupa por temporada na ordem do álbum', () => {
    expect(bySeason([page(1, ''), page(2, '1'), page(3, '1'), page(4, '2')]).map((group) => [group.label, group.pages.length])).toEqual([['Abertura e extras', 1], ['Temporada 1', 2], ['Temporada 2', 1]]);
  });
});
