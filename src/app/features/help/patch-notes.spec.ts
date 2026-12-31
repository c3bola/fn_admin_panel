/// <reference types="node" />
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { version } from '../../../../package.json';
import { routes } from '../../app.routes';
import { COLLECTION_PAGES } from '../bots/fortcards/collection-pages';
import { GAME_PAGES } from '../games/game-pages';
import { cleanChanges } from './patch-note-form';

interface Item { link?: { route: string } }
interface NoteFile { title: string; summary: string; version: string; news?: Item[]; rules?: Item[]; fixes?: Item[] }
const read = (folder: string) => existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith('.json')).map((name) => ({ name, note: JSON.parse(readFileSync(`${folder}/${name}`, 'utf8')) as NoteFile })) : [];
/** As dos outros projetos também apontam para telas daqui; só existem na pasta de trabalho, com os repositórios lado a lado. */
const own = read('patch-notes');
const all = [...own, ...['API-FNBR', 'bot_gateway', 'fortcards-site', 'elementario', 'fnbr-awards'].flatMap((project) => read(`../${project}/patch-notes`))];

describe('patch notes', () => {
  it('a versão atual do painel tem nota', () => {
    expect(own.map(({ note }) => note.version)).toContain(version);
  });

  it('só aponta para telas que existem', () => {
    const paths = routes.flatMap((route) => (route.children ?? []).map((child) => `/${[route.path, child.path].filter(Boolean).join('/')}`.replace(':botId', 'fortcards')))
      .flatMap((path) => path.endsWith('/:aba') ? COLLECTION_PAGES.map(({ id }) => path.replace(':aba', id)) : path === '/jogos/:page' ? GAME_PAGES.map(({ id }) => path.replace(':page', id)) : path);
    for (const { name, note } of all) for (const { link } of [note.news, note.rules, note.fixes].flatMap((items) => items ?? [])) if (link) expect(paths, name).toContain(link.route);
  });

  it('a mesma entrega tem o mesmo título e resumo em todos os projetos', () => {
    for (const { name, note } of all) for (const other of all.filter((item) => item.name === name)) expect([other.note.title, other.note.summary], name).toEqual([note.title, note.summary]);
  });

  it('a correção descarta itens vazios e mantém o link', () => {
    const link = { label: 'Abrir', route: '/auditoria' };
    expect(cleanChanges([{ title: ' A ', before: ' ', now: ' b ', link }, { title: '', now: ' ' }])).toEqual([{ title: 'A', now: 'b', link }]);
  });
});
