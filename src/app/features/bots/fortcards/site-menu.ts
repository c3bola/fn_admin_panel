import { FortcardsMenuIcon, FortcardsMenuItem, FortcardsSiteMenu } from '../../../core/api/generated';

/** As páginas do site, para montar o menu sem digitar endereços. */
export const SITE_PAGES: FortcardsMenuItem[] = [
  { label: 'Início', path: '/', icon: 'home' }, { label: 'Loja', path: '/loja', icon: 'shop' }, { label: 'Trocas', path: '/trocas', icon: 'trades' }, { label: 'Como jogar', path: '/como-jogar', icon: 'help' },
  { label: 'Álbum', path: '/conta/album', icon: 'album' }, { label: 'Pacotinhos', path: '/conta/pacotinhos', icon: 'package' }, { label: 'Missões', path: '/conta/missoes', icon: 'quests' }, { label: 'Evoluções', path: '/conta/evolucoes', icon: 'evolution' },
  { label: 'Minhas trocas', path: '/conta/trocas', icon: 'repeat' }, { label: 'Desejos', path: '/conta/desejos', icon: 'star' }, { label: 'Avisos', path: '/conta/notificacoes', icon: 'bell' }, { label: 'Ajustes', path: '/conta/configuracoes', icon: 'settings' },
  { label: 'Álbuns', path: '/album', icon: 'book' }, { label: 'Cards', path: '/cards', icon: 'cards' }, { label: 'Colecionadores', path: '/colecionadores', icon: 'users' }, { label: 'Ranking', path: '/ranking', icon: 'trophy' },
  { label: 'Apoiadores', path: '/apoiadores', icon: 'heart' }, { label: 'Perguntas', path: '/perguntas', icon: 'help' }, { label: 'Sobre', path: '/sobre', icon: 'info' }, { label: 'Clubinho', path: '/clubinho', icon: 'crown' },
];
/** Os ícones que o site sabe mostrar. */
export const ICON_LABELS: Record<FortcardsMenuIcon, string> = {
  home: 'Casa', cards: 'Cards', book: 'Livro', album: 'Álbum', shop: 'Sacola', trades: 'Setas de troca', repeat: 'Repetir', users: 'Pessoas', trophy: 'Troféu', help: 'Interrogação', package: 'Pacote', evolution: 'DNA',
  quests: 'Lista', bell: 'Sino', settings: 'Engrenagem', heart: 'Coração', star: 'Estrela', ticket: 'Cupom', gem: 'Joia', gift: 'Presente', crown: 'Coroa', info: 'Informação', send: 'Enviar', link: 'Link',
};
export const ICON_OPTIONS = Object.entries(ICON_LABELS).map(([value, label]) => ({ value: value as FortcardsMenuIcon, label }));
export const MAX_DRAWER = 30;
/** Links do cabeçalho e da barra lateral do computador. */
export const MAX_TOP = 12;
export const MAX_SIDE = 12;
/** Links da barra. O botão do menu lateral aparece depois deles e não ocupa o lugar de nenhum. */
export const MAX_BOTTOM = 5;
/** O menu lateral de quem o liga pela primeira vez: todas as páginas, para só organizar. O Clubinho fica de fora porque a página dele pode estar desligada. */
export const DEFAULT_DRAWER = SITE_PAGES.filter(({ path }) => path !== '/clubinho');

const LINK = /^(\/(?!\/)[A-Za-z0-9/_-]*|https:\/\/\S+)$/;
/** O que falta para o menu poder ser salvo, com as mesmas regras da API, ou `null`. */
export function menuError(menu: FortcardsSiteMenu): string | null {
  const items = [...menu.top, ...menu.side, ...menu.bottom, ...menu.drawer];
  if (items.some(({ label }) => !label.trim())) return 'Todo link precisa de um nome.';
  const wrong = items.find(({ path }) => !LINK.test(path));
  if (wrong) return `O endereço de “${wrong.label}” precisa ser uma página do site, como /loja, ou começar com https://`;
  if (menu.top.length > MAX_TOP || menu.side.length > MAX_SIDE) return `O menu superior e a barra lateral têm lugar para ${MAX_TOP} links cada.`;
  if (menu.bottom.length < 2) return 'A barra de baixo precisa de pelo menos dois links.';
  if (menu.bottom.length > MAX_BOTTOM) return `A barra de baixo tem lugar para ${MAX_BOTTOM} links.`;
  return menu.isDrawerEnabled && !menu.drawer.length ? 'Escolha pelo menos um link para o menu lateral, ou desligue-o.' : null;
}

/** As telas da prévia, em pixels de largura. Abaixo de 1121 o site troca os dois menus do computador pela barra de baixo. */
export const SCREENS = [
  { id: 'large', label: 'Tela grande', width: 1920 }, { id: 'laptop', label: 'Notebook', width: 1366 }, { id: 'small', label: 'Tela pequena', width: 1180 }, { id: 'phone', label: 'Celular', width: 390 },
] as const;
export type Screen = (typeof SCREENS)[number];

/** Medidas de `fortcards-site` (`layout/shell.css` e `main-nav.ts`): uma mudança lá precisa ser repetida aqui. */
export const NAV_GAP = 26;
const RAIL = 88;
const SCROLLBAR = 15;
const BAR = { margin: 40, max: 1240, padding: 48 };
/** O logo, o saldo, o sino e a foto de quem entrou, com os espaços entre eles. */
const BESIDE_NAV = 531;
/** O que sobra para os links do cabeçalho. */
export const navSpace = (screen: number): number => Math.max(0, Math.min(screen - SCROLLBAR - RAIL - BAR.margin, BAR.max) - BAR.padding - BESIDE_NAV);

function fit(widths: number[], available: number): number {
  let used = -NAV_GAP;
  let count = 0;
  while (count < widths.length && used + NAV_GAP + widths[count] <= available) used += NAV_GAP + widths[count++];
  return count;
}
/** Os links que ficam no cabeçalho e os que o site leva para o menu lateral, com a mesma regra dele: se faltar lugar, o Início sai primeiro. */
export function splitTop(items: FortcardsMenuItem[], widths: number[], available: number): { shown: FortcardsMenuItem[]; extra: FortcardsMenuItem[] } {
  if (fit(widths, available) >= items.length) return { shown: items, extra: [] };
  const others = items.map((item, index) => ({ item, width: widths[index] })).filter(({ item }) => item.path !== '/');
  const shown = others.slice(0, fit(others.map(({ width }) => width), available)).map(({ item }) => item);
  return { shown, extra: items.filter((item) => !shown.includes(item)) };
}

/** O aviso de que o menu superior tem links demais, da maior tela em que algum fica de fora, ou `null`. */
export function overflowWarning(items: FortcardsMenuItem[], widths: number[]): string | null {
  const names = (extra: FortcardsMenuItem[]) => new Intl.ListFormat('pt-BR').format(extra.map(({ label }) => label || 'link sem nome'));
  for (const { id, width } of SCREENS) {
    if (id === 'phone') continue;
    const { extra } = splitTop(items, widths, navSpace(width));
    if (extra.length) {
      return id === 'large' ? `Há links demais: nem numa tela grande cabem todos. Os extras vão para a barra lateral, no botão de menu: ${names(extra)}.`
        : `Em telas menores não cabem todos. Quando a tela for pequena, os extras vão para a barra lateral, no botão de menu: ${names(extra)}.`;
    }
  }
  return null;
}

export function moved<T>(items: T[], index: number, step: -1 | 1): T[] {
  const next = [...items];
  const target = index + step;
  if (target < 0 || target >= next.length) return items;
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}
