import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FortcardsService, FortcardsStory, FortcardsStoryDetail } from '../../../../core/api/generated';
import { request } from '../../../../shared/utils/feedback';
import { StoryClubComponent } from '../../../fortcards/story-club';

/** O que o Clubinho vê a mais em cada álbum ilustrado. Vale para o Clubinho inteiro, qualquer que seja o plano. */
@Component({
  selector: 'app-plan-albums',
  imports: [FormsModule, StoryClubComponent],
  host: { class: 'block' },
  template: `
    <div class="space-y-4">
      <div class="max-w-sm"><label class="field-label" for="pa-story">Álbum</label><select id="pa-story" class="field" [ngModel]="story()?.id" (ngModelChange)="open(+$event)">@for (item of stories(); track item.id) { <option [ngValue]="item.id">{{ item.title }}{{ item.isPublished ? '' : ' (oculto)' }}</option> }</select></div>
      <p class="text-xs text-gray-500">O acesso aos álbuns vale para todos os planos.</p>
      @if (story(); as item) { <app-story-club [story]="item" (saved)="story.set($event)"></app-story-club> }
      @else { <p class="p-8 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : 'Nenhum álbum.' }}</p> }
    </div>`,
})
export class PlanAlbumsComponent {
  private readonly api = inject(FortcardsService);
  readonly stories = signal<FortcardsStory[]>([]);
  readonly story = signal<FortcardsStoryDetail | null>(null);
  readonly loading = signal(true);

  constructor() {
    void request(this.api.listFortcardsStories()).then(async (stories) => {
      this.stories.set(stories ?? []);
      if (stories?.length) await this.open(stories[0].id);
      this.loading.set(false);
    });
  }

  async open(id: number) {
    const story = await request(this.api.getFortcardsStory(id));
    if (story) this.story.set(story);
  }
}
