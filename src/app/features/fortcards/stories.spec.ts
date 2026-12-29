import { FortcardsStoryPage } from '../../core/api/generated';
import { bySeason, clubPages, moved, pageNumber, pageTexts, storyText } from './stories';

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

  it('junta a história do álbum na ordem de leitura', () => {
    const pages = [{ isCover: true, order: null, title: 'Capa', story: '', season: '' }, { isCover: false, order: 0, title: 'A Ilha', story: ' Era uma vez. ', season: '1' }];
    expect(storyText('Capítulo 1', pages)).toBe('Capítulo 1\n\nCapa · Capa\n\n001-002 · A Ilha\nEra uma vez.');
  });

  it('muda uma página de lugar sem perder nenhuma', () => {
    expect(moved([1, 2, 3, 4], 0, 2)).toEqual([2, 3, 1, 4]);
    expect(moved([1, 2, 3, 4], 3, 0)).toEqual([4, 1, 2, 3]);
    expect(moved([1, 2], 0, 5)).toEqual([1, 2]);
  });

  it('separa as páginas do Clubinho sem nunca incluir a capa', () => {
    const pages = [1, 2, 3, 4].map((id) => ({ id, isCover: id === 1, isClub: id < 3 }));
    const chosen = (access: 'none' | 'percent' | 'pages', percent = 50) => [...clubPages(pages, { access, percent })];
    expect([chosen('none'), chosen('pages'), chosen('percent', 1), chosen('percent'), chosen('percent', 100)]).toEqual([[], [2], [4], [3, 4], [2, 3, 4]]);
  });

  it('agrupa por temporada na ordem do álbum', () => {
    expect(bySeason([page(1, ''), page(2, '1'), page(3, '1'), page(4, '2')]).map((group) => [group.label, group.pages.length])).toEqual([['Abertura e extras', 1], ['Temporada 1', 2], ['Temporada 2', 1]]);
  });
});
