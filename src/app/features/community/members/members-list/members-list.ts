import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideAlertTriangle as AlertTriangle, LucideBan as Ban, LucideCheckCircle as CheckCircle, LucideChevronRight as ChevronRight, LucideCrown as Crown, LucideDynamicIcon, LucideSearch as Search, LucideShield as Shield, LucideStar as Star, LucideUsers as Users, LucideVolumeX as VolumeX } from '@lucide/angular';
import { debounceTime, Subject } from 'rxjs';
import { GroupsService, GroupSummary, Member, MemberPage, MembersService, ModerationRequest } from '../../../../core/api/generated';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { StatCardComponent } from '../../../../shared/ui/stat-card';
import { request } from '../../../../shared/utils/feedback';
import { AvatarPipe, RelativeTimePipe } from '../../../../shared/utils/format';
import { ModerationDialogComponent } from '../moderation-dialog';

const PAGE_SIZE = 20;

@Component({
  selector: 'app-members-list',
  imports: [DatePipe, DecimalPipe, FormsModule, RouterLink, LucideDynamicIcon, PageHeaderComponent, StatCardComponent, AvatarPipe, RelativeTimePipe, ModerationDialogComponent],
  templateUrl: './members-list.html',
})
export class MembersListComponent {
  private readonly members = inject(MembersService);
  readonly result = signal<MemberPage | null>(null);
  readonly groups = signal<GroupSummary[]>([]);
  readonly loading = signal(true);
  readonly moderating = signal<{ member: Member; action: ModerationRequest['actionType'] } | null>(null);
  readonly typed = new Subject<void>();

  search = '';
  role: Member['role'] | '' = '';
  status: Member['status'] | '' = '';
  groupId = '';
  page = 1;

  readonly Users = Users;
  readonly CheckCircle = CheckCircle;
  readonly Star = Star;
  readonly Ban = Ban;
  readonly Search = Search;
  readonly Shield = Shield;
  readonly Crown = Crown;
  readonly AlertTriangle = AlertTriangle;
  readonly VolumeX = VolumeX;
  readonly ChevronRight = ChevronRight;
  private lastLoad = 0;

  constructor() {
    this.typed.pipe(debounceTime(350), takeUntilDestroyed(inject(DestroyRef))).subscribe(() => this.load(1));
    void request(inject(GroupsService).groupsGet()).then((groups) => this.groups.set(groups ?? []));
    void this.load(1);
  }

  get pages() { return Math.max(1, Math.ceil((this.result()?.pagination.total ?? 0) / PAGE_SIZE)); }

  async load(page = this.page) {
    this.page = page;
    const current = ++this.lastLoad;
    this.loading.set(true);
    const result = await request(this.members.membersGet(this.search.trim() || undefined, this.role || undefined, this.status || undefined, this.groupId || undefined, page, PAGE_SIZE));
    if (current !== this.lastLoad) return; // Uma busca mais nova já saiu.
    this.loading.set(false);
    if (result) this.result.set(result);
  }

  async moderated() {
    this.moderating.set(null);
    await this.load();
  }
}
