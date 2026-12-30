import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { routes } from '../../../app.routes';
import { COLLECTION_PAGES, collectionPage } from './collection-pages';

describe('páginas da coleção de cards', () => {
  it('não repete endereços e abre os cards quando o endereço não existe', () => {
    expect(new Set(COLLECTION_PAGES.map(({ id }) => id)).size).toBe(COLLECTION_PAGES.length);
    expect([collectionPage('quests').label, collectionPage('xyz').id, collectionPage(undefined).id]).toEqual(['Missões', 'cards', 'cards']);
  });

  it('os links antigos, com a aba no endereço, levam à página de agora', () => {
    const { redirectTo } = routes.flatMap((route) => route.children ?? []).find(({ path }) => path === 'colecao')!;
    const open = (queryParams: Record<string, string>) => TestBed.runInInjectionContext(() =>
      TestBed.inject(Router).serializeUrl((redirectTo as (route: unknown) => never)({ params: { botId: 'fortcards' }, queryParams } as unknown as ActivatedRouteSnapshot)));
    expect([open({ aba: 'trade-limits' }), open({}), open({ aba: 'x' })]).toEqual(['trade-limits', 'cards', 'cards'].map((id) => `/bots/fortcards/colecao/${id}`));
  });
});
