import { afterNextRender, Component, computed, DOCUMENT, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { findQuestions, HELP_TOPICS } from './help-topics';

/** Perguntas frequentes dos SuperAdmins. O endereço aceita `#pergunta`, para mandar uma resposta direto a alguém. */
@Component({
  selector: 'app-help-page',
  imports: [PageHeaderComponent, RouterLink],
  template: `
    <div class="p-6 max-w-4xl mx-auto space-y-6">
      <app-page-header section="Ajuda" page="Perguntas frequentes"></app-page-header>
      <div><h2 class="text-xl font-bold">Como fazer no painel</h2><p class="text-sm text-gray-400">Só SuperAdmins veem esta página.</p></div>
      <div><label class="field-label" for="help-search">Buscar</label><input id="help-search" type="search" class="field" placeholder="Ex.: logo, clubinho, entregar card" [value]="search()" (input)="search.set($any($event.target).value)"></div>
      @for (topic of topics(); track topic.title) {
        <section class="space-y-2">
          <h3 class="panel-title">{{ topic.title }}</h3>
          <div class="panel divide-y divide-gray-800/60">
            @for (item of topic.questions; track item.id) {
              <details [id]="item.id" [open]="item.id === target">
                <summary class="p-4 cursor-pointer font-semibold text-sm hover:bg-white/5">{{ item.question }}</summary>
                <div class="px-4 pb-4 space-y-3 text-sm text-gray-300">
                  @if (item.steps?.length) { <ol class="list-decimal pl-5 space-y-1">@for (step of item.steps; track step) { <li>{{ step }}</li> }</ol> }
                  @if (item.notes?.length) { <ul class="list-disc pl-5 space-y-1" [class.text-gray-400]="item.steps?.length">@for (note of item.notes; track note) { <li>{{ note }}</li> }</ul> }
                  @if (item.links?.length) { <div class="flex flex-wrap gap-2">@for (link of item.links; track link.label) { <a class="btn-ghost" [routerLink]="link.route" [queryParams]="link.query">{{ link.label }}</a> }</div> }
                </div>
              </details>
            }
          </div>
        </section>
      } @empty { <p class="p-8 text-center text-sm text-gray-500">Nenhuma pergunta com essas palavras.</p> }
    </div>`,
})
export class HelpPageComponent {
  readonly search = signal('');
  readonly topics = computed(() => findQuestions(HELP_TOPICS, this.search()));
  readonly target = inject(ActivatedRoute).snapshot.fragment;

  constructor() {
    const document = inject(DOCUMENT);
    if (this.target) afterNextRender(() => document.getElementById(this.target!)?.scrollIntoView({ block: 'center' }));
  }
}
