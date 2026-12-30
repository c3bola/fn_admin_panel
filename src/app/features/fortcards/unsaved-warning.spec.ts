import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NEVER } from 'rxjs';
import { FortcardsService } from '../../core/api/generated';
import { EffectsPageComponent } from './effects-page';
import { NoticesPageComponent } from './notices-page';
import { RaritiesPageComponent } from './rarities-page';

/** Uma API que nunca responde: aqui só importa o aviso ao sair. */
const api = new Proxy({}, { get: () => () => NEVER });

describe('aviso ao sair da página', () => {
  const pages: [string, Type<{ hasUnsavedChanges(): boolean }>][] = [
    ['Efeitos', EffectsPageComponent], ['Notificações', NoticesPageComponent], ['Raridades', RaritiesPageComponent],
  ];
  it.each(pages)('%s só segura a página quando há mudanças', (_, page) => {
    TestBed.configureTestingModule({ providers: [{ provide: FortcardsService, useValue: api }] });
    TestBed.overrideComponent(page, { set: { template: '', imports: [] } });
    let changed = false;
    const fixture = TestBed.createComponent(page);
    fixture.componentInstance.hasUnsavedChanges = () => changed;
    const isHeld = (): boolean => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(isHeld()).toBe(false);
    changed = true;
    expect(isHeld()).toBe(true);
    fixture.destroy();
  });
});
