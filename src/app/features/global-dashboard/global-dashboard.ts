import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AlertTriangle, Ban, Bot, Crown, Gift, LucideAngularModule, LucideIconData, Megaphone, Monitor, UserPlus, Users, VolumeX, Zap } from 'lucide-angular';
import { BotsService, Dashboard, RecentActivity } from '../../core/api/generated';
import { DailyChartComponent } from '../../shared/ui/daily-chart';
import { StatCardComponent } from '../../shared/ui/stat-card';
import { request } from '../../shared/utils/feedback';
import { RelativeTimePipe } from '../../shared/utils/format';
import { iconByName, themeClasses } from '../../shared/utils/icons';

const ACTIVITY: Record<RecentActivity['type'], { icon: LucideIconData; color: string }> = {
  ban: { icon: Ban, color: 'red' },
  mute: { icon: VolumeX, color: 'orange' },
  warn: { icon: AlertTriangle, color: 'yellow' },
  giveaway: { icon: Gift, color: 'pink' },
  announcement: { icon: Megaphone, color: 'blue' },
  member: { icon: UserPlus, color: 'green' },
};

@Component({
  selector: 'app-global-dashboard',
  imports: [DatePipe, DecimalPipe, RouterLink, LucideAngularModule, StatCardComponent, DailyChartComponent, RelativeTimePipe],
  templateUrl: './global-dashboard.html',
})
export class GlobalDashboardComponent {
  readonly data = signal<Dashboard | null>(null);
  readonly Users = Users;
  readonly Monitor = Monitor;
  readonly Bot = Bot;
  readonly Crown = Crown;
  readonly Zap = Zap;
  readonly iconByName = iconByName;
  readonly themeClasses = themeClasses;
  readonly activity = (type: RecentActivity['type']) => ACTIVITY[type] ?? ACTIVITY['member'];
  readonly statusLabel: Record<string, string> = { online: 'Online', offline: 'Offline', maintenance: 'Manutenção' };
  readonly shortcuts = [
    { label: 'Grupos', route: '/groups', icon: Users, color: 'purple' },
    { label: 'Anúncios', route: '/announcements', icon: Megaphone, color: 'blue' },
    { label: 'Sorteios', route: '/giveaways', icon: Gift, color: 'pink' },
    { label: 'Clubinho', route: '/vip', icon: Crown, color: 'yellow' },
  ];

  constructor() {
    const bots = inject(BotsService);
    void request(bots.getDashboard()).then((data) => data && this.data.set(data));
  }
}
