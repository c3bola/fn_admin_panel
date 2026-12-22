import { DecimalPipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideActivity as Activity, LucideDynamicIcon, LucideMonitor as Monitor, LucidePuzzle as Puzzle, LucideSettings as Settings, LucideUsers as Users, LucideZap as Zap } from '@lucide/angular';
import { BotDashboard, BotsService } from '../../core/api/generated';
import { SessionService } from '../../core/auth/session.service';
import { DailyChartComponent } from '../../shared/ui/daily-chart';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { StatCardComponent } from '../../shared/ui/stat-card';
import { request } from '../../shared/utils/feedback';
import { AvatarPipe } from '../../shared/utils/format';
import { themeClasses } from '../../shared/utils/icons';

@Component({
  selector: 'app-bot-dashboard',
  imports: [DecimalPipe, RouterLink, LucideDynamicIcon, StatCardComponent, DailyChartComponent, PageHeaderComponent, AvatarPipe],
  templateUrl: './bot-dashboard.html',
})
export class BotDashboardComponent {
  private readonly bots = inject(BotsService);
  private readonly session = inject(SessionService);
  readonly botId = input.required<string>();
  readonly data = signal<BotDashboard | null>(null);
  readonly bot = computed(() => this.session.botsAccess().find((bot) => bot.id === this.botId()));
  readonly theme = computed(() => themeClasses(this.bot()?.theme_color));
  readonly topTotal = computed(() => Math.max(1, ...(this.data()?.topCommands ?? []).map((command) => command.total)));

  readonly Zap = Zap;
  readonly Activity = Activity;
  readonly Users = Users;
  readonly Monitor = Monitor;
  readonly Puzzle = Puzzle;
  readonly Settings = Settings;

  constructor() {
    effect(() => {
      const botId = this.botId();
      this.data.set(null);
      void request(this.bots.getBotDashboard(botId)).then((data) => data && botId === this.botId() && this.data.set(data));
    });
  }
}
