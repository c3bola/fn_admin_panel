/** As páginas da seção JOGOS do menu, na ordem dele. O `id` é o fim do endereço: `/jogos/corrida`. `aba` é o nome que a página tinha quando era uma aba. */
export const GAME_PAGES = [
  { id: 'visao-geral', label: 'Visão geral', icon: 'Gamepad2', aba: 'settings' }, { id: 'corrida', label: 'Corrida e fases', icon: 'Zap' }, { id: 'elementais', label: 'Elementais', icon: 'Sparkles', aba: 'elementals' },
  { id: 'personagens', label: 'Personagens', icon: 'Shirt' }, { id: 'loja', label: 'Pontos e loja', icon: 'ShoppingCart', aba: 'shop' }, { id: 'musicas', label: 'Músicas', icon: 'Music' },
  { id: 'premios', label: 'Prêmios na pista', icon: 'Gift' }, { id: 'efeitos', label: 'Efeitos', icon: 'Flame' }, { id: 'apoiadores', label: 'Apoiadores', icon: 'Handshake' },
  { id: 'textos', label: 'Textos e guia', icon: 'ScrollText', aba: 'texts' }, { id: 'arquivos', label: 'Imagens e sons', icon: 'Images', aba: 'files' }, { id: 'telegram', label: 'Telegram', icon: 'MessageSquare', aba: 'telegram' },
  { id: 'partidas', label: 'Partidas suspeitas', icon: 'ShieldAlert', aba: 'runs' },
] as const satisfies readonly { id: string; label: string; icon: string; aba?: string }[];
export type GamePage = (typeof GAME_PAGES)[number]['id'];

/** Um endereço errado abre a visão geral. */
export const gamePage = (id: unknown) => GAME_PAGES.find((page) => page.id === id) ?? GAME_PAGES[0];
/** Os endereços antigos, `/jogos?aba=files`, continuam valendo. */
export const pageOfTab = (aba: unknown): GamePage => GAME_PAGES.find((page) => 'aba' in page && page.aba === aba)?.id ?? 'visao-geral';
