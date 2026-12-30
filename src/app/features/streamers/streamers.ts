import { StreamRedemption, StreamReward, Streamer, StreamerSettings } from '../../core/api/generated';

export const COIN_NAMES: Record<StreamReward['coin'], string> = { coupon: 'Cupom', star: 'Estrela' };

const REASONS: Record<string, string> = {
  unlinked: 'Não ligou a Twitch à conta', quota: 'Cota do streamer no fim', cost: 'Preço abaixo do mínimo', disabled: 'Resgates desligados', own: 'Era o próprio streamer',
  empty: 'Nenhum card liberado', gone: 'Já resolvido na Twitch', account: 'Conta suspensa', offline: 'A live não estava no ar',
};

/** O que aconteceu com o resgate e com os pontos de quem resgatou. */
export function redemptionText({ status, reason, isSettled, cardName, extraCards }: Pick<StreamRedemption, 'status' | 'reason' | 'isSettled' | 'cardName' | 'extraCards'>): { label: string; detail: string; tone: string } {
  if (status === 'received') return { label: 'Na fila', detail: '', tone: 'bg-gray-700/40 text-gray-400' };
  if (status === 'delivered') {
    return { label: 'Entregue', detail: `${[cardName ?? 'Card', ...extraCards].join(', ')}${isSettled ? '' : ' · a Twitch ainda não foi avisada'}`, tone: 'bg-green-500/10 text-green-400' };
  }
  const points = isSettled === null ? 'os pontos podem não ter voltado' : isSettled ? (reason === 'gone' ? '' : 'pontos devolvidos') : 'devolvendo os pontos';
  return { label: 'Recusado', detail: [REASONS[reason ?? ''] ?? 'Não entregue', points].filter(Boolean).join(' · '), tone: 'bg-orange-500/10 text-orange-400' };
}

export function channelText({ status, isBlocked }: Pick<Streamer, 'status' | 'isBlocked'>): { label: string; tone: string } {
  if (isBlocked) return { label: 'Bloqueado', tone: 'bg-red-500/10 text-red-400' };
  if (status === 'connected') return { label: 'Conectado', tone: 'bg-green-500/10 text-green-400' };
  return { label: status === 'revoked' ? 'Precisa conectar de novo' : 'Desconectado', tone: 'bg-orange-500/10 text-orange-400' };
}

export function rewardText({ isEnabled, isLive, isPaused, error }: StreamReward, hasQuota: boolean): string {
  if (error) return error;
  if (!isEnabled) return 'desligado';
  return isPaused ? (hasQuota ? 'pausado até a live começar' : 'pausado: cota no fim') : isLive ? 'no ar' : 'fora do ar';
}

/** O que o streamer escolheu para cada live. */
export function limitsText({ maxPerViewer, maxPerStream }: StreamReward): string {
  return `${maxPerStream ? `até ${maxPerStream.toLocaleString('pt-BR')} por live` : 'sem limite por live'}, ${maxPerViewer ? `${maxPerViewer.toLocaleString('pt-BR')} por pessoa` : 'sem limite por pessoa'}`;
}

/** Nulo quando dá para salvar. */
export function settingsProblem({ coupon, star }: StreamerSettings): string | null {
  if (![coupon.minCost, star.minCost].every((cost) => Number.isInteger(cost) && cost >= 1 && cost <= 10_000_000)) return 'O custo mínimo vai de 1 a 10.000.000 pontos.';
  return null;
}
