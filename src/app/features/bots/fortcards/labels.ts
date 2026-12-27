import { FortcardsCardStatus, FortcardsCoin, FortcardsQuestKind, FortcardsSchedule, FortcardsSeason, FortcardsSource, FortcardsStatementEntry, FortcardsTrade, FortcardsTradeStatus } from '../../../core/api/generated';

/** Como a skin foi lançada. O /card sorteia as da Loja de Itens e o /estrela, as do Passe de Batalha. */
export const SOURCES: Record<FortcardsSource, string> = {
  itemshop: 'Loja de Itens', battlepass: 'Passe de Batalha', smallpass: 'Minipasse', crew: 'Clube do Fortnite', startpack: 'Pacote inicial', cash: 'Pacote pago',
  savetheworld: 'Salve o Mundo', playstation: 'PlayStation', xbox: 'Xbox', switch: 'Nintendo Switch', mobile: 'Celular', twitch: 'Twitch', nvidia: 'NVIDIA', intel: 'Intel',
};
export const SOURCE_OPTIONS = Object.entries(SOURCES).map(([value, label]) => ({ value: value as FortcardsSource, label }));

export const CARD_STATUS: Record<FortcardsCardStatus, { label: string; badge: string }> = {
  available: { label: 'Disponível', badge: 'bg-green-500/10 text-green-400' },
  pending: { label: 'Pendente', badge: 'bg-amber-500/10 text-amber-400' },
  hidden: { label: 'Fora dos pacotinhos', badge: 'bg-gray-700/40 text-gray-400' },
};
export const CARD_STATUS_OPTIONS = Object.entries(CARD_STATUS).map(([value, { label }]) => ({ value: value as FortcardsCardStatus, label }));

export const SCHEDULE_STATE: Record<FortcardsSchedule.StateEnum, { label: string; badge: string }> = {
  waiting: { label: 'Aguardando', badge: 'bg-amber-500/10 text-amber-400' },
  running: { label: 'No ar', badge: 'bg-green-500/10 text-green-400' },
  done: { label: 'Encerrado', badge: 'bg-gray-700/40 text-gray-400' },
};

/** O que falta para as datas de um agendamento valerem, ou `null`. Os valores são os de um `datetime-local`. */
export function scheduleError(start: string, end: string, now = Date.now()): string | null {
  if (!start && !end) return 'Escolha pelo menos uma data.';
  if ([start, end].some((date) => date && new Date(date).getTime() <= now)) return 'As datas precisam estar no futuro.';
  return start && end && new Date(end) <= new Date(start) ? 'A saída precisa ser depois da entrada.' : null;
}

export const COINS: Record<FortcardsCoin, string> = { coupon: '🎟 Cupom', star: '⭐️ Estrela', vbuck: '💰 V-Bucks' };
export const COIN_OPTIONS = Object.entries(COINS).map(([value, label]) => ({ value: value as FortcardsCoin, label }));

export const QUEST_KINDS: Record<FortcardsQuestKind, { label: string; hint: string }> = {
  start: { label: 'Começar a jogar', hint: 'Concluída no primeiro contato com o bot.' },
  album: { label: 'Criar o álbum', hint: 'Concluída ao escolher uma capa.' },
  cards: { label: 'Juntar cards diferentes', hint: 'Concluída ao chegar na quantidade de cards diferentes.' },
  star: { label: 'Usar uma estrela', hint: 'Concluída ao abrir um card do Passe com /estrela.' },
  join: { label: 'Entrar em um canal ou grupo', hint: 'O bot precisa ser administrador do canal ou grupo para conferir quem entrou e quem saiu. Quem sai perde a recompensa, e os cards comprados com ela ficam bloqueados até a pessoa voltar.' },
};
export const QUEST_OPTIONS = Object.entries(QUEST_KINDS).map(([value, { label }]) => ({ value: value as FortcardsQuestKind, label }));

export const ORIGINS: Record<FortcardsStatementEntry.OriginEnum, string> = {
  start: 'Boas-vindas', free: 'Cupons grátis', card: 'Pacotinho aberto', daily: 'Pacotinhos do dia', quest: 'Missão', bonus: 'Bônus do painel',
  shop: 'Compra na loja', reset: 'Coleção apagada', left: 'Saiu do canal da missão', back: 'Voltou ao canal da missão',
};

export const TRADE_KINDS: Record<FortcardsTrade.KindEnum, string> = { direct: 'Direta', offer: 'Oferta na vitrine' };
export const TRADE_STATUS: Record<FortcardsTradeStatus, { label: string; badge: string }> = {
  draft: { label: 'Não publicada', badge: 'bg-gray-700/40 text-gray-400' },
  open: { label: 'Aberta', badge: 'bg-purple-600/20 text-purple-300' },
  done: { label: 'Concluída', badge: 'bg-green-500/10 text-green-400' },
  cancelled: { label: 'Cancelada', badge: 'bg-red-500/10 text-red-400' },
  expired: { label: 'Vencida', badge: 'bg-amber-500/10 text-amber-400' },
};
export const TRADE_STATUS_OPTIONS = Object.entries(TRADE_STATUS).map(([value, { label }]) => ({ value: value as FortcardsTradeStatus, label }));

/** `Temporada 2`, ou o nome das temporadas que não têm número (OG, Remix). */
export const seasonLabel = (season: string | null) => !season ? 'Sem temporada' : /^\d/.test(season) ? `Temporada ${season}` : season;

export interface PeriodOption { value: string; label: string; chapter: number; season?: string; cards: number; available: number; pending: number }

const total = (items: FortcardsSeason[], value: (item: FortcardsSeason) => number) => items.reduce((sum, item) => sum + value(item), 0);

/** Uma lista só para capítulo e temporada: cada capítulo inteiro, seguido das temporadas dele. */
export function periodOptions(seasons: FortcardsSeason[]): { label: string; options: PeriodOption[] }[] {
  return [...new Set(seasons.map((item) => item.chapter))].map((chapter) => {
    const own = seasons.filter((item) => item.chapter === chapter);
    const count = (items: FortcardsSeason[]) => ({
      cards: total(items, (item) => item.cards), available: total(items, (item) => item.availableCards), pending: total(items, (item) => item.pendingCards ?? 0) });
    if (!chapter) return { label: 'Outros', options: [{ value: '0', label: 'Lançamento desconhecido', chapter, ...count(own) }] };
    return {
      label: `Capítulo ${chapter}`,
      options: [
        { value: String(chapter), label: `Capítulo ${chapter} inteiro`, chapter, ...count(own) },
        ...own.filter((item) => item.season).map((item) => ({ value: `${chapter}/${item.season}`, label: `Cap. ${chapter} · ${seasonLabel(item.season)}`, chapter, season: item.season!, ...count([item]) })),
      ],
    };
  });
}

export const changedCards = (count: number) => !count ? 'Nenhum card precisou mudar.' : count === 1 ? '1 card alterado.' : `${count.toLocaleString('pt-BR')} cards alterados.`;

/** Um clique em `id`: entra na seleção ou sai dela. */
export const toggled = (ids: ReadonlySet<number>, id: number): Set<number> => {
  const next = new Set(ids);
  if (!next.delete(id)) next.add(id);
  return next;
};

/** Lê os horários digitados ("9:15, 21:15"). `null` quando algum não é um horário. */
export function parseTimes(text: string): string[] | null {
  const times = text.split(/[\s,;]+/).filter(Boolean).map((time) => time.padStart(5, '0'));
  return times.every((time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time)) ? [...new Set(times)].sort() : null;
}
