import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SessionService } from '../../../core/auth/session.service';
import { GlobalFooterComponent } from './global-footer';

describe('GlobalFooterComponent', () => {
  it('mostra a versão do painel e a da API que está no ar', () => {
    const system = signal<{ version: string; commit?: string | null } | null>(null);
    TestBed.configureTestingModule({ imports: [GlobalFooterComponent], providers: [{ provide: SessionService, useValue: { system } }] });
    const fixture = TestBed.createComponent(GlobalFooterComponent);
    const text = () => { fixture.detectChanges(); return (fixture.nativeElement as HTMLElement).textContent; };

    expect(text()).toContain('Painel local · API sem resposta');
    system.set({ version: '1.58.0', commit: 'abc1234' });
    expect(text()).toContain('API v1.58.0 (abc1234)');
    system.set({ version: '1.58.0', commit: null });
    expect(text()).toContain('API v1.58.0');
  });
});
