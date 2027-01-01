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
/** O limite do contrato. */
export const MAX_QUEST_TARGET = 10_000_000;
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

const RIVAL = 'Numa mesma corrida contam todos; cada pessoa conta como rival uma vez por dia.';
const RACE = 'Só valem corridas de 100 metros ou mais, feitas com a conta e aprovadas na conferência.';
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
  game_run: { label: 'Completar corridas', hint: `Conta cada corrida. ${RACE}`, target: 'Corridas' },
  game_day: { label: 'Jogar em dias diferentes', hint: `Conta os dias com pelo menos uma corrida, no horário de Brasília. ${RACE}`, target: 'Dias' },
  game_score: { label: 'Fazer um placar', hint: `Olha a melhor corrida. ${RACE}`, target: 'Placar numa corrida' },
  game_distance: { label: 'Ir longe numa corrida', hint: `Olha a corrida mais longa. ${RACE}`, target: 'Metros numa corrida' },
  game_metres: { label: 'Somar metros', hint: `Soma todas as corridas. ${RACE}`, target: 'Metros somados' },
  game_stage: { label: 'Chegar a uma fase', hint: `A corrida começa na fase 1, e cada portal leva à seguinte. ${RACE}`, target: 'Número da fase' },
  game_coin: { label: 'Pegar moedas da pista', hint: `Soma todas as corridas. ${RACE}`, target: 'Moedas' },
  game_elemental: { label: 'Capturar elementais', hint: `Soma todas as corridas, com qualquer elemental. ${RACE}`, target: 'Elementais' },
  game_legend: { label: 'Capturar o elemental mais raro', hint: `Conta só o último da lista, a Rocha do Vazio. ${RACE}`, target: 'Capturas' },
  game_prize: { label: 'Achar um prêmio na pista', hint: 'Conta cada moeda ou card achado na pista e entregue. Os prêmios precisam estar ligados em Jogos > Prêmios na pista.', target: 'Prêmios' },
  game_word: { label: 'Completar FORTCARDS', hint: `Conta as palavras completas de todas as corridas. ${RACE}`, target: 'Palavras' },
  game_invade: { label: 'Invadir corridas', hint: `Conta os rivais encontrados nas invasões, também os de treino. ${RIVAL} ${RACE}`, target: 'Invasões' },
  game_overtake: { label: 'Passar rivais', hint: `Conta os rivais ultrapassados nas invasões, também os de treino. ${RIVAL} ${RACE}`, target: 'Rivais' },
  game_win: { label: 'Vencer invasões', hint: `Vence quem continua de pé quando o rival cai. Valem também os de treino. ${RIVAL} ${RACE}`, target: 'Vitórias' },
  game_skin: { label: 'Comprar personagens', hint: 'Conta os personagens comprados com pontos. Os grátis e os liberados ao juntar pontos não contam.', target: 'Personagens' },
  game_secret: { label: 'Descobrir o segredo do jogo', hint: `Concluída quando a pessoa chega ao personagem secreto de Jogos > Personagens. Quem já o tem cumpre subindo de novo, ou na hora, se a missão contar o que foi feito antes. Não conte o caminho na descrição. ${RACE}`, once: true },
};
/** Os tipos por assunto, na ordem da tela. */
export const QUEST_GROUPS: { label: string; kinds: FortcardsQuestKind[] }[] = [
  { label: 'Coleção', kinds: ['pack', 'star', 'cards', 'receive', 'shop', 'evolve', 'crew', 'start', 'album'] },
  { label: 'Trocas', kinds: ['trade', 'offer', 'wanted', 'mark'] },
  { label: 'Comunidade e contas', kinds: ['join', 'like', 'liked', 'favorite', 'accounts'] },
  { label: 'Twitch', kinds: ['follow', 'twitch', 'live_coupon', 'live_star'] },
  { label: 'Jogos', kinds: ['game_run', 'game_day', 'game_score', 'game_distance', 'game_metres', 'game_stage', 'game_coin', 'game_elemental', 'game_legend', 'game_prize', 'game_word', 'game_invade', 'game_overtake', 'game_win', 'game_skin', 'game_secret'] },
];
export const questGroup = (kind: FortcardsQuestKind): string => QUEST_GROUPS.find(({ kinds }) => kinds.includes(kind))?.label ?? '';

/** O que a tela escreve sozinha, enquanto a pessoa não escreve outra coisa. */
const TEXTS: Record<FortcardsQuestKind, { title: string; one: string; many?: string }> = {
  start: { title: 'Bem-vindo', one: 'Comece a sua coleção.' }, album: { title: 'O seu álbum', one: 'Crie o seu álbum.' },
  cards: { title: 'Colecionador', one: 'Tenha 1 card no álbum.', many: 'Junte # cards diferentes.' }, pack: { title: 'Pacotinhos', one: 'Abra 1 pacotinho com cupom.', many: 'Abra # pacotinhos com cupom.' },
  star: { title: 'Pacotinhos do Passe', one: 'Abra 1 pacotinho com estrela.', many: 'Abra # pacotinhos com estrela.' }, receive: { title: 'Álbum crescendo', one: 'Receba 1 card.', many: 'Receba # cards.' },
  crew: { title: 'Skins do Clube', one: 'Resgate 1 skin do Clube.', many: 'Resgate # skins do Clube.' }, shop: { title: 'Dia de compras', one: 'Compre 1 card na loja.', many: 'Compre # cards na loja.' },
  evolve: { title: 'Evolução', one: 'Evolua 1 skin.', many: 'Evolua # skins.' }, trade: { title: 'Bom negócio', one: 'Conclua 1 troca.', many: 'Conclua # trocas.' },
  offer: { title: 'Na vitrine', one: 'Abra 1 troca.', many: 'Abra # trocas.' }, wanted: { title: 'Procura-se', one: 'Peça 1 card.', many: 'Peça # cards.' },
  mark: { title: 'Aberto a trocas', one: 'Marque 1 card para troca.', many: 'Marque # cards para troca.' }, favorite: { title: 'Os preferidos', one: 'Favorite 1 card no site.', many: 'Favorite # cards no site.' },
  like: { title: 'Curtidas', one: 'Curta 1 álbum no site.', many: 'Curta # álbuns no site.' }, liked: { title: 'Álbum famoso', one: 'Receba 1 curtida no seu álbum.', many: 'Receba # curtidas no seu álbum.' },
  accounts: { title: 'Contas conectadas', one: 'Conecte 1 conta no site.', many: 'Conecte # contas no site.' }, twitch: { title: 'Conecte a Twitch', one: 'Conecte a sua conta da Twitch no site.' },
  live_coupon: { title: 'Cupom na live', one: 'Resgate 1 cupom em uma live.', many: 'Resgate # cupons em lives.' }, live_star: { title: 'Estrela na live', one: 'Resgate 1 estrela em uma live.', many: 'Resgate # estrelas em lives.' },
  follow: { title: 'Siga na Twitch', one: 'Siga 1 canal na Twitch.', many: 'Siga # canais na Twitch.' }, join: { title: 'Entre no canal', one: 'Entre no nosso canal e continue por lá.' },
  game_run: { title: 'Corredor', one: 'Complete 1 corrida no jogo.', many: 'Complete # corridas no jogo.' }, game_day: { title: 'Presença na pista', one: 'Jogue em 1 dia.', many: 'Jogue em # dias diferentes.' },
  game_score: { title: 'Placar alto', one: 'Faça 1 ponto numa corrida.', many: 'Faça # pontos no placar de uma corrida.' }, game_distance: { title: 'Maratona', one: 'Corra 1 metro sem cair.', many: 'Corra # metros sem cair.' },
  game_metres: { title: 'Muito chão', one: 'Corra 1 metro no jogo.', many: 'Some # metros nas corridas.' }, game_stage: { title: 'Mais uma fase', one: 'Chegue à fase 1.', many: 'Chegue à fase # numa corrida só.' },
  game_coin: { title: 'Bolso cheio', one: 'Pegue 1 moeda da pista.', many: 'Pegue # moedas da pista.' }, game_elemental: { title: 'Caçador de elementais', one: 'Capture 1 elemental no jogo.', many: 'Capture # elementais no jogo.' },
  game_legend: { title: 'Achado lendário', one: 'Capture o elemental mais raro do jogo.', many: 'Capture # vezes o elemental mais raro do jogo.' }, game_prize: { title: 'Tesouro na pista', one: 'Ache 1 prêmio na pista do jogo.', many: 'Ache # prêmios na pista do jogo.' },
  game_word: { title: 'Palavra completa', one: 'Complete FORTCARDS 1 vez no jogo.', many: 'Complete FORTCARDS # vezes no jogo.' }, game_invade: { title: 'Visita surpresa', one: 'Invada 1 corrida no jogo.', many: 'Invada # corridas no jogo.' },
  game_overtake: { title: 'Poeira para trás', one: 'Passe 1 rival nas invasões.', many: 'Passe # rivais nas invasões.' }, game_win: { title: 'Último de pé', one: 'Vença 1 invasão no jogo.', many: 'Vença # invasões no jogo.' },
  game_skin: { title: 'Visual novo', one: 'Compre 1 personagem do jogo.', many: 'Compre # personagens do jogo.' },
  game_secret: { title: 'O segredo do infinito', one: 'Descubra o segredo da Corrida Infinita.' },
};
export function questText(kind: FortcardsQuestKind, target: number, channel?: string): { title: string; description: string } {
  const { title, one, many } = TEXTS[kind];
  if (channel) return { title, description: kind === 'join' ? `Entre em ${channel} e continue por lá.` : `Siga ${channel} na Twitch.` };
  return { title, description: many && target !== 1 ? many.replace('#', () => (target || 1).toLocaleString('pt-BR')) : one };
}

export const REPEAT_OPTIONS: { value: FortcardsQuestRepeat; label: string; one: string; many: string }[] = [
  { value: 'hour', label: 'Horas', one: 'toda hora', many: 'horas' }, { value: 'day', label: 'Dias', one: 'todo dia', many: 'dias' },
  { value: 'week', label: 'Semanas', one: 'toda semana', many: 'semanas' }, { value: 'month', label: 'Meses', one: 'todo mês', many: 'meses' },
];
export function repeatLabel(unit?: FortcardsQuestRepeat | null, every = 1): string {
  const option = REPEAT_OPTIONS.find((item) => item.value === unit);
  return !option ? '' : every === 1 ? option.one : `a cada ${every} ${option.many}`;
}

/** Em que ponto da agenda a missão está. Sem datas e ligada, ela só está no ar. */
export function questState({ isActive, startsAt, endsAt, rewardAmount, firstCount, firstGiven }: Pick<FortcardsQuest, 'isActive' | 'startsAt' | 'endsAt'> & Partial<Pick<FortcardsQuest, 'rewardAmount' | 'firstCount' | 'firstGiven'>>, now = Date.now()): { label: string; badge: string } {
  if (!isActive) return { label: 'Desligada', badge: 'bg-gray-700/40 text-gray-400' };
  if (endsAt && new Date(endsAt).getTime() <= now) return { label: 'Encerrada', badge: 'bg-gray-700/40 text-gray-400' };
  // Só premiava os primeiros, e os prêmios acabaram.
  if (rewardAmount === 0 && (firstGiven ?? 0) >= (firstCount ?? 0)) return { label: 'Encerrada', badge: 'bg-gray-700/40 text-gray-400' };
  if (startsAt && new Date(startsAt).getTime() > now) return { label: 'Agendada', badge: 'bg-amber-500/10 text-amber-400' };
  return { label: 'No ar', badge: 'bg-green-500/10 text-green-400' };
}

/** O que impede salvar as recompensas. */
export function rewardProblem({ rewardAmount, firstCount, firstAmount, repeatUnit }: Partial<Pick<FortcardsQuest, 'rewardAmount' | 'firstCount' | 'firstAmount' | 'repeatUnit'>>): string | null {
  if (firstCount == null || firstCount < 0 || firstCount > 10_000 || !Number.isInteger(firstCount)) return 'Diga para quantas pessoas é o prêmio dos primeiros, de 1 a 10.000.';
  if (firstCount && !((firstAmount ?? 0) >= 1)) return 'Diga quanto os primeiros ganham.';
  if (!firstCount && !((rewardAmount ?? 0) >= 1)) return 'Diga quanto a pessoa ganha.';
  if (!((rewardAmount ?? -1) >= 0)) return 'Diga quanto as demais pessoas ganham.';
  return !rewardAmount && repeatUnit ? 'Quando só os primeiros ganham, a missão vale uma vez só.' : null;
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
