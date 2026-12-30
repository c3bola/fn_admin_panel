import { StreamRedemption, StreamReward, Streamer, StreamerSettings } from '../../core/api/generated';

export const COIN_NAMES: Record<StreamReward['coin'], string> = { coupon: 'Cupom', star: 'Estrela' };

const REASONS: Record<string, string> = {
  unlinked: 'Não ligou a Twitch à conta', quota: 'Cota do streamer no fim', cost: 'Preço abaixo do mínimo', disabled: 'Resgates desligados', own: 'Era o próprio streamer',
  empty: 'Nenhum card liberado', gone: 'Já resolvido na Twitch', account: 'Conta suspensa',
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

export function rewardText({ isEnabled, isLive, isPaused, error }: StreamReward): string {
  if (error) return error;
  if (!isEnabled) return 'desligado';
  return isPaused ? 'pausado: cota no fim' : isLive ? 'no ar' : 'fora do ar';
}

/** Nulo quando dá para salvar. */
export function settingsProblem({ coupon, star, maxPerViewer }: StreamerSettings): string | null {
  if (![coupon.minCost, star.minCost].every((cost) => Number.isInteger(cost) && cost >= 1 && cost <= 10_000_000)) return 'O custo mínimo vai de 1 a 10.000.000 pontos.';
  if (!Number.isInteger(maxPerViewer) || maxPerViewer < 0 || maxPerViewer > 1000) return 'Os resgates por pessoa vão de 0 a 1.000.';
  return null;
}
