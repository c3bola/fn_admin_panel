import { computed, inject, Injectable, signal } from '@angular/core';
import { LucideBadgeCheck as Badge, LucideBan as Ban, LucideBookOpen as Book, LucideCheckSquare as CheckSquare, LucideFlower2 as Flower, LucideGalleryVerticalEnd as Cards, LucideGauge as Gauge, LucideGift as Gift, LucideIconInput, LucideImages as Images, LucideMegaphone as Megaphone, LucidePackage as Package, LucideRepeat as Repeat, LucideTag as Tag, LucideTv as Tv, LucideUnlock as Unlock } from '@lucide/angular';
import { ClubBenefitText, ClubPlan, Promotion, VipBenefitPatch, VIPsService } from '../../../core/api/generated';
import { request } from '../../../shared/utils/feedback';

export type BenefitKey = VipBenefitPatch['benefitKey'];
export interface Benefit { key: BenefitKey; label: string; icon: LucideIconInput; isAutomatic: boolean; hint: string }

/**
 * Todo item que muda com o plano ou que só assinantes têm precisa de uma linha aqui e em `BENEFIT_KEYS` da API.
 * `isAutomatic`: um bot ou um site aplica sozinho. Os demais são combinados que a equipe cumpre à mão. `label` vale até a API responder.
 */
export const BENEFITS: readonly Benefit[] = [
  { key: 'divulgacao', label: 'Divulgações', icon: Megaphone, isAutomatic: true, hint: 'A quantidade de cada plano fica nas frases logo abaixo. Vale por ciclo do plano, sem acumular.' },
  { key: 'acoesPromocionais', label: 'Sorteios especiais', icon: Gift, isAutomatic: true, hint: 'Participar das ações promocionais só para assinantes.' },
  { key: 'tagCustomizada', label: 'Tag personalizada nos grupos', icon: Tag, isAutomatic: true, hint: 'Escolher o próprio título com /tag. Só aparece junto com o de falar com o grupo fechado; sem este, o título é o padrão.' },
  { key: 'bypassSlowMode', label: 'Sem espera no modo lento', icon: Gauge, isAutomatic: false, hint: 'O Telegram dá isto junto com o cargo do grupo fechado, nos grupos sem tópicos. Desligar só este não muda nada no grupo.' },
  { key: 'falarGrupoFechado', label: 'Falar mesmo com o grupo fechado', icon: Unlock, isAutomatic: true, hint: 'É o cargo do Clubinho nos grupos. Sem ele, a pessoa fica sem cargo e sem título.' },
  { key: 'opinarDecisoes', label: 'Opinar em decisões da comunidade', icon: CheckSquare, isAutomatic: false, hint: 'Combinado com a equipe: nenhum bot confere.' },
  { key: 'votarBan', label: 'Votar em banimentos', icon: Ban, isAutomatic: true, hint: 'Pedir e votar no grupo do Clubinho.' },
  { key: 'publicarCombos', label: 'Publicar combos no Elementário', icon: Images, isAutomatic: true, hint: 'Sem ele, os combos já publicados saem do site.' },
  { key: 'capaJardim', label: 'Capa personalizada no Jardim', icon: Flower, isAutomatic: true, hint: 'O /addcapa do FortMe. Sem ele, volta a capa padrão, e a escolhida fica guardada.' },
  { key: 'receberCards', label: 'Skins do Clube no FortCards', icon: Cards, isAutomatic: true, hint: 'A quantidade de cada plano fica na frase logo abaixo, por mês.' },
  { key: 'maisCards', label: 'Mais cards por pacotinho no FortCards', icon: Package, isAutomatic: true, hint: 'Os números ficam na aba Cards por pacotinho. Sem ele, valem os de quem não assina.' },
  { key: 'maisTrocas', label: 'Mais trocas no FortCards', icon: Repeat, isAutomatic: true, hint: 'Os números ficam na aba Limites de trocas. Sem ele, valem os de quem não assina.' },
  { key: 'cardsLive', label: 'Pacotinhos para dar na live da Twitch', icon: Tv, isAutomatic: true, hint: 'Cada resgate gasta um pacotinho do streamer. Quantos cards saem dele depende do plano de quem resgata, na aba Cards por pacotinho.' },
  { key: 'paginasAlbum', label: 'Páginas exclusivas nos álbuns do FortCards', icon: Book, isAutomatic: true, hint: 'As páginas ficam na aba Álbuns. Sem ele, elas aparecem borradas.' },
  { key: 'seloPerfil', label: 'Selo do plano no perfil dos sites', icon: Badge, isAutomatic: true, hint: 'A imagem ou o emoji fica em cada plano, na aba Planos.' },
];

type QuotaField = 'groupQuota' | 'channelQuota' | 'cardQuota' | 'streamCouponQuota' | 'streamStarQuota';
/** A quantidade do plano que cada frase mostra. Com zero, a frase não aparece. */
export const QUOTAS: Readonly<Record<string, { field: QuotaField; max: number }>> = {
  'divulgacao.grupos': { field: 'groupQuota', max: 1000 }, 'divulgacao.canal': { field: 'channelQuota', max: 1000 }, 'receberCards.mes': { field: 'cardQuota', max: 31 },
  'cardsLive.cupom': { field: 'streamCouponQuota', max: 10_000 }, 'cardsLive.estrela': { field: 'streamStarQuota', max: 10_000 },
};
/** Por que um benefício ligado pode não aparecer nos sites. */
export const EMPTY_REASONS: Partial<Record<BenefitKey, string>> = {
  divulgacao: 'as quantidades estão em zero. Preencha nas frases abaixo.', receberCards: 'a quantidade está em zero. Preencha na frase abaixo.', cardsLive: 'as quantidades estão em zero. Preencha nas frases abaixo.',
  maisCards: 'o plano dá o mesmo que quem não assina. Mude na aba Cards por pacotinho.', maisTrocas: 'o plano dá o mesmo que quem não assina. Mude na aba Limites de trocas.',
  paginasAlbum: 'nenhum álbum no ar tem páginas do Clubinho. Escolha na aba Álbuns.', seloPerfil: 'o plano não tem imagem nem emoji. Coloque na aba Planos, no lápis.',
};

export type PlanDraft = Pick<ClubPlan, 'benefits' | QuotaField>;
export const draftOf = ({ benefits, groupQuota, channelQuota, cardQuota, streamCouponQuota, streamStarQuota }: ClubPlan): PlanDraft =>
  ({ benefits: { ...benefits }, groupQuota, channelQuota, cardQuota, streamCouponQuota: streamCouponQuota ?? 0, streamStarQuota: streamStarQuota ?? 0 });
export const isPlanChanged = (plan: ClubPlan, draft: PlanDraft | undefined): boolean => {
  if (!draft) return false;
  const saved = draftOf(plan);
  return BENEFITS.some(({ key }) => saved.benefits[key] !== draft.benefits[key]) || Object.values(QUOTAS).some(({ field }) => saved[field] !== draft[field]);
};

/** `shown`: aparece nos sites. `empty`: ligado, mas sem nada a mostrar. `pending`: mudou e ainda não foi salvo. */
export type BenefitState = 'off' | 'pending' | 'shown' | 'empty';
export function benefitState(plan: ClubPlan, draft: PlanDraft, key: BenefitKey, texts: readonly ClubBenefitText[]): BenefitState {
  const [saved, lines] = [draftOf(plan), texts.filter(({ id }) => id === key || id.startsWith(`${key}.`))];
  if (saved.benefits[key] !== draft.benefits[key] || lines.some(({ id }) => QUOTAS[id] && saved[QUOTAS[id].field] !== draft[QUOTAS[id].field])) return 'pending';
  if (!draft.benefits[key]) return 'off';
  return lines.some(({ shownIn }) => shownIn.includes(plan.id)) ? 'shown' : 'empty';
}

/** Os nomes escritos no painel, os mesmos que os sites e o bot mostram. */
@Injectable({ providedIn: 'root' })
export class ClubBenefitNames {
  private readonly api = inject(VIPsService);
  readonly texts = signal<ClubBenefitText[] | null>(null);
  readonly list = computed<readonly Benefit[]>(() => BENEFITS.map((benefit) => ({ ...benefit, label: this.texts()?.find(({ id }) => id === benefit.key)?.name ?? benefit.label })));

  async load(): Promise<void> {
    const texts = await request(this.api.listClubBenefits());
    if (texts) this.texts.set(texts);
  }
}

export const PROMOTION_STATUS: Record<Promotion['status'], string> = {
  reserved: 'Em andamento', in_review: 'Aguardando a equipe', publishing: 'Publicando', uncertain: 'Conferir no Telegram',
  consumed: 'Publicada', released: 'Não publicada', rejected: 'Recusada', expired: 'Prazo vencido',
};
