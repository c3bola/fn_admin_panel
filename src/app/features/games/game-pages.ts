/** As páginas de cada jogo no menu, na ordem dele. O `id` é o fim do endereço: `/jogos/infinito/corrida`. `aba` é o nome que a página tinha quando era uma aba. */
export const GAME_PAGES = [
  { id: 'visao-geral', label: 'Visão geral', icon: 'Gamepad2', aba: 'settings' }, { id: 'corrida', label: 'Corrida e fases', icon: 'Zap' }, { id: 'facil', label: 'Modo fácil', icon: 'Smile' }, { id: 'proporcoes', label: 'Proporções', icon: 'SlidersHorizontal' }, { id: 'cenarios', label: 'Cenários', icon: 'Layers' }, { id: 'elementais', label: 'Elementais', icon: 'Sparkles', aba: 'elementals' },
  { id: 'personagens', label: 'Personagens', icon: 'Shirt' }, { id: 'paraquedas', label: 'Paraquedas', icon: 'Umbrella' }, { id: 'pontos', label: 'Central de pontos', icon: 'Coins' }, { id: 'loja', label: 'Loja', icon: 'ShoppingCart', aba: 'shop' }, { id: 'musicas', label: 'Músicas', icon: 'Music' },
  { id: 'premios', label: 'Prêmios na pista', icon: 'Gift' }, { id: 'efeitos', label: 'Efeitos', icon: 'Flame' }, { id: 'posicao', label: 'Posição dos efeitos', icon: 'Crosshair' }, { id: 'apoiadores', label: 'Apoiadores', icon: 'Handshake' },
  { id: 'textos', label: 'Textos e guia', icon: 'ScrollText', aba: 'texts' }, { id: 'arquivos', label: 'Imagens e sons', icon: 'Images', aba: 'files' }, { id: 'telegram', label: 'Telegram', icon: 'MessageSquare', aba: 'telegram' },
  { id: 'segredo', label: 'Segredo', icon: 'Star' }, { id: 'placares', label: 'Placares', icon: 'Trophy' }, { id: 'partidas', label: 'Partidas e replays', icon: 'ShieldAlert', aba: 'runs' },
] as const satisfies readonly { id: string; label: string; icon: string; aba?: string }[];
export type GamePage = (typeof GAME_PAGES)[number]['id'];

/** Um endereço errado abre a visão geral. */
export const gamePage = (id: unknown) => GAME_PAGES.find((page) => page.id === id) ?? GAME_PAGES[0];
/** O primeiro jogo. Os endereços de quando só havia ele não diziam o jogo. */
export const FIRST_GAME = 'infinito';
/** `/jogos/corrida`, de antes, vira `/jogos/infinito/corrida`; `/jogos/infinito` abre a primeira página do jogo. */
export const gameRoute = (part: string): string => GAME_PAGES.some(({ id }) => id === part) ? `/jogos/${FIRST_GAME}/${part}` : `/jogos/${part}/${GAME_PAGES[0].id}`;
/** Os endereços que existem, para conferir os links da ajuda e das notas. */
export const gamePaths = (path: string): string[] => path === '/jogos/:code' ? GAME_PAGES.map(({ id }) => `/jogos/${id}`) : path === '/jogos/:code/:page' ? GAME_PAGES.map(({ id }) => `/jogos/${FIRST_GAME}/${id}`) : [path];
/** Os endereços ainda mais antigos, `/jogos?aba=files`, continuam valendo. */
export const pageOfTab = (aba: unknown): GamePage => GAME_PAGES.find((page) => 'aba' in page && page.aba === aba)?.id ?? 'visao-geral';
