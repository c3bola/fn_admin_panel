import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { LucideKeyRound as KeyRound, LucideDynamicIcon } from '@lucide/angular';
import { Member, MembersService, PanelAccess } from '../../../../core/api/generated';
import { request } from '../../../../shared/utils/feedback';

/** O que um administrador pode abrir no painel, liberado item a item pelo SuperAdmin. */
@Component({
  selector: 'app-member-access',
  imports: [LucideDynamicIcon],
  template: `
    <section class="panel p-6 space-y-5">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 class="panel-title flex items-center gap-2"><svg [lucideIcon]="KeyRound" class="h-4 w-4"></svg> Acesso ao painel</h3>
          <p class="text-xs text-gray-500 mt-1">{{ member().name }} só vê e altera o que estiver marcado aqui. O papel sozinho não libera nenhuma tela.</p>
        </div>
        <button type="button" class="btn-primary" [disabled]="!access() || saving()" (click)="save()">{{ saving() ? 'Salvando...' : 'Salvar acesso' }}</button>
      </div>
      @if (access(); as current) {
        @for (section of sections(); track section.name) {
          <fieldset>
            <legend class="field-label">{{ section.name }}</legend>
            <div class="grid sm:grid-cols-2 xl:grid-cols-3 gap-2">
              @for (item of section.items; track item.code) {
                <label class="flex items-start gap-3 bg-[#06040e] border border-gray-800 rounded-lg p-3 text-sm cursor-pointer hover:border-gray-700">
                  <input type="checkbox" class="mt-0.5 accent-purple-600" [checked]="permissions().has(item.code)" (change)="toggle(permissions, item.code)">
                  <span class="min-w-0"><span class="block font-bold text-gray-200">{{ item.label }}</span><span class="block text-[11px] text-gray-500">{{ item.description }}</span></span>
                </label>
              }
            </div>
          </fieldset>
        }
        <fieldset>
          <legend class="field-label">Bots</legend>
          <div class="grid sm:grid-cols-2 xl:grid-cols-3 gap-2">
            @for (bot of current.bots; track bot.id) {
              <label class="flex items-center gap-3 bg-[#06040e] border border-gray-800 rounded-lg p-3 text-sm cursor-pointer hover:border-gray-700">
                <input type="checkbox" class="accent-purple-600" [checked]="bots().has(bot.id)" (change)="toggle(bots, bot.id)"><span class="font-bold text-gray-200">{{ bot.name }}</span>
              </label>
            }
          </div>
        </fieldset>
      } @else { <p class="text-sm text-gray-500">Carregando...</p> }
    </section>`,
})
export class MemberAccessComponent {
  private readonly api = inject(MembersService);
  readonly member = input.required<Member>();
  readonly access = signal<PanelAccess | null>(null);
  readonly permissions = signal<ReadonlySet<string>>(new Set());
  readonly bots = signal<ReadonlySet<string>>(new Set());
  readonly saving = signal(false);
  readonly sections = computed(() => [...new Set(this.access()?.sections.map((item) => item.section))]
    .map((name) => ({ name, items: this.access()!.sections.filter((item) => item.section === name) })));
  readonly KeyRound = KeyRound;

  constructor() {
    effect(() => {
      const { id } = this.member();
      this.access.set(null);
      void request(this.api.getMemberAccess(id)).then((access) => { if (access && id === this.member().id) this.show(access); });
    });
  }

  private show(access: PanelAccess) {
    this.permissions.set(new Set(access.sections.filter((item) => item.isGranted).map((item) => item.code)));
    this.bots.set(new Set(access.bots.filter((item) => item.isGranted).map((item) => item.id)));
    this.access.set(access);
  }

  toggle(target: typeof this.permissions, id: string) {
    target.update((current) => new Set(current.has(id) ? [...current].filter((item) => item !== id) : [...current, id]));
  }

  async save() {
    this.saving.set(true);
    const access = await request(this.api.saveMemberAccess(this.member().id, { permissions: [...this.permissions()], bots: [...this.bots()] }), 'Acesso atualizado.');
    this.saving.set(false);
    if (access) this.show(access);
  }
}
