import { FortcardsCardStatus, FortcardsCoin, FortcardsPackRange, FortcardsQuest, FortcardsQuestKind, FortcardsQuestRepeat, FortcardsSchedule, FortcardsSeason, FortcardsSource, FortcardsStatementEntry, FortcardsTrade, FortcardsTradeStatus } from '../../../core/api/generated';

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
export const QUEST_ORDERS = [
  { value: 'position-asc', label: 'Número: crescente' }, { value: 'position-desc', label: 'Número: decrescente' },
  { value: 'created-asc', label: 'Mais antigas primeiro' }, { value: 'created-desc', label: 'Mais novas primeiro' },
];
export const COIN_OPTIONS = Object.entries(COINS).map(([value, label]) => ({ value: value as FortcardsCoin, label }));

/** O mesmo limite da API (`fortcards.pack-cards.ts`). */
export const MAX_PACK_CARDS = 10;
export function packRangeError({ min, max }: FortcardsPackRange): string | null {
  if (![min, max].every((value) => Number.isInteger(value) && value >= 1 && value <= MAX_PACK_CARDS)) return `Use números inteiros de 1 a ${MAX_PACK_CARDS}.`;
  return min > max ? 'O mínimo não pode ser maior que o máximo.' : null;
}

/** `target` é o nome da quantidade; sem ele, a missão não tem quantidade. `once` não se repetem, e `now` são as que olham como a pessoa está agora. */
export const QUEST_KINDS: Record<FortcardsQuestKind, { label: string; hint: string; target?: string; once?: boolean; now?: boolean }> = {
  start: { label: 'Começar a jogar', hint: 'Concluída quando a pessoa abre a conta, no bot ou no site.', once: true, now: true },
  album: { label: 'Criar o álbum', hint: 'Concluída ao escolher uma capa ou ao abrir o primeiro pacotinho no site.', once: true, now: true },
  cards: { label: 'Juntar cards diferentes', hint: 'Concluída ao chegar na quantidade de cards diferentes.', target: 'Cards diferentes', once: true, now: true },
  pack: { label: 'Abrir pacotinhos com cupom', hint: 'Conta cada pacotinho aberto com /card ou no site.', target: 'Pacotinhos' },
  star: { label: 'Abrir pacotinhos com estrela', hint: 'Conta cada pacotinho do Passe aberto com /estrela ou no site.', target: 'Pacotinhos' },
  receive: { label: 'Receber cards', hint: 'Conta cada card que entra no álbum, repetido ou não: pacotinho, loja, troca, Clube, live da Twitch ou entrega da equipe. Um card que as mesmas duas pessoas já trocaram entre si nos últimos 30 dias não conta de novo.', target: 'Cards' },
  crew: { label: 'Resgatar skins do Clube', hint: 'Conta cada skin recebida com /clube. Só para quem assina o Clubinho.', target: 'Skins' },
  shop: { label: 'Comprar cards na loja', hint: 'Conta cada compra com V-Bucks, em /loja ou no site.', target: 'Compras' },
  evolve: { label: 'Evoluir skins', hint: 'Conta cada evolução, em /evoluir ou no site.', target: 'Evoluções' },
  trade: { label: 'Concluir trocas', hint: 'Conta para os dois lados quando a troca é aceita. Precisa ter pelo menos um card que as duas pessoas ainda não trocaram entre si nos últimos 30 dias.', target: 'Trocas' },
  offer: { label: 'Abrir trocas', hint: 'Conta a troca que foi aceita ou que ficou aberta por pelo menos 1 hora. Depois disso, cancelar não tira o que já contou. Um rascunho, ou uma troca cancelada antes, não conta. Propostas diretas e contrapropostas contam quando são aceitas.', target: 'Trocas abertas' },
  wanted: { label: 'Pedir um card', hint: 'Conta o pedido em que a pessoa diz só o card que quer, como /trocar > 34, depois de 1 hora aberto ou quando alguém aceita.', target: 'Pedidos' },
  mark: { label: 'Marcar cards para troca', hint: 'Olha quantos cards diferentes estão marcados agora com /paratroca ou no site.', target: 'Cards marcados', once: true, now: true },
  favorite: { label: 'Favoritar cards', hint: 'Olha quantos cards estão favoritados agora. Só dá para favoritar no site.', target: 'Cards favoritos', once: true, now: true },
  like: { label: 'Curtir álbuns', hint: 'Conta cada álbum de outra pessoa curtido no site.', target: 'Curtidas dadas' },
  liked: { label: 'Receber curtidas', hint: 'Conta as curtidas no álbum da pessoa. O perfil dela precisa ser público.', target: 'Curtidas recebidas' },
  accounts: { label: 'Conectar contas', hint: 'Conta quantas das três contas (Telegram, Google e Twitch) a pessoa já ligou, sejam quais forem. Quem usa o bot já tem uma, o Telegram: com a quantidade 1, a missão se conclui sozinha. Para pedir a Twitch, use “Conectar a Twitch”.', target: 'Contas conectadas', once: true, now: true },
  twitch: { label: 'Conectar a Twitch', hint: 'Só se cumpre com uma conta da Twitch ligada em Configurações, Contas conectadas, no site. Telegram e Google não contam.', once: true, now: true },
  live_coupon: { label: 'Resgatar cupom em uma live', hint: 'Conta cada pacotinho de cupom entregue por Pontos do Canal da Twitch. Um resgate recusado não conta.', target: 'Resgates' },
  live_star: { label: 'Resgatar estrela em uma live', hint: 'Conta cada pacotinho de estrela entregue por Pontos do Canal da Twitch. Um resgate recusado não conta.', target: 'Resgates' },
  follow: { label: 'Seguir canais da Twitch', hint: 'A Twitch confirma quem segue. Vale um canal escolhido, de qualquer pessoa com “Sou streamer” ligado, ou qualquer canal de quem assina o Clubinho.', target: 'Canais seguidos', once: true, now: true },
  join: { label: 'Entrar em um canal ou grupo', hint: 'O bot precisa ser administrador do canal ou grupo para conferir quem entrou e quem saiu. Quem sai perde a recompensa, e os cards comprados com ela ficam bloqueados até a pessoa voltar.', once: true },
};
export const QUEST_OPTIONS = Object.entries(QUEST_KINDS).map(([value, { label }]) => ({ value: value as FortcardsQuestKind, label }));

export const REPEAT_OPTIONS: { value: FortcardsQuestRepeat; label: string; one: string; many: string }[] = [
  { value: 'hour', label: 'Horas', one: 'toda hora', many: 'horas' }, { value: 'day', label: 'Dias', one: 'todo dia', many: 'dias' },
  { value: 'week', label: 'Semanas', one: 'toda semana', many: 'semanas' }, { value: 'month', label: 'Meses', one: 'todo mês', many: 'meses' },
];
export function repeatLabel(unit?: FortcardsQuestRepeat | null, every = 1): string {
  const option = REPEAT_OPTIONS.find((item) => item.value === unit);
  return !option ? '' : every === 1 ? option.one : `a cada ${every} ${option.many}`;
}

/** Em que ponto da agenda a missão está. Sem datas e ligada, ela só está no ar. */
export function questState({ isActive, startsAt, endsAt }: Pick<FortcardsQuest, 'isActive' | 'startsAt' | 'endsAt'>, now = Date.now()): { label: string; badge: string } {
  if (!isActive) return { label: 'Desligada', badge: 'bg-gray-700/40 text-gray-400' };
  if (endsAt && new Date(endsAt).getTime() <= now) return { label: 'Encerrada', badge: 'bg-gray-700/40 text-gray-400' };
  if (startsAt && new Date(startsAt).getTime() > now) return { label: 'Agendada', badge: 'bg-amber-500/10 text-amber-400' };
  return { label: 'No ar', badge: 'bg-green-500/10 text-green-400' };
}

/** O campo `datetime-local` trabalha com a hora local, sem fuso. */
export const toLocalInput = (value?: string | null): string =>
  value ? new Date(new Date(value).getTime() - new Date(value).getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : '';

export const ORIGINS: Record<FortcardsStatementEntry.OriginEnum, string> = {
  fix: 'Acerto', start: 'Boas-vindas', free: 'Cupons grátis', card: 'Pacotinho aberto', daily: 'Pacotinhos do dia', quest: 'Missão', bonus: 'Bônus do painel',
  shop: 'Compra na loja', reset: 'Coleção apagada', left: 'Saiu do canal da missão', back: 'Voltou ao canal da missão', game: 'Pontos dos jogos',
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

export const undoneCards = ({ updated, skipped }: { updated: number; skipped: number }) =>
  `${updated === 1 ? '1 card voltou' : `${updated.toLocaleString('pt-BR')} cards voltaram`} ao que era.${skipped ? ` ${skipped.toLocaleString('pt-BR')} mudaram de novo depois e ficaram como estão.` : ''}`;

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
