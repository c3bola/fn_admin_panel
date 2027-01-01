import { changedCards, packRangeError, parseTimes, periodOptions, QUEST_GROUPS, QUEST_KINDS, questState, questText, repeatLabel, rewardProblem, scheduleError, toggled } from './labels';

describe('FortCards', () => {
  it('confere a quantidade de cards do pacotinho', () => {
    expect([{ min: 1, max: 3 }, { min: 3, max: 3 }].map(packRangeError)).toEqual([null, null]);
    expect(packRangeError({ min: 3, max: 1 })).toMatch(/mínimo/);
    for (const range of [{ min: 0, max: 1 }, { min: 1, max: 11 }, { min: 1.5, max: 2 }]) expect(packRangeError(range)).toMatch(/1 a 10/);
  });

  it('diz de quanto em quanto tempo a missão volta e em que ponto da agenda está', () => {
    expect([repeatLabel(null), repeatLabel('day', 1), repeatLabel('week', 2)]).toEqual(['', 'todo dia', 'a cada 2 semanas']);
    const now = new Date('2026-05-10T12:00:00Z').getTime();
    const state = (startsAt: string | null, endsAt: string | null, isActive = true) => questState({ isActive, startsAt, endsAt }, now).label;
    expect([state(null, null), state('2026-05-11T00:00:00Z', null), state('2026-05-01T00:00:00Z', '2026-05-10T12:00:00Z'), state(null, null, false)]).toEqual(['No ar', 'Agendada', 'Encerrada', 'Desligada']);
  });

  it('encerra a missão sem prêmios e confere as recompensas', () => {
    const only = { isActive: true, startsAt: null, endsAt: null, rewardAmount: 0, firstCount: 1 };
    expect([questState({ ...only, firstGiven: 0 }).label, questState({ ...only, firstGiven: 1 }).label, questState({ ...only, rewardAmount: 5, firstGiven: 1 }).label]).toEqual(['No ar', 'Encerrada', 'No ar']);
    const check = (rewardAmount: number, firstCount: number, firstAmount = 1, repeatUnit: 'day' | null = null) => rewardProblem({ rewardAmount, firstCount, firstAmount, repeatUnit });
    expect([check(5, 0), check(5, 1), check(0, 1)]).toEqual([null, null, null]);
    expect([check(0, 0), check(5, 1, 0), check(0, 1, 1, 'day')].every(Boolean)).toBe(true);
  });

  it('lê os horários dos cupons e recusa o que não é horário', () => {
    expect(parseTimes('21:15, 9:15;03:15 09:15')).toEqual(['03:15', '09:15', '21:15']);
    expect(parseTimes('  ')).toEqual([]);
    expect(parseTimes('24:00')).toBeNull();
    expect(parseTimes('9h')).toBeNull();
  });

  it('marca e desmarca um card sem mudar a seleção anterior', () => {
    const before = new Set([1]);
    expect([...toggled(before, 2)]).toEqual([1, 2]);
    expect([...toggled(before, 1)]).toEqual([]);
    expect([...before]).toEqual([1]);
  });

  it('junta capítulo e temporada em uma lista só', () => {
    const [last, unknown] = periodOptions([
      { chapter: 5, season: 'OG', cards: 2, availableCards: 0 }, { chapter: 5, season: '1', cards: 3, availableCards: 1, pendingCards: 1 }, { chapter: 0, season: null, cards: 4, availableCards: 0 }]);
    expect(last.options.map(({ value, label, cards }) => [value, label, cards])).toEqual([
      ['5', 'Capítulo 5 inteiro', 5], ['5/OG', 'Cap. 5 · OG', 2], ['5/1', 'Cap. 5 · Temporada 1', 3]]);
    expect(unknown.options).toEqual([{ value: '0', label: 'Lançamento desconhecido', chapter: 0, cards: 4, available: 0, pending: 0 }]);
    expect([last.options[0].available, last.options[0].pending]).toEqual([1, 1]);
  });

  it('só aceita agendar para o futuro e com a saída depois da entrada', () => {
    const now = new Date('2026-12-20T12:00').getTime();
    expect(scheduleError('2026-12-24T00:00', '2026-12-26T00:00', now)).toBeNull();
    expect(scheduleError('', '2026-12-26T00:00', now)).toBeNull();
    expect(scheduleError('', '', now)).toBe('Escolha pelo menos uma data.');
    expect(scheduleError('2026-12-20T11:59', '', now)).toBe('As datas precisam estar no futuro.');
    expect(scheduleError('2026-12-24T00:00', '2026-12-24T00:00', now)).toBe('A saída precisa ser depois da entrada.');
  });

  it('diz quantos cards mudaram', () => {
    expect([0, 1, 1200].map(changedCards)).toEqual(['Nenhum card precisou mudar.', '1 card alterado.', '1.200 cards alterados.']);
  });
});

describe('missões por assunto', () => {
  it('todo tipo está em um assunto só e tem texto sugerido que cabe', () => {
    const listed = QUEST_GROUPS.flatMap(({ kinds }) => kinds);
    expect([...listed].sort()).toEqual(Object.keys(QUEST_KINDS).sort());
    for (const kind of listed) expect(questText(kind, 10_000_000).description.length).toBeLessThanOrEqual(190);
    expect([questText('game_run', 1).description, questText('game_run', 3).description]).toEqual(['Complete 1 corrida no jogo.', 'Complete 3 corridas no jogo.']);
    expect(questText('join', 1, 'Canal X').description).toContain('Canal X');
  });
});
