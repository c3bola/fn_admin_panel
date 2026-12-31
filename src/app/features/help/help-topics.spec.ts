import { describe, expect, it } from 'vitest';
import { routes } from '../../app.routes';
import { COLLECTION_PAGES } from '../bots/fortcards/collection-pages';
import { GAME_PAGES } from '../games/game-pages';
import { findQuestions, HELP_TOPICS } from './help-topics';

const questions = HELP_TOPICS.flatMap((topic) => topic.questions);

describe('perguntas frequentes', () => {
  it('encontra sem acento e exige todas as palavras', () => {
    expect(findQuestions(HELP_TOPICS, 'capitulo disponivel').flatMap((topic) => topic.questions).map((item) => item.id)).toContain('um-capitulo');
    expect(findQuestions(HELP_TOPICS, 'logo xyz')).toEqual([]);
    expect(findQuestions(HELP_TOPICS, '  ')).toBe(HELP_TOPICS);
  });

  it('não repete identificadores e toda pergunta tem resposta', () => {
    expect(new Set(questions.map((item) => item.id)).size).toBe(questions.length);
    for (const item of questions) expect((item.steps?.length ?? 0) + (item.notes?.length ?? 0), item.id).toBeGreaterThan(0);
  });

  it('só aponta para telas que existem', () => {
    const paths = routes.flatMap((route) => (route.children ?? []).map((child) => `/${[route.path, child.path].filter(Boolean).join('/')}`.replace(':botId', 'fortcards')))
      .flatMap((path) => path.endsWith('/:aba') ? COLLECTION_PAGES.map(({ id }) => path.replace(':aba', id)) : path === '/jogos/:page' ? GAME_PAGES.map(({ id }) => path.replace(':page', id)) : path);
    for (const link of questions.flatMap((item) => item.links ?? [])) expect(paths, link.route).toContain(link.route);
  });
});
