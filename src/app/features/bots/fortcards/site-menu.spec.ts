import { DEFAULT_DRAWER, ICON_LABELS, menuError, moved, MAX_DRAWER, MAX_TOP, navSpace, overflowWarning, SITE_PAGES, splitTop } from './site-menu';

describe('menus do site', () => {
  const menu = (bottom: number, drawer = 0, isDrawerEnabled = false) => ({ top: SITE_PAGES.slice(0, 3), side: SITE_PAGES.slice(4, 6), bottom: SITE_PAGES.slice(0, bottom), drawer: SITE_PAGES.slice(0, drawer), isDrawerEnabled });

  it('ligar o menu lateral não tira nenhum link da barra, e ele começa com as páginas do site', () => {
    expect([menuError(menu(5)), menuError(menu(5, 3, true)), menuError({ ...menu(5, 0, true), drawer: DEFAULT_DRAWER })]).toEqual([null, null, null]);
    expect(SITE_PAGES.length).toBeLessThan(MAX_DRAWER);
    for (const wrong of [menu(1), menu(6), menu(4, 0, true)]) expect(menuError(wrong)).not.toBeNull();
  });
  it('recusa endereço que não abre no site nem é https', () => {
    for (const path of ['loja', '//outro.site', 'javascript:alert(1)', 'http://x.com', '']) expect(menuError({ ...menu(3), drawer: [{ label: 'X', path, icon: 'link' }] })).toContain('https');
    expect(menuError({ ...menu(3), drawer: [{ label: 'X', path: 'https://t.me/FortniteBrasil', icon: 'send' }] })).toBeNull();
  });
  it('aceita os menus do computador vazios, mas não acima do limite', () => {
    expect(menuError({ ...menu(3), top: [], side: [] })).toBeNull();
    expect(menuError({ ...menu(3), top: SITE_PAGES.slice(0, MAX_TOP + 1) })).toContain('menu superior');
  });
  it('avisa quais links do menu superior vão para a barra lateral, a começar pelo Início', () => {
    const items = SITE_PAGES.slice(0, 4);
    const labels = (available: number) => splitTop(items, [40, 40, 40, 40], available).extra.map(({ label }) => label);
    expect([labels(238), labels(237), labels(110)]).toEqual([[], ['Início'], ['Início', 'Como jogar']]);
    expect(navSpace(1920)).toBeGreaterThan(navSpace(1180));
    const each = (width: number) => overflowWarning(items, items.map(() => width));
    expect(each(40)).toBeNull();
    expect(each(130)).toContain('Quando a tela for pequena');
    expect(each(400)).toContain('nem numa tela grande');
  });
  it('só oferece páginas com um ícone que existe e muda a ordem sem sair da lista', () => {
    for (const page of SITE_PAGES) expect(ICON_LABELS[page.icon]).toBeTruthy();
    expect([moved([1, 2, 3], 0, 1), moved([1, 2, 3], 0, -1), moved([1, 2, 3], 2, 1)]).toEqual([[2, 1, 3], [1, 2, 3], [1, 2, 3]]);
  });
});
