import { Component, computed, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LucideArrowLeft as ArrowLeft, LucideHome as Home, LucideImage as ImageIcon, LucideDynamicIcon, LucidePuzzle as Puzzle, LucideScrollText as ScrollText, LucideSettings as Settings, LucideShieldCheck as ShieldCheck, LucideShoppingCart as ShoppingCart } from '@lucide/angular';
import { SessionService } from '../../../core/auth/session.service';
import { COLLECTION_PAGES } from '../../../features/bots/fortcards/collection-pages';
import { LayoutService } from '../../../shared/services/layout.service';
import { iconByName, themeClasses } from '../../../shared/utils/icons';

const STATUS: Record<string, { label: string; dot: string; text: string }> = {
  online: { label: 'Online', dot: 'bg-green-500', text: 'text-green-500' },
  maintenance: { label: 'Em manutenção', dot: 'bg-yellow-500', text: 'text-yellow-500' },
  offline: { label: 'Offline', dot: 'bg-gray-500', text: 'text-gray-500' },
};

@Component({
  selector: 'app-bot-sidebar',
  imports: [RouterLink, RouterLinkActive, LucideDynamicIcon],
  templateUrl: './bot-sidebar.html',
})
export class BotSidebarComponent {
  readonly layoutService = inject(LayoutService);
  private readonly session = inject(SessionService);
  readonly botId = input.required<string>();

  readonly bot = computed(() => this.session.botsAccess().find((bot) => bot.id === this.botId()));
  readonly theme = computed(() => themeClasses(this.bot()?.theme_color));
  readonly icon = computed(() => iconByName(this.bot()?.icon, 'Bot'));
  readonly status = computed(() => STATUS[this.bot()?.status ?? ''] ?? STATUS['offline']);

  readonly ArrowLeft = ArrowLeft;
  readonly menu = computed(() => [
    { path: 'comandos', label: 'Recursos', icon: Puzzle },
    // Skins do FortMe (os modelos de imagem ficam em Ferramentas; Elementais, Categorias e Temporadas ficam no menu Elementário).
    ...(this.botId() === 'fortme' ? [{ path: 'conteudo', label: 'Skins e Mídias', icon: ImageIcon }] : []),
    ...(this.bot()?.category === 'Loja Rocket League' ? [{ path: 'loja', label: 'Loja Rocket League', icon: ShoppingCart }] : []),
    ...(this.bot()?.category === 'Loja Fortnite' ? [{ path: 'loja-fortnite', label: 'Loja Fortnite', icon: ShoppingCart }] : []),
    { path: 'permissoes', label: 'Permissões', icon: ShieldCheck },
    { path: 'logs', label: 'Logs', icon: ScrollText },
    { path: 'configuracoes', label: 'Configurações', icon: Settings },
  ]);
  readonly sections = computed(() => [
    { title: 'Gestão', items: this.menu() },
    ...(this.bot()?.category === 'Coleção de Cards' ? [{ title: 'Coleção de Cards', items: COLLECTION_PAGES.map(({ id, label, icon }) => ({ path: `colecao/${id}`, label, icon })) }] : []),
  ]);
  readonly Home = Home;
}
