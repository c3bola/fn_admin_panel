import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { GroupMode, GroupsService } from '../../../core/api/generated';
import { ImageInputComponent } from '../../../shared/ui/image-input';
import { ToggleComponent } from '../../../shared/ui/toggle';
import { request } from '../../../shared/utils/feedback';
import { GROUP_ICONS, iconByName } from '../../../shared/utils/icons';

export interface GroupForm {
  name: string; description: string | null; language: string | null; mode: string; visibility: 'public' | 'private' | 'restricted';
  themeColor: string | null; iconName: string | null; coverImageUrl: string | null | undefined; isVip: boolean; isOfficial: boolean;
}

export const emptyGroupForm = (): GroupForm => ({
  name: '', description: '', language: 'pt-BR', mode: 'Geral', visibility: 'public', themeColor: '#9333ea', iconName: 'Users', coverImageUrl: null, isVip: false, isOfficial: true,
});

/** Dados de um grupo ou canal, usados no cadastro e na edição. Altera o objeto recebido. */
@Component({
  selector: 'app-group-form',
  imports: [FormsModule, LucideAngularModule, ImageInputComponent, ToggleComponent],
  template: `
    @let form = group();
    <div class="grid md:grid-cols-2 gap-4">
      <div class="md:col-span-2"><label class="field-label" for="group-name">Nome</label><input id="group-name" maxlength="150" class="field" [(ngModel)]="form.name"></div>
      <div class="md:col-span-2"><label class="field-label" for="group-description">Descrição</label><textarea id="group-description" rows="3" maxlength="500" class="field resize-none" [(ngModel)]="form.description"></textarea></div>
      <div><label class="field-label" for="group-mode">Assunto</label><select id="group-mode" class="field" [(ngModel)]="form.mode">@for (mode of modes(); track mode.id) { <option [value]="mode.name">{{ mode.name }}</option> }</select></div>
      <div><label class="field-label" for="group-language">Idioma</label><select id="group-language" class="field" [(ngModel)]="form.language"><option value="pt-BR">Português (Brasil)</option><option value="en-US">Inglês</option><option value="es-ES">Espanhol</option></select></div>
      <div><label class="field-label" for="group-visibility">Visibilidade</label><select id="group-visibility" class="field" [(ngModel)]="form.visibility"><option value="public">Público</option><option value="private">Privado</option><option value="restricted">Restrito</option></select></div>
      <div class="flex flex-col gap-3 justify-end pb-1 text-sm text-gray-300">
        <div class="flex items-center justify-between gap-3">Grupo/canal oficial da comunidade <app-toggle label="Oficial da comunidade" [(checked)]="form.isOfficial"></app-toggle></div>
        <div class="flex items-center justify-between gap-3">Exclusivo para assinantes <app-toggle label="Exclusivo para assinantes" color="bg-yellow-500" [(checked)]="form.isVip"></app-toggle></div>
      </div>
      <div class="md:col-span-2"><span class="field-label">Capa</span><app-image-input [(url)]="form.coverImageUrl"></app-image-input></div>
      <div class="md:col-span-2"><span class="field-label">Ícone</span>
        <div class="flex flex-wrap gap-1.5">
          @for (name of icons; track name) {
            <button type="button" class="p-2 rounded-lg border transition-colors" [attr.aria-label]="name" [attr.aria-pressed]="form.iconName === name" [class]="form.iconName === name ? 'border-purple-500 bg-purple-600/20 text-purple-300' : 'border-gray-800 text-gray-500 hover:text-white'" (click)="form.iconName = name"><lucide-icon [img]="iconByName(name)" class="h-4 w-4"></lucide-icon></button>
          }
        </div></div>
      <div><label class="field-label" for="group-color">Cor</label><input id="group-color" type="color" class="h-9 w-20 bg-transparent cursor-pointer" [(ngModel)]="form.themeColor"></div>
    </div>`,
})
export class GroupFormComponent {
  readonly group = input.required<GroupForm>();
  readonly modes = signal<GroupMode[]>([]);
  readonly icons = GROUP_ICONS;
  readonly iconByName = iconByName;

  constructor() {
    void request(inject(GroupsService).groupsModesGet()).then((modes) => this.modes.set(modes ?? []));
  }
}
