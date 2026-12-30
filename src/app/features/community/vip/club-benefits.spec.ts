import { describe, expect, it } from 'vitest';
import { ClubBenefitText, ClubPlan } from '../../../core/api/generated';
import { BENEFITS, benefitState, draftOf, isPlanChanged } from './club-benefits';

const benefits = Object.fromEntries(BENEFITS.map(({ key }) => [key, true])) as unknown as ClubPlan['benefits'];
const plan = { id: 1, name: 'Ouro', benefits, groupQuota: 8, channelQuota: 0, cardQuota: 0, streamCouponQuota: 1, streamStarQuota: 0 } as ClubPlan;
const line = (id: string, shownIn: number[]) => ({ id, name: id, singular: null, icon: '', original: { name: id, singular: null, icon: '' }, shownIn }) as ClubBenefitText;
const texts = [line('votarBan', [1]), line('divulgacao', []), line('divulgacao.grupos', [1]), line('receberCards', []), line('receberCards.mes', [])];

describe('club benefits', () => {
  it('says whether an enabled benefit really shows on the sites', () => {
    const state = (key: 'votarBan' | 'divulgacao' | 'receberCards', draft = draftOf(plan)) => benefitState(plan, draft, key, texts);
    expect([state('votarBan'), state('divulgacao')]).toEqual(['shown', 'shown']);
    expect(state('receberCards')).toBe('empty');
    expect(state('receberCards', { ...draftOf(plan), cardQuota: 2 })).toBe('pending');
    expect(state('votarBan', { ...draftOf(plan), benefits: { ...benefits, votarBan: false } })).toBe('pending');
  });
  it('only saves the plans with a different benefit or amount', () => {
    expect(isPlanChanged(plan, draftOf(plan))).toBe(false);
    expect(isPlanChanged(plan, { ...draftOf(plan), streamCouponQuota: 2 })).toBe(true);
    expect(isPlanChanged(plan, { ...draftOf(plan), benefits: { ...benefits, seloPerfil: false } })).toBe(true);
  });
});
