import { bottomLimit, ICON_LABELS, menuError, moved, SITE_PAGES } from './site-menu';

describe('menus do site', () => {
  const menu = (bottom: number, drawer = 0, isDrawerEnabled = false) => ({ bottom: SITE_PAGES.slice(0, bottom), drawer: SITE_PAGES.slice(0, drawer), isDrawerEnabled });

  it('guarda um lugar da barra para o botão do menu lateral', () => {
    expect([bottomLimit({ isDrawerEnabled: false }), bottomLimit({ isDrawerEnabled: true })]).toEqual([5, 4]);
    expect([menuError(menu(5)), menuError(menu(4, 3, true))]).toEqual([null, null]);
    for (const wrong of [menu(1), menu(5, 3, true), menu(4, 0, true)]) expect(menuError(wrong)).not.toBeNull();
  });
  it('recusa endereço que não abre no site nem é https', () => {
    for (const path of ['loja', '//outro.site', 'javascript:alert(1)', 'http://x.com', '']) expect(menuError({ ...menu(3), drawer: [{ label: 'X', path, icon: 'link' }] })).toContain('https');
    expect(menuError({ ...menu(3), drawer: [{ label: 'X', path: 'https://t.me/FortniteBrasil', icon: 'send' }] })).toBeNull();
  });
  it('só oferece páginas com um ícone que existe e muda a ordem sem sair da lista', () => {
    for (const page of SITE_PAGES) expect(ICON_LABELS[page.icon]).toBeTruthy();
    expect([moved([1, 2, 3], 0, 1), moved([1, 2, 3], 0, -1), moved([1, 2, 3], 2, 1)]).toEqual([[2, 1, 3], [1, 2, 3], [1, 2, 3]]);
  });
});
