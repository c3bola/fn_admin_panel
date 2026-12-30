import { describe, expect, it } from 'vitest';
import { channelText, limitsText, redemptionText, rewardText, settingsProblem } from './streamers';

describe('streamers', () => {
  it('says what happened to the points of a refused redemption', () => {
    const refused = { status: 'refused', cardName: null, extraCards: [] as string[] } as const;
    expect(redemptionText({ ...refused, reason: 'quota', isSettled: true }).detail).toBe('Cota do streamer no fim · pontos devolvidos');
    expect(redemptionText({ ...refused, reason: 'quota', isSettled: null }).detail).toContain('podem não ter voltado');
    expect(redemptionText({ status: 'delivered', reason: null, isSettled: true, cardName: 'Midas', extraCards: ['Brutus'] }).detail).toBe('Midas, Brutus');
  });
  it('shows the block before the connection, and the error before the state', () => {
    expect(channelText({ status: 'connected', isBlocked: true }).label).toBe('Bloqueado');
    const reward = { coin: 'coupon', isEnabled: true, cost: 500, title: 'X', maxPerViewer: 1, maxPerStream: 0, isLive: true, isPaused: true, error: null } as const;
    expect(rewardText(reward, false)).toContain('cota no fim');
    expect(rewardText(reward, true)).toContain('live começar');
    expect(limitsText(reward)).toBe('sem limite por live, 1 por pessoa');
    expect(rewardText({ ...reward, error: 'Nome repetido' }, true)).toBe('Nome repetido');
  });
  it('refuses a cost Twitch would not accept', () => {
    const settings = { isEnabled: true, coupon: { minCost: 500 }, star: { minCost: 1500 } };
    expect(settingsProblem(settings)).toBeNull();
    expect(settingsProblem({ ...settings, star: { minCost: 0 } })).not.toBeNull();
  });
});
