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
/** Links da barra. O botão do menu lateral aparece depois deles e não ocupa o lugar de nenhum. */
export const MAX_BOTTOM = 5;
/** O menu lateral de quem o liga pela primeira vez: todas as páginas, para só organizar. O Clubinho fica de fora porque a página dele pode estar desligada. */
export const DEFAULT_DRAWER = SITE_PAGES.filter(({ path }) => path !== '/clubinho');

const LINK = /^(\/(?!\/)[A-Za-z0-9/_-]*|https:\/\/\S+)$/;
/** O que falta para o menu poder ser salvo, com as mesmas regras da API, ou `null`. */
export function menuError(menu: FortcardsSiteMenu): string | null {
  const items = [...menu.bottom, ...menu.drawer];
  if (items.some(({ label }) => !label.trim())) return 'Todo link precisa de um nome.';
  const wrong = items.find(({ path }) => !LINK.test(path));
  if (wrong) return `O endereço de “${wrong.label}” precisa ser uma página do site, como /loja, ou começar com https://`;
  if (menu.bottom.length < 2) return 'A barra de baixo precisa de pelo menos dois links.';
  if (menu.bottom.length > MAX_BOTTOM) return `A barra de baixo tem lugar para ${MAX_BOTTOM} links.`;
  return menu.isDrawerEnabled && !menu.drawer.length ? 'Escolha pelo menos um link para o menu lateral, ou desligue-o.' : null;
}

export function moved<T>(items: T[], index: number, step: -1 | 1): T[] {
  const next = [...items];
  const target = index + step;
  if (target < 0 || target >= next.length) return items;
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}
