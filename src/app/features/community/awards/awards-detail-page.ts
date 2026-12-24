import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import {
  LucideAward as Award,
  LucideBarChart3 as BarChart3,
  LucideChevronDown as ChevronDown,
  LucideChevronRight as ChevronRight,
  LucideCrown as Crown,
  LucideDynamicIcon,
  LucideExternalLink as ExternalLink,
  LucideEye as Eye,
  LucideImage as ImageIcon,
  LucideLayers as Layers,
  LucidePencil as Pencil,
  LucidePlay as Play,
  LucidePlus as Plus,
  LucideRefreshCw as RefreshCw,
  LucideSearch as Search,
  LucideSettings as Settings,
  LucideStar as Star,
  LucideTrash2 as Trash2,
  LucideTrophy as Trophy,
  LucideUsers as Users,
  LucideVideo as Video,
} from '@lucide/angular';
import { debounceTime, Subject } from 'rxjs';
import {
  AwardCategory,
  AwardCategoryCreateInput,
  AwardEventDetail,
  AwardEventStatus,
  AwardEventUpdateInput,
  AwardMedia,
  AwardMediaFabric,
  AwardMediaType,
  AwardNominee,
  AwardNomineeCreateInput,
  AwardNomineeSource,
  AwardParticipant,
  AwardsService,
} from '../../../core/api/generated';
import { ImageInputComponent } from '../../../shared/ui/image-input';
import { ModalComponent } from '../../../shared/ui/modal';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { StatCardComponent } from '../../../shared/ui/stat-card';
import { confirmAction, request, toast } from '../../../shared/utils/feedback';
import { AssetUrlPipe, AvatarPipe } from '../../../shared/utils/format';
import { AWARD_ICON_OPTIONS, fromDatetimeLocal, slugify, STATUS_META, toDatetimeLocal } from './awards.helpers';
import { AwardMediaEditorComponent } from './media-editor';

type DetailTab = 'categories' | 'results' | 'participants' | 'settings';

interface CategoryFormState {
  id: number | null;
  title: string;
  shortTitle: string;
  slug: string;
  description: string;
  iconIndex: number | null;
  selectionMode: 'single' | 'multiple';
  maxSelections: number | null;
  allowOther: boolean;
  otherLabel: string;
  nomineeSource: AwardNomineeSource;
  mediaType: AwardMediaType;
  mediaUrl: string | null;
  mediaCaption: string | null;
  mediaFabric: AwardMediaFabric | null;
  sortOrder: number;
}

interface NomineeFormState {
  id: number | null;
  categoryId: number;
  categoryTitle: string;
  name: string;
  slug: string;
  detail: string;
  groupLabel: string;
  mediaType: AwardMediaType;
  mediaUrl: string | null;
  mediaCaption: string | null;
  mediaFabric: AwardMediaFabric | null;
  legacyVotes: number;
  sortOrder: number;
}

interface SettingsFormState {
  title: string;
  year: number;
  slug: string;
  subtitle: string;
  description: string;
  status: AwardEventStatus;
  isFeatured: boolean;
  resultsPublished: boolean;
  allowVoteEdit: boolean;
  requireTelegram: boolean;
  votingStartsAt: string;
  votingEndsAt: string;
  coverImageUrl: string | null;
  legacyRespondents: number | null;
  sourceNote: string;
}

@Component({
  selector: 'app-awards-detail-page',
  imports: [
    DatePipe, DecimalPipe, FormsModule, RouterLink, LucideDynamicIcon,
    PageHeaderComponent, StatCardComponent, ModalComponent, ImageInputComponent,
    AwardMediaEditorComponent, AssetUrlPipe, AvatarPipe,
  ],
  template: `
    <div class="p-6 max-w-[1320px] mx-auto space-y-6">
      <app-page-header section="Comunidade" [parent]="{ label: 'FNBR Awards', link: '/awards' }" [page]="event()?.title ?? 'Carregando...'">
        @if (event(); as ev) {
          <span class="badge" [class]="statusMeta[ev.status].classes">{{ statusMeta[ev.status].label }}</span>
          @if (!ev.isFeatured) {
            <button type="button" class="btn-ghost" [disabled]="busy()" (click)="quickUpdate({ isFeatured: true }, 'Evento destacado no site.')">
              <svg [lucideIcon]="Star" class="h-3.5 w-3.5"></svg> Destacar no site
            </button>
          }
          <button type="button" class="btn-ghost" [disabled]="busy()"
            (click)="quickUpdate({ resultsPublished: !ev.resultsPublished }, ev.resultsPublished ? 'Resultados ocultados do site.' : 'Resultados publicados no site!')">
            <svg [lucideIcon]="Eye" class="h-3.5 w-3.5"></svg>
            {{ ev.resultsPublished ? 'Ocultar resultados' : 'Publicar resultados' }}
          </button>
          @if (ev.status === 'draft' || ev.status === 'closed') {
            <button type="button" class="btn-primary" [disabled]="busy()" (click)="quickUpdate({ status: 'open' }, 'Votação aberta!')">
              Abrir votação
            </button>
          } @else if (ev.status === 'open') {
            <button type="button" class="btn-ghost text-amber-300" [disabled]="busy()" (click)="quickUpdate({ status: 'closed' }, 'Votação encerrada.')">
              Encerrar votação
            </button>
          }
        }
      </app-page-header>

      @if (loading()) {
        <div class="panel p-12 text-center text-sm text-gray-500">Carregando evento...</div>
      } @else if (event(); as ev) {
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <app-stat-card [icon]="Layers" label="Categorias" [value]="ev.categoriesCount" color="purple"></app-stat-card>
          <app-stat-card [icon]="Trophy" label="Indicados" [value]="ev.nomineesCount" color="yellow"></app-stat-card>
          <app-stat-card [icon]="Users" label="Participantes" [value]="ev.participantsCount" color="blue"
            [hint]="ev.legacyRespondents ? ev.liveParticipantsCount + ' ao vivo · ' + ev.legacyRespondents + ' históricos' : 'Votantes únicos'"></app-stat-card>
          <app-stat-card [icon]="Award" label="Votos computados" [value]="ev.votesCount" color="green"></app-stat-card>
        </div>

        <div class="panel p-2 flex flex-wrap gap-1.5" role="tablist">
          <button type="button" role="tab" [attr.aria-selected]="tab() === 'categories'" (click)="selectTab('categories')"
            [class]="tab() === 'categories' ? 'btn-primary' : 'btn-ghost'">
            <svg [lucideIcon]="Layers" class="h-4 w-4"></svg> Categorias e Indicados ({{ ev.categories.length }})
          </button>
          <button type="button" role="tab" [attr.aria-selected]="tab() === 'results'" (click)="selectTab('results')"
            [class]="tab() === 'results' ? 'btn-primary' : 'btn-ghost'">
            <svg [lucideIcon]="BarChart3" class="h-4 w-4"></svg> Resultados e Votos
          </button>
          <button type="button" role="tab" [attr.aria-selected]="tab() === 'participants'" (click)="selectTab('participants')"
            [class]="tab() === 'participants' ? 'btn-primary' : 'btn-ghost'">
            <svg [lucideIcon]="Users" class="h-4 w-4"></svg> Participantes ({{ ev.liveParticipantsCount }})
          </button>
          <button type="button" role="tab" [attr.aria-selected]="tab() === 'settings'" (click)="selectTab('settings')"
            [class]="tab() === 'settings' ? 'btn-primary' : 'btn-ghost'">
            <svg [lucideIcon]="Settings" class="h-4 w-4"></svg> Configurações
          </button>
        </div>

        <!-- ABA 1: CATEGORIAS E INDICADOS -->
        @if (tab() === 'categories') {
          <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <p class="text-xs text-gray-400">
                Cadastre categorias e indicados com apenas texto, imagem (upload, biblioteca ou cosméticos) ou vídeo do YouTube.
              </p>
              <button type="button" class="btn-primary" (click)="openCategoryModal(null)">
                <svg [lucideIcon]="Plus" class="h-4 w-4"></svg> Nova categoria
              </button>
            </div>

            @for (cat of ev.categories; track cat.id) {
              <section class="panel overflow-hidden">
                <div class="p-4 bg-[#100a1f] border-b border-gray-800/60 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div class="flex items-start gap-3 min-w-0">
                    <button type="button" class="btn-icon shrink-0 mt-0.5" (click)="toggleCategory(cat.id)"
                      [attr.aria-label]="isExpanded(cat.id) ? 'Recolher categoria' : 'Expandir categoria'">
                      <svg [lucideIcon]="isExpanded(cat.id) ? ChevronDown : ChevronRight" class="h-4 w-4"></svg>
                    </button>

                    @if (cat.media.type === 'image' && cat.media.url) {
                      <button type="button" (click)="openMediaPreview(cat.title, cat.media)" class="h-14 w-20 rounded-lg overflow-hidden border border-gray-700 shrink-0 bg-black">
                        <img [src]="cat.media.url | assetUrl" [alt]="cat.title" class="h-full w-full object-cover">
                      </button>
                    } @else if (cat.media.type === 'youtube' && cat.media.thumbnailUrl) {
                      <button type="button" (click)="openMediaPreview(cat.title, cat.media)" class="relative h-14 w-24 rounded-lg overflow-hidden border border-red-500/40 shrink-0 bg-black group">
                        <img [src]="cat.media.thumbnailUrl" [alt]="cat.title" class="h-full w-full object-cover opacity-80 group-hover:opacity-100">
                        <span class="absolute inset-0 flex items-center justify-center"><span class="p-1.5 rounded-full bg-red-600 text-white"><svg [lucideIcon]="Play" class="h-3.5 w-3.5"></svg></span></span>
                      </button>
                    }

                    <div class="min-w-0">
                      <div class="flex flex-wrap items-center gap-2">
                        <span class="text-[11px] font-bold text-gray-500 tabular-nums">#{{ cat.sortOrder }}</span>
                        <h3 class="text-base font-bold text-white">{{ cat.title }}</h3>
                        <span class="badge bg-white/5 text-gray-300 border border-gray-700/60">
                          {{ cat.selectionMode === 'multiple' ? (cat.maxSelections ? 'Múltipla (até ' + cat.maxSelections + ')' : 'Múltipla escolha') : 'Escolha única' }}
                        </span>
                        @if (cat.allowOther) {
                          <span class="badge bg-purple-500/15 text-purple-300 border border-purple-500/30">Permite "Outro"</span>
                        }
                        @if (cat.nomineeSource === 'year_skins') {
                          <span class="badge bg-amber-500/15 text-amber-300 border border-amber-500/30" title="Sem cadastro: a lista é refeita pelo catálogo a cada 6 horas e cada skin ganha o card do Fabric">
                            Skins de {{ ev.year }} · automático
                          </span>
                        }
                        @if (cat.media.type === 'image') {
                          <span class="badge bg-blue-500/15 text-blue-300"><svg [lucideIcon]="ImageIcon" class="h-3 w-3"></svg> Imagem</span>
                        } @else if (cat.media.type === 'youtube') {
                          <span class="badge bg-red-500/15 text-red-300"><svg [lucideIcon]="Video" class="h-3 w-3"></svg> YouTube</span>
                        }
                      </div>
                      <p class="text-xs text-gray-400 mt-1">
                        {{ cat.nominees.length }} indicado(s) · {{ cat.totalVotes }} voto(s) · slug: <code class="text-gray-300">{{ cat.slug }}</code>
                        @if (cat.nomineeSource === 'year_skins') {
                          · {{ cardsReady(cat) }} de {{ cat.nominees.length }} cards desenhados
                        }
                      </p>
                      @if (cat.description) {
                        <p class="text-xs text-gray-500 mt-1">{{ cat.description }}</p>
                      }
                    </div>
                  </div>

                  <div class="flex flex-wrap items-center gap-2 shrink-0">
                    @if (cat.nomineeSource === 'year_skins') {
                      <button type="button" class="btn-primary !py-1.5 !px-3" [disabled]="busy()" (click)="syncSkins(cat)" title="Refaz a lista com as skins do catálogo e desenha os cards que faltam">
                        <svg [lucideIcon]="RefreshCw" class="h-3.5 w-3.5"></svg> Atualizar skins
                      </button>
                    } @else {
                      <button type="button" class="btn-primary !py-1.5 !px-3" (click)="openNomineeModal(cat, null)">
                        <svg [lucideIcon]="Plus" class="h-3.5 w-3.5"></svg> Novo indicado
                      </button>
                    }
                    <button type="button" class="btn-ghost !py-1.5 !px-3" (click)="openCategoryModal(cat)">
                      <svg [lucideIcon]="Pencil" class="h-3.5 w-3.5"></svg> Editar
                    </button>
                    <button type="button" class="btn-danger !py-1.5 !px-2.5" (click)="removeCategory(cat)" title="Excluir categoria">
                      <svg [lucideIcon]="Trash2" class="h-3.5 w-3.5"></svg>
                    </button>
                  </div>
                </div>

                @if (isExpanded(cat.id)) {
                  <div class="p-4">
                    @if (cat.nominees.length === 0) {
                      <div class="py-6 text-center text-xs text-gray-500">
                        @if (cat.nomineeSource === 'year_skins') {
                          Nenhuma skin lançada em {{ ev.year }} no catálogo ainda. Confira a base de conhecimento e use "Atualizar skins".
                        } @else {
                          Nenhum indicado nesta categoria ainda.
                          <button type="button" class="text-purple-400 hover:underline ml-1" (click)="openNomineeModal(cat, null)">Adicionar indicado</button>
                        }
                      </div>
                    } @else {
                      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                        @for (nom of pageOf(cat); track nom.id) {
                          <div class="rounded-xl border border-gray-800/80 bg-[#06040e] p-3 flex items-center justify-between gap-3 hover:border-gray-700 transition-colors">
                            <div class="flex items-center gap-3 min-w-0">
                              @if (nom.media.type === 'image' && nom.media.url) {
                                <button type="button" (click)="openMediaPreview(nom.name, nom.media)" class="h-12 w-12 rounded-lg overflow-hidden border border-gray-700 shrink-0 bg-black">
                                  <img [src]="nom.media.url | assetUrl" [alt]="nom.name" loading="lazy" class="h-full w-full object-cover">
                                </button>
                              } @else if (nom.media.type === 'youtube' && nom.media.thumbnailUrl) {
                                <button type="button" (click)="openMediaPreview(nom.name, nom.media)" class="relative h-12 w-16 rounded-lg overflow-hidden border border-red-500/40 shrink-0 bg-black">
                                  <img [src]="nom.media.thumbnailUrl" [alt]="nom.name" class="h-full w-full object-cover opacity-80">
                                  <span class="absolute inset-0 flex items-center justify-center"><span class="p-1 rounded-full bg-red-600 text-white"><svg [lucideIcon]="Play" class="h-3 w-3"></svg></span></span>
                                </button>
                              }
                              <div class="min-w-0">
                                <div class="flex items-center gap-1.5">
                                  <span class="text-sm font-bold text-white truncate" [title]="nom.name">{{ nom.name }}</span>
                                  @if (nom.isWinner) {
                                    <svg [lucideIcon]="Crown" class="h-3.5 w-3.5 text-yellow-400 shrink-0"></svg>
                                  }
                                </div>
                                @if (nom.detail) {
                                  <p class="text-[11px] text-gray-400 truncate" [title]="nom.detail">{{ nom.detail }}</p>
                                }
                                <div class="flex flex-wrap items-center gap-2 mt-1 text-[10px] text-gray-500">
                                  @if (nom.groupLabel) { <span class="px-1.5 py-0.5 rounded bg-white/5 text-gray-300">{{ nom.groupLabel }}</span> }
                                  @if (nom.season) { <span class="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-200">{{ nom.season }}</span> }
                                  <span class="font-bold text-purple-300 tabular-nums">{{ nom.totalVotes }} voto(s)</span>
                                  @if (nom.media.type === 'image') {
                                    @if (nom.media.fabric) {
                                      <span class="text-amber-300" [title]="'Montada pelo Fabric: ' + nom.media.fabric.templateName">Card do Fabric{{ fabricOutdated(nom.media.fabric) ? ' · modelo novo' : '' }}</span>
                                    } @else { <span class="text-blue-400">Imagem</span> }
                                  }
                                  @if (nom.media.type === 'youtube') { <span class="text-red-400">YouTube</span> }
                                </div>
                              </div>
                            </div>
                            @if (cat.nomineeSource !== 'year_skins') {
                              <div class="flex items-center gap-1 shrink-0">
                                <button type="button" class="btn-icon" (click)="openNomineeModal(cat, nom)" title="Editar indicado">
                                  <svg [lucideIcon]="Pencil" class="h-3.5 w-3.5"></svg>
                                </button>
                                <button type="button" class="btn-icon hover:!text-red-400" (click)="removeNominee(nom)" title="Excluir indicado">
                                  <svg [lucideIcon]="Trash2" class="h-3.5 w-3.5"></svg>
                                </button>
                              </div>
                            }
                          </div>
                        }
                      </div>
                      @if (pageCount(cat) > 1) {
                        <div class="flex items-center justify-center gap-3 mt-4 text-xs text-gray-400">
                          <button type="button" class="btn-ghost !py-1 !px-3" [disabled]="nomineePage(cat) === 0" (click)="setNomineePage(cat, nomineePage(cat) - 1)">← Anterior</button>
                          <span>Página {{ nomineePage(cat) + 1 }} de {{ pageCount(cat) }} · {{ cat.nominees.length }} indicados</span>
                          <button type="button" class="btn-ghost !py-1 !px-3" [disabled]="nomineePage(cat) >= pageCount(cat) - 1" (click)="setNomineePage(cat, nomineePage(cat) + 1)">Próxima →</button>
                        </div>
                      }
                    }
                  </div>
                }
              </section>
            } @empty {
              <div class="panel p-12 text-center space-y-3">
                <p class="text-sm text-gray-400">Nenhuma categoria cadastrada neste evento ainda.</p>
                <button type="button" class="btn-primary" (click)="openCategoryModal(null)">Criar primeira categoria</button>
              </div>
            }
          </div>
        }

        <!-- ABA 2: RESULTADOS E VOTOS -->
        @if (tab() === 'results') {
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            @for (cat of ev.categories; track cat.id) {
              <article class="panel p-5 space-y-4">
                <div class="flex items-start justify-between gap-3">
                  <div>
                    <h3 class="text-base font-bold text-white">{{ cat.title }}</h3>
                    <p class="text-xs text-gray-400 mt-0.5">
                      {{ cat.totalVotes }} voto(s) na categoria · {{ cat.selectionMode === 'multiple' ? 'Múltipla escolha' : 'Escolha única' }}
                    </p>
                  </div>
                  <span class="badge bg-purple-500/15 text-purple-300">{{ cat.nominees.length }} indicados</span>
                </div>

                <ol class="space-y-3">
                  @for (nom of sortedNominees(cat); track nom.id; let i = $index) {
                    <li class="space-y-1.5">
                      <div class="flex items-center justify-between gap-2 text-xs">
                        <div class="flex items-center gap-2 min-w-0">
                          <span class="w-5 text-[11px] font-bold tabular-nums" [class]="nom.isWinner ? 'text-yellow-400' : 'text-gray-500'">{{ i + 1 }}º</span>
                          @if (nom.isWinner) {
                            <svg [lucideIcon]="Crown" class="h-3.5 w-3.5 text-yellow-400 shrink-0"></svg>
                          }
                          <span class="font-semibold truncate" [class]="nom.isWinner ? 'text-yellow-200' : 'text-gray-200'">{{ nom.name }}</span>
                        </div>
                        <span class="shrink-0 tabular-nums text-gray-300 font-bold">
                          {{ nom.totalVotes }} <span class="text-gray-500 font-normal">({{ nom.percentage | number:'1.0-1' }}%)</span>
                        </span>
                      </div>
                      <div class="h-2 w-full rounded-full bg-gray-800/80 overflow-hidden">
                        <div class="h-full rounded-full transition-all"
                          [class]="nom.isWinner ? 'bg-gradient-to-r from-yellow-600 to-yellow-300' : 'bg-purple-500/80'"
                          [style.width.%]="barWidth(nom.totalVotes, ev.participantsCount)"></div>
                      </div>
                    </li>
                  }
                </ol>

                @if (cat.otherResponses.length) {
                  <div class="pt-3 border-t border-gray-800/60 space-y-2">
                    <p class="panel-title">Respostas livres ("Outro")</p>
                    <div class="flex flex-wrap gap-2">
                      @for (other of cat.otherResponses; track other.text) {
                        <span class="px-2.5 py-1 rounded-lg bg-[#06040e] border border-gray-800 text-xs text-gray-300">
                          {{ other.text }} <strong class="text-purple-400 ml-1">{{ other.votes }}</strong>
                        </span>
                      }
                    </div>
                  </div>
                }
              </article>
            }
          </div>
        }

        <!-- ABA 3: PARTICIPANTES -->
        @if (tab() === 'participants') {
          <div class="panel p-5 space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 class="text-sm font-bold text-white">Participantes com voto registrado</h3>
                @if (ev.legacyRespondents) {
                  <p class="text-xs text-amber-300/90 mt-1">
                    Esta edição inclui {{ ev.legacyRespondents }} respostas importadas de formulário anterior (sem identificação individual). Abaixo estão os votos autenticados pela plataforma.
                  </p>
                }
              </div>
              <div class="relative w-full sm:w-72">
                <svg [lucideIcon]="Search" class="h-4 w-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"></svg>
                <input type="search" class="field !pl-9" placeholder="Buscar nome, @username ou ID..."
                  [ngModel]="participantSearch()" (ngModelChange)="onParticipantSearch($event)">
              </div>
            </div>

            @if (loadingParticipants()) {
              <p class="py-10 text-center text-sm text-gray-500">Carregando participantes...</p>
            } @else {
              <div class="divide-y divide-gray-800/60">
                @for (p of participants(); track p.ballotId) {
                  <div class="py-3.5 space-y-2.5">
                    <div class="flex flex-wrap items-center justify-between gap-3">
                      <div class="flex items-center gap-3 min-w-0">
                        <img [src]="p | avatar" [alt]="p.name" class="h-9 w-9 rounded-full object-cover border border-gray-700 shrink-0">
                        <div class="min-w-0">
                          <div class="flex items-center gap-2">
                            <span class="text-sm font-bold text-white truncate">{{ p.name }}</span>
                            @if (p.username) { <span class="text-xs text-purple-400">&#64;{{ p.username }}</span> }
                          </div>
                          <p class="text-[11px] text-gray-500">
                            @if (p.telegramId) { ID {{ p.telegramId }} · }
                            Votou em {{ p.submittedAt | date:'dd/MM/yyyy HH:mm' }} · {{ p.votesCount }} voto(s)
                          </p>
                        </div>
                      </div>
                      <div class="flex items-center gap-2">
                        <button type="button" class="btn-ghost !py-1.5 !px-3" (click)="toggleParticipant(p.ballotId)">
                          {{ expandedParticipant() === p.ballotId ? 'Ocultar votos' : 'Ver votos' }}
                        </button>
                        <a [routerLink]="['/members', p.userId]" class="btn-ghost !py-1.5 !px-2.5" title="Abrir perfil do membro">
                          <svg [lucideIcon]="ExternalLink" class="h-3.5 w-3.5"></svg>
                        </a>
                      </div>
                    </div>

                    @if (expandedParticipant() === p.ballotId) {
                      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 pt-1 pl-12">
                        @for (v of p.votes; track v.categoryId) {
                          <div class="rounded-lg bg-[#06040e] border border-gray-800/80 p-2.5">
                            <span class="block text-[10px] font-bold uppercase tracking-wider text-gray-500">{{ v.categoryTitle }}</span>
                            <span class="block text-xs text-gray-200 mt-1">{{ v.choices.join(' · ') }}</span>
                          </div>
                        }
                      </div>
                    }
                  </div>
                } @empty {
                  <p class="py-10 text-center text-sm text-gray-500">Nenhum participante autenticado registrado neste evento ainda.</p>
                }
              </div>

              @if (participantPages() > 1) {
                <div class="flex items-center justify-end gap-3 pt-3 border-t border-gray-800/60 text-xs text-gray-400">
                  <button type="button" class="btn-ghost" [disabled]="participantPage() <= 1" (click)="loadParticipants(participantPage() - 1)">Anterior</button>
                  <span>Página {{ participantPage() }} de {{ participantPages() }}</span>
                  <button type="button" class="btn-ghost" [disabled]="participantPage() >= participantPages()" (click)="loadParticipants(participantPage() + 1)">Próxima</button>
                </div>
              }
            }
          </div>
        }

        <!-- ABA 4: CONFIGURAÇÕES -->
        @if (tab() === 'settings' && settingsForm; as sf) {
          <form class="panel p-6 space-y-5" (ngSubmit)="saveSettings()">
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div class="md:col-span-2">
                <label class="field-label">Título *</label>
                <input type="text" required maxlength="150" class="field" name="s_title" [(ngModel)]="sf.title">
              </div>
              <div>
                <label class="field-label">Ano *</label>
                <input type="number" required min="2017" max="2100" class="field" name="s_year" [(ngModel)]="sf.year">
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label class="field-label">Slug</label>
                <input type="text" maxlength="80" class="field" name="s_slug" [(ngModel)]="sf.slug">
              </div>
              <div>
                <label class="field-label">Status</label>
                <select class="field" name="s_status" [(ngModel)]="sf.status">
                  <option value="draft">Rascunho</option>
                  <option value="open">Votação aberta</option>
                  <option value="closed">Encerrado</option>
                  <option value="archived">Arquivado</option>
                </select>
              </div>
            </div>

            <div>
              <label class="field-label">Subtítulo</label>
              <input type="text" maxlength="300" class="field" name="s_subtitle" [(ngModel)]="sf.subtitle">
            </div>

            <div>
              <label class="field-label">Descrição</label>
              <textarea rows="3" maxlength="4000" class="field" name="s_description" [(ngModel)]="sf.description"></textarea>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label class="field-label">Início da votação</label>
                <input type="datetime-local" class="field" name="s_starts" [(ngModel)]="sf.votingStartsAt">
              </div>
              <div>
                <label class="field-label">Encerramento da votação</label>
                <input type="datetime-local" class="field" name="s_ends" [(ngModel)]="sf.votingEndsAt">
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label class="field-label">Participantes históricos (edições importadas)</label>
                <input type="number" min="0" class="field" name="s_legacy" [(ngModel)]="sf.legacyRespondents" placeholder="Opcional">
              </div>
              <div>
                <label class="field-label">Nota de metodologia / fonte (arquivo)</label>
                <input type="text" maxlength="2000" class="field" name="s_sourceNote" [(ngModel)]="sf.sourceNote" placeholder="Ex.: Fonte: formulário oficial">
              </div>
            </div>

            <div>
              <label class="field-label">Capa personalizada (opcional)</label>
              <app-image-input [url]="sf.coverImageUrl" (urlChange)="sf.coverImageUrl = $event ?? null" height="h-36" fit="object-contain"></app-image-input>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label class="flex items-center gap-2.5 text-xs text-gray-300 cursor-pointer">
                <input type="checkbox" class="accent-purple-500 h-4 w-4" name="s_featured" [(ngModel)]="sf.isFeatured">
                Destacar como edição principal do site
              </label>
              <label class="flex items-center gap-2.5 text-xs text-gray-300 cursor-pointer">
                <input type="checkbox" class="accent-purple-500 h-4 w-4" name="s_results" [(ngModel)]="sf.resultsPublished">
                Publicar resultados no site
              </label>
              <label class="flex items-center gap-2.5 text-xs text-gray-300 cursor-pointer">
                <input type="checkbox" class="accent-purple-500 h-4 w-4" name="s_edit" [(ngModel)]="sf.allowVoteEdit">
                Permitir alterar voto enquanto aberto
              </label>
              <label class="flex items-center gap-2.5 text-xs text-gray-300 cursor-pointer">
                <input type="checkbox" class="accent-purple-500 h-4 w-4" name="s_tg" [(ngModel)]="sf.requireTelegram">
                Exigir conta vinculada ao Telegram
              </label>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-gray-800/60">
              <button type="button" class="btn-danger" [disabled]="busy() || ev.participantsCount > 0 || ev.votesCount > 0"
                [title]="ev.participantsCount > 0 || ev.votesCount > 0 ? 'Eventos com votos (ao vivo ou históricos) devem ser arquivados' : 'Excluir evento'"
                (click)="removeEvent()">
                <svg [lucideIcon]="Trash2" class="h-4 w-4"></svg> Excluir evento
              </button>
              <button type="submit" class="btn-primary" [disabled]="busy()">
                {{ busy() ? 'Salvando...' : 'Salvar configurações' }}
              </button>
            </div>
          </form>
        }
      }
    </div>

    <!-- MODAL CATEGORIA -->
    @if (categoryForm(); as cf) {
      <app-modal [heading]="cf.id ? 'Editar categoria' : 'Nova categoria'" subtitle="Configure regras de seleção e mídia opcional (texto, imagem ou YouTube)." width="max-w-2xl" (closed)="categoryForm.set(null)">
        <form id="award-category-form" class="space-y-4" (ngSubmit)="saveCategory()">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label class="field-label">Título completo *</label>
              <input type="text" required maxlength="150" class="field" name="c_title" [(ngModel)]="cf.title" (ngModelChange)="syncCategorySlug(cf)" placeholder="Ex.: Melhor skin de 2026">
            </div>
            <div>
              <label class="field-label">Título curto (card da home)</label>
              <input type="text" maxlength="80" class="field" name="c_short" [(ngModel)]="cf.shortTitle" placeholder="Ex.: Melhor skin">
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label class="field-label">Slug</label>
              <input type="text" maxlength="80" class="field" name="c_slug" [(ngModel)]="cf.slug" (input)="catSlugTouched = true" placeholder="ex.: skin">
            </div>
            <div>
              <label class="field-label">Ícone dourado</label>
              <select class="field" name="c_icon" [(ngModel)]="cf.iconIndex">
                @for (opt of iconOptions; track opt.label) {
                  <option [ngValue]="opt.value">{{ opt.label }}</option>
                }
              </select>
            </div>
            <div>
              <label class="field-label">Ordem</label>
              <input type="number" class="field" name="c_order" [(ngModel)]="cf.sortOrder">
            </div>
          </div>

          <div>
            <label class="field-label">Descrição / contexto da categoria (opcional)</label>
            <textarea rows="2" maxlength="2000" class="field" name="c_desc" [(ngModel)]="cf.description" placeholder="Texto opcional exibido no topo da votação desta categoria"></textarea>
          </div>

          <div>
            <label class="field-label">Indicados</label>
            <select class="field" name="c_source" [(ngModel)]="cf.nomineeSource">
              <option value="manual">Cadastrados aqui no painel</option>
              <option value="year_skins">Todas as skins lançadas no ano do evento (automático, sem cadastro)</option>
            </select>
            @if (cf.nomineeSource === 'year_skins') {
              <p class="text-[11px] text-gray-500 mt-1">
                A lista vem do catálogo e é refeita a cada 6 horas; cada skin usa o card do FNBR Awards publicado no Fabric.
                Indicados que já receberam votos nunca são removidos.
              </p>
            }
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label class="field-label">Tipo de seleção</label>
              <select class="field" name="c_mode" [(ngModel)]="cf.selectionMode">
                <option value="single">Escolha única (apenas 1 indicado)</option>
                <option value="multiple">Múltipla escolha (1 ou mais indicados)</option>
              </select>
            </div>
            @if (cf.selectionMode === 'multiple') {
              <div>
                <label class="field-label">Limite máximo de escolhas (opcional)</label>
                <input type="number" min="1" class="field" name="c_max" [(ngModel)]="cf.maxSelections" placeholder="Sem limite">
              </div>
            }
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <label class="flex items-center gap-2.5 text-xs text-gray-300 cursor-pointer">
              <input type="checkbox" class="accent-purple-500 h-4 w-4" name="c_other" [(ngModel)]="cf.allowOther">
              Incluir opção livre "Outro"
            </label>
            @if (cf.allowOther) {
              <div>
                <label class="field-label">Placeholder do campo "Outro"</label>
                <input type="text" maxlength="100" class="field" name="c_otherLabel" [(ngModel)]="cf.otherLabel" placeholder="Ex.: Digite o nome da skin">
              </div>
            }
          </div>

          <app-award-media-editor
            [mediaType]="cf.mediaType" (mediaTypeChange)="cf.mediaType = $event"
            [mediaUrl]="cf.mediaUrl" (mediaUrlChange)="cf.mediaUrl = $event"
            [mediaCaption]="cf.mediaCaption" (mediaCaptionChange)="cf.mediaCaption = $event"
            [mediaFabric]="cf.mediaFabric" (mediaFabricChange)="cf.mediaFabric = $event">
          </app-award-media-editor>
        </form>
        <div footer class="flex justify-end gap-3">
          <button type="button" class="btn-ghost" (click)="categoryForm.set(null)">Cancelar</button>
          <button type="submit" form="award-category-form" class="btn-primary" [disabled]="busy()">
            {{ busy() ? 'Salvando...' : 'Salvar categoria' }}
          </button>
        </div>
      </app-modal>
    }

    <!-- MODAL INDICADO -->
    @if (nomineeForm(); as nf) {
      <app-modal [heading]="nf.id ? 'Editar indicado' : 'Novo indicado'" [subtitle]="'Categoria: ' + nf.categoryTitle" width="max-w-2xl" (closed)="nomineeForm.set(null)">
        <form id="award-nominee-form" class="space-y-4" (ngSubmit)="saveNominee()">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label class="field-label">Nome do indicado *</label>
              <input type="text" required maxlength="180" class="field" name="n_name" [(ngModel)]="nf.name" (ngModelChange)="syncNomineeSlug(nf)" placeholder="Ex.: Sonic ou Sem Tempo">
            </div>
            <div>
              <label class="field-label">Grupo / Subseção (opcional)</label>
              <input type="text" maxlength="100" class="field" name="n_group" [(ngModel)]="nf.groupLabel" list="nominee-groups" placeholder="Ex.: Colaborações, Trajes originais">
              <datalist id="nominee-groups">
                @for (g of currentCategoryGroups(); track g) { <option [value]="g"></option> }
              </datalist>
            </div>
          </div>

          <div>
            <label class="field-label">Detalhe / subtítulo (opcional)</label>
            <input type="text" maxlength="300" class="field" name="n_detail" [(ngModel)]="nf.detail" placeholder="Ex.: 5 de dezembro, @usuario, breve contexto">
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label class="field-label">Slug</label>
              <input type="text" maxlength="120" class="field" name="n_slug" [(ngModel)]="nf.slug" (input)="nomSlugTouched = true">
            </div>
            <div>
              <label class="field-label">Ordem</label>
              <input type="number" class="field" name="n_order" [(ngModel)]="nf.sortOrder">
            </div>
            <div>
              <label class="field-label">Votos históricos (legado)</label>
              <input type="number" min="0" class="field" name="n_legacy" [(ngModel)]="nf.legacyVotes">
            </div>
          </div>

          <app-award-media-editor
            [mediaType]="nf.mediaType" (mediaTypeChange)="nf.mediaType = $event"
            [mediaUrl]="nf.mediaUrl" (mediaUrlChange)="nf.mediaUrl = $event"
            [mediaCaption]="nf.mediaCaption" (mediaCaptionChange)="nf.mediaCaption = $event"
            [mediaFabric]="nf.mediaFabric" (mediaFabricChange)="nf.mediaFabric = $event"
            [fabricDefault]="true" [searchHint]="nf.name">
          </app-award-media-editor>
        </form>
        <div footer class="flex justify-end gap-3">
          <button type="button" class="btn-ghost" (click)="nomineeForm.set(null)">Cancelar</button>
          <button type="submit" form="award-nominee-form" class="btn-primary" [disabled]="busy()">
            {{ busy() ? 'Salvando...' : 'Salvar indicado' }}
          </button>
        </div>
      </app-modal>
    }

    <!-- MODAL PRÉVIA DE MÍDIA -->
    @if (mediaPreview(); as preview) {
      <app-modal [heading]="preview.title" [subtitle]="previewSubtitle(preview.media)" width="max-w-3xl" (closed)="mediaPreview.set(null)">
        @if (preview.media.type === 'image' && preview.media.url) {
          <img [src]="preview.media.url | assetUrl" [alt]="preview.title" class="w-full max-h-[70vh] object-contain rounded-xl bg-black">
        } @else if (preview.media.type === 'youtube' && previewEmbedUrl(); as embed) {
          <div class="aspect-video w-full overflow-hidden rounded-xl bg-black">
            <iframe [src]="embed" [title]="preview.title" class="h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowfullscreen></iframe>
          </div>
        }
      </app-modal>
    }
  `,
})
export class AwardsDetailPageComponent {
  private readonly api = inject(AwardsService);
  private readonly router = inject(Router);
  private readonly sanitizer = inject(DomSanitizer);

  readonly eventId = input.required<string>();

  readonly event = signal<AwardEventDetail | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly tab = signal<DetailTab>('categories');
  readonly expandedCategories = signal<Set<number>>(new Set());

  readonly categoryForm = signal<CategoryFormState | null>(null);
  readonly nomineeForm = signal<NomineeFormState | null>(null);
  readonly mediaPreview = signal<{ title: string; media: AwardMedia } | null>(null);
  settingsForm: SettingsFormState | null = null;
  catSlugTouched = false;
  nomSlugTouched = false;

  readonly participants = signal<AwardParticipant[]>([]);
  readonly loadingParticipants = signal(false);
  readonly participantPage = signal(1);
  readonly participantPages = signal(1);
  readonly participantSearch = signal('');
  readonly expandedParticipant = signal<number | null>(null);
  private readonly participantSearch$ = new Subject<string>();

  readonly statusMeta = STATUS_META;
  readonly iconOptions = AWARD_ICON_OPTIONS;

  readonly previewEmbedUrl = computed<SafeResourceUrl | null>(() => {
    const embed = this.mediaPreview()?.media.embedUrl;
    return embed ? this.sanitizer.bypassSecurityTrustResourceUrl(embed) : null;
  });

  readonly currentCategoryGroups = computed(() => {
    const nf = this.nomineeForm();
    const cat = this.event()?.categories.find((c) => c.id === nf?.categoryId);
    if (!cat) return [];
    return [...new Set(cat.nominees.map((n) => n.groupLabel).filter((g): g is string => !!g))];
  });

  readonly Plus = Plus;
  readonly RefreshCw = RefreshCw;
  readonly Trophy = Trophy;
  readonly Users = Users;
  readonly Award = Award;
  readonly Layers = Layers;
  readonly BarChart3 = BarChart3;
  readonly Settings = Settings;
  readonly Star = Star;
  readonly Eye = Eye;
  readonly Pencil = Pencil;
  readonly Trash2 = Trash2;
  readonly ChevronDown = ChevronDown;
  readonly ChevronRight = ChevronRight;
  readonly Crown = Crown;
  readonly ImageIcon = ImageIcon;
  readonly Video = Video;
  readonly Play = Play;
  readonly Search = Search;
  readonly ExternalLink = ExternalLink;

  constructor() {
    this.participantSearch$
      .pipe(debounceTime(300), takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => void this.loadParticipants(1));

    effect(() => {
      const id = Number(this.eventId());
      if (Number.isInteger(id) && id > 0) void this.loadEvent(id);
    });
  }

  async loadEvent(id: number): Promise<void> {
    this.loading.set(true);
    const detail = await request(this.api.getAwardEvent(id));
    if (detail) {
      this.event.set(detail);
      this.syncSettingsForm(detail);
      if (this.expandedCategories().size === 0 && detail.categories.length) {
        this.expandedCategories.set(new Set([detail.categories[0].id]));
      }
    }
    this.loading.set(false);
  }

  private syncSettingsForm(ev: AwardEventDetail): void {
    this.settingsForm = {
      title: ev.title,
      year: ev.year,
      slug: ev.slug,
      subtitle: ev.subtitle ?? '',
      description: ev.description ?? '',
      status: ev.status,
      isFeatured: ev.isFeatured,
      resultsPublished: ev.resultsPublished,
      allowVoteEdit: ev.allowVoteEdit,
      requireTelegram: ev.requireTelegram,
      votingStartsAt: toDatetimeLocal(ev.votingStartsAt),
      votingEndsAt: toDatetimeLocal(ev.votingEndsAt),
      coverImageUrl: ev.coverImageUrl,
      legacyRespondents: ev.legacyRespondents,
      sourceNote: ev.sourceNote ?? '',
    };
  }

  selectTab(next: DetailTab): void {
    this.tab.set(next);
    if (next === 'participants') void this.loadParticipants(1);
  }

  isExpanded(categoryId: number): boolean {
    return this.expandedCategories().has(categoryId);
  }

  toggleCategory(categoryId: number): void {
    const next = new Set(this.expandedCategories());
    if (next.has(categoryId)) next.delete(categoryId);
    else next.add(categoryId);
    this.expandedCategories.set(next);
  }

  sortedNominees(cat: AwardCategory): AwardNominee[] {
    return [...cat.nominees].sort((a, b) => b.totalVotes - a.totalVotes || a.name.localeCompare(b.name, 'pt-BR'));
  }

  /** Página atual da lista de indicados de cada categoria: as skins do ano passam de centenas, com uma imagem cada. */
  readonly nomineePages = signal<Record<number, number>>({});
  private readonly nomineesPerPage = 24;

  pageCount(cat: AwardCategory): number {
    return Math.max(1, Math.ceil(cat.nominees.length / this.nomineesPerPage));
  }

  nomineePage(cat: AwardCategory): number {
    return Math.min(this.nomineePages()[cat.id] ?? 0, this.pageCount(cat) - 1);
  }

  setNomineePage(cat: AwardCategory, page: number): void {
    this.nomineePages.update((pages) => ({ ...pages, [cat.id]: page }));
  }

  pageOf(cat: AwardCategory): AwardNominee[] {
    const start = this.nomineePage(cat) * this.nomineesPerPage;
    return cat.nominees.slice(start, start + this.nomineesPerPage);
  }

  /** Skins que já têm o card desenhado; as outras aparecem no site assim que o worker terminar. */
  cardsReady(cat: AwardCategory): number {
    return cat.nominees.filter((n) => n.media.type === 'image').length;
  }

  async syncSkins(cat: AwardCategory): Promise<void> {
    const ev = this.event();
    if (!ev) return;
    this.busy.set(true);
    const updated = await request(this.api.syncAwardCategorySkins(cat.id), 'Lista de skins atualizada. Os cards que faltam estão sendo desenhados.');
    this.busy.set(false);
    if (updated) await this.loadEvent(ev.id);
  }

  barWidth(votes: number, participants: number): number {
    if (participants <= 0 || votes <= 0) return 0;
    return Math.min(100, (votes / participants) * 100);
  }

  openMediaPreview(title: string, media: AwardMedia): void {
    this.mediaPreview.set({ title, media });
  }

  /** O modelo foi publicado de novo depois que o card foi desenhado. */
  fabricOutdated(fabric: AwardMediaFabric): boolean {
    return Boolean(fabric.version && fabric.publishedVersion && fabric.version !== fabric.publishedVersion);
  }

  previewSubtitle(media: AwardMedia): string {
    const origin = media.fabric ? `Montada pelo Fabric · ${media.fabric.templateName}${media.fabric.cosmeticName ? ` · ${media.fabric.cosmeticName}` : ''}` : '';
    return [media.caption, origin].filter(Boolean).join(' — ');
  }

  async quickUpdate(patch: AwardEventUpdateInput, message: string): Promise<void> {
    const ev = this.event();
    if (!ev) return;
    this.busy.set(true);
    const updated = await request(this.api.updateAwardEvent(ev.id, patch), message);
    this.busy.set(false);
    if (updated) {
      this.event.set(updated);
      this.syncSettingsForm(updated);
    }
  }

  async saveSettings(): Promise<void> {
    const ev = this.event();
    const sf = this.settingsForm;
    if (!ev || !sf) return;
    if (!sf.title.trim()) return toast('warning', 'Informe o título do evento.');
    this.busy.set(true);
    const updated = await request(this.api.updateAwardEvent(ev.id, {
      title: sf.title.trim(),
      year: Number(sf.year),
      slug: sf.slug.trim() || ev.slug,
      subtitle: sf.subtitle.trim() || null,
      description: sf.description.trim() || null,
      status: sf.status,
      isFeatured: sf.isFeatured,
      resultsPublished: sf.resultsPublished,
      allowVoteEdit: sf.allowVoteEdit,
      requireTelegram: sf.requireTelegram,
      votingStartsAt: fromDatetimeLocal(sf.votingStartsAt),
      votingEndsAt: fromDatetimeLocal(sf.votingEndsAt),
      coverImageUrl: sf.coverImageUrl,
      legacyRespondents: sf.legacyRespondents === null || sf.legacyRespondents === undefined ? null : Number(sf.legacyRespondents),
      sourceNote: sf.sourceNote.trim() || null,
    }), 'Configurações salvas.');
    this.busy.set(false);
    if (updated) {
      this.event.set(updated);
      this.syncSettingsForm(updated);
    }
  }

  async removeEvent(): Promise<void> {
    const ev = this.event();
    if (!ev) return;
    const confirmed = await confirmAction('Excluir evento?', `Tem certeza que deseja excluir "${ev.title}" e todas as suas categorias e indicados?`, 'Excluir');
    if (!confirmed) return;
    this.busy.set(true);
    const result = await request(this.api.deleteAwardEvent(ev.id), 'Evento excluído.');
    this.busy.set(false);
    if (result !== undefined) await this.router.navigate(['/awards']);
  }

  openCategoryModal(cat: AwardCategory | null): void {
    const ev = this.event();
    if (!ev) return;
    this.catSlugTouched = Boolean(cat);
    this.categoryForm.set(cat ? {
      id: cat.id,
      title: cat.title,
      shortTitle: cat.shortTitle,
      slug: cat.slug,
      description: cat.description ?? '',
      iconIndex: cat.iconIndex,
      selectionMode: cat.selectionMode,
      maxSelections: cat.maxSelections,
      allowOther: cat.allowOther,
      otherLabel: cat.otherLabel ?? '',
      nomineeSource: cat.nomineeSource,
      mediaType: cat.media.type,
      mediaUrl: cat.media.url,
      mediaCaption: cat.media.caption,
      mediaFabric: cat.media.fabric ?? null,
      sortOrder: cat.sortOrder,
    } : {
      id: null,
      title: '',
      shortTitle: '',
      slug: '',
      description: '',
      iconIndex: null,
      selectionMode: 'single',
      maxSelections: null,
      allowOther: false,
      otherLabel: '',
      nomineeSource: 'manual',
      mediaType: 'none',
      mediaUrl: null,
      mediaCaption: null,
      mediaFabric: null,
      sortOrder: ev.categories.length + 1,
    });
  }

  syncCategorySlug(cf: CategoryFormState): void {
    if (!this.catSlugTouched) cf.slug = slugify(cf.shortTitle || cf.title);
  }

  async saveCategory(): Promise<void> {
    const ev = this.event();
    const cf = this.categoryForm();
    if (!ev || !cf) return;
    if (!cf.title.trim()) return toast('warning', 'Informe o título da categoria.');
    this.busy.set(true);
    const payload: AwardCategoryCreateInput = {
      title: cf.title.trim(),
      shortTitle: cf.shortTitle.trim() || cf.title.trim().slice(0, 80),
      slug: cf.slug.trim() || undefined,
      description: cf.description.trim() || null,
      iconIndex: cf.iconIndex,
      selectionMode: cf.selectionMode,
      maxSelections: cf.selectionMode === 'multiple' && cf.maxSelections ? Number(cf.maxSelections) : null,
      allowOther: cf.allowOther,
      otherLabel: cf.allowOther ? (cf.otherLabel.trim() || null) : null,
      nomineeSource: cf.nomineeSource,
      mediaType: cf.mediaType,
      mediaUrl: cf.mediaType === 'none' ? null : cf.mediaUrl,
      mediaCaption: cf.mediaType === 'none' ? null : (cf.mediaCaption?.trim() || null),
      sortOrder: Number(cf.sortOrder),
    };
    const saved = cf.id
      ? await request(this.api.updateAwardCategory(cf.id, payload), 'Categoria atualizada.')
      : await request(this.api.createAwardCategory(ev.id, payload), 'Categoria criada.');
    this.busy.set(false);
    if (saved) {
      this.categoryForm.set(null);
      const next = new Set(this.expandedCategories());
      next.add(saved.id);
      this.expandedCategories.set(next);
      await this.loadEvent(ev.id);
    }
  }

  async removeCategory(cat: AwardCategory): Promise<void> {
    const ev = this.event();
    if (!ev) return;
    const confirmed = await confirmAction('Excluir categoria?', `Deseja excluir "${cat.title}" e todos os seus indicados?`, 'Excluir');
    if (!confirmed) return;
    this.busy.set(true);
    const result = await request(this.api.deleteAwardCategory(cat.id), 'Categoria excluída.');
    this.busy.set(false);
    if (result !== undefined) await this.loadEvent(ev.id);
  }

  openNomineeModal(cat: AwardCategory, nom: AwardNominee | null): void {
    this.nomSlugTouched = Boolean(nom);
    this.nomineeForm.set(nom ? {
      id: nom.id,
      categoryId: cat.id,
      categoryTitle: cat.title,
      name: nom.name,
      slug: nom.slug,
      detail: nom.detail ?? '',
      groupLabel: nom.groupLabel ?? '',
      mediaType: nom.media.type,
      mediaUrl: nom.media.url,
      mediaCaption: nom.media.caption,
      mediaFabric: nom.media.fabric ?? null,
      legacyVotes: nom.legacyVotes,
      sortOrder: nom.sortOrder,
    } : {
      id: null,
      categoryId: cat.id,
      categoryTitle: cat.title,
      name: '',
      slug: '',
      detail: '',
      groupLabel: '',
      mediaType: 'none',
      mediaUrl: null,
      mediaCaption: null,
      mediaFabric: null,
      legacyVotes: 0,
      sortOrder: cat.nominees.length + 1,
    });
  }

  syncNomineeSlug(nf: NomineeFormState): void {
    if (!this.nomSlugTouched) {
      const cat = this.event()?.categories.find((c) => c.id === nf.categoryId);
      nf.slug = slugify(`${cat?.slug ?? 'item'}-${nf.name}`);
    }
  }

  async saveNominee(): Promise<void> {
    const ev = this.event();
    const nf = this.nomineeForm();
    if (!ev || !nf) return;
    if (!nf.name.trim()) return toast('warning', 'Informe o nome do indicado.');
    this.busy.set(true);
    const payload: AwardNomineeCreateInput = {
      name: nf.name.trim(),
      slug: nf.slug.trim() || undefined,
      detail: nf.detail.trim() || null,
      groupLabel: nf.groupLabel.trim() || null,
      mediaType: nf.mediaType,
      mediaUrl: nf.mediaType === 'none' ? null : nf.mediaUrl,
      mediaCaption: nf.mediaType === 'none' ? null : (nf.mediaCaption?.trim() || null),
      legacyVotes: Math.max(0, Number(nf.legacyVotes ?? 0)),
      sortOrder: Number(nf.sortOrder),
    };
    const saved = nf.id
      ? await request(this.api.updateAwardNominee(nf.id, payload), 'Indicado atualizado.')
      : await request(this.api.createAwardNominee(nf.categoryId, payload), 'Indicado adicionado.');
    this.busy.set(false);
    if (saved) {
      this.nomineeForm.set(null);
      await this.loadEvent(ev.id);
    }
  }

  async removeNominee(nom: AwardNominee): Promise<void> {
    const ev = this.event();
    if (!ev) return;
    const confirmed = await confirmAction('Excluir indicado?', `Deseja remover "${nom.name}" desta categoria?`, 'Excluir');
    if (!confirmed) return;
    this.busy.set(true);
    const result = await request(this.api.deleteAwardNominee(nom.id), 'Indicado excluído.');
    this.busy.set(false);
    if (result !== undefined) await this.loadEvent(ev.id);
  }

  onParticipantSearch(value: string): void {
    this.participantSearch.set(value);
    this.participantSearch$.next(value);
  }

  toggleParticipant(ballotId: number): void {
    this.expandedParticipant.set(this.expandedParticipant() === ballotId ? null : ballotId);
  }

  async loadParticipants(page: number): Promise<void> {
    const ev = this.event();
    if (!ev) return;
    this.loadingParticipants.set(true);
    this.participantPage.set(page);
    const result = await request(this.api.listAwardEventParticipants(
      ev.id,
      this.participantSearch().trim() || undefined,
      page,
      25,
    ));
    if (result) {
      this.participants.set(result.data);
      this.participantPages.set(Math.max(1, Math.ceil(result.pagination.total / 25)));
    }
    this.loadingParticipants.set(false);
  }
}
