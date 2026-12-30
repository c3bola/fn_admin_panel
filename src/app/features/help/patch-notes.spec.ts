import { describe, expect, it } from 'vitest';
import { version } from '../../../../package.json';
import { routes } from '../../app.routes';
import { PATCH_NOTES } from './patch-notes';

describe('patch notes', () => {
  it('a versão atual do painel tem nota', () => {
    expect(PATCH_NOTES.map((note) => note.versions.Painel)).toContain(version);
  });

  it('não repete identificadores, vai da mais nova para a mais antiga e toda nota diz algo', () => {
    expect(new Set(PATCH_NOTES.map((note) => note.id)).size).toBe(PATCH_NOTES.length);
    const dates = PATCH_NOTES.map((note) => note.date);
    expect(dates).toEqual([...dates].sort().reverse());
    for (const note of PATCH_NOTES) expect([note.news, note.rules, note.fixes].flatMap((items) => items ?? []).length, note.id).toBeGreaterThan(0);
  });

  it('só aponta para telas que existem', () => {
    const paths = routes.flatMap((route) => (route.children ?? []).map((child) => `/${[route.path, child.path].filter(Boolean).join('/')}`.replace(':botId', 'fortcards')));
    for (const { link } of PATCH_NOTES.flatMap((note) => [note.news, note.rules, note.fixes].flatMap((items) => items ?? []))) if (link) expect(paths, link.route).toContain(link.route);
  });
});
