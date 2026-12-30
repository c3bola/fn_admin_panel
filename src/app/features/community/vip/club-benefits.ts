import { computed, inject, Injectable, signal } from '@angular/core';
import { LucideBadgeCheck as Badge, LucideBan as Ban, LucideBookOpen as Book, LucideCheckSquare as CheckSquare, LucideFlower2 as Flower, LucideGalleryVerticalEnd as Cards, LucideGauge as Gauge, LucideGift as Gift, LucideIconInput, LucideImages as Images, LucideMegaphone as Megaphone, LucidePackage as Package, LucideRepeat as Repeat, LucideTag as Tag, LucideTv as Tv, LucideUnlock as Unlock } from '@lucide/angular';
import { ClubBenefitText, Promotion, VipBenefitPatch, VIPsService } from '../../../core/api/generated';
import { request } from '../../../shared/utils/feedback';

export type BenefitKey = VipBenefitPatch['benefitKey'];
export interface Benefit { key: BenefitKey; label: string; icon: LucideIconInput; isAutomatic: boolean; hint: string }

/**
 * Todo item que muda com o plano ou que só assinantes têm precisa de uma linha aqui e em `BENEFIT_KEYS` da API.
 * `isAutomatic`: um bot ou um site aplica sozinho. Os demais são combinados que a equipe cumpre à mão. `label` vale até a API responder.
 */
export const BENEFITS: readonly Benefit[] = [
  { key: 'divulgacao', label: 'Divulgações', icon: Megaphone, isAutomatic: true, hint: 'As quantidades ficam em cada plano, na aba Planos.' },
  { key: 'acoesPromocionais', label: 'Sorteios especiais', icon: Gift, isAutomatic: true, hint: 'Participar das ações promocionais só para assinantes.' },
  { key: 'tagCustomizada', label: 'Tag personalizada nos grupos', icon: Tag, isAutomatic: true, hint: 'Escolher o próprio título com /tag. Só aparece junto com o de falar com o grupo fechado; sem este, o título é o padrão.' },
  { key: 'bypassSlowMode', label: 'Sem espera no modo lento', icon: Gauge, isAutomatic: false, hint: 'O Telegram dá isto junto com o cargo do grupo fechado, nos grupos sem tópicos. Desligar só este não muda nada no grupo.' },
  { key: 'falarGrupoFechado', label: 'Falar mesmo com o grupo fechado', icon: Unlock, isAutomatic: true, hint: 'É o cargo do Clubinho nos grupos. Sem ele, a pessoa fica sem cargo e sem título.' },
  { key: 'opinarDecisoes', label: 'Opinar em decisões da comunidade', icon: CheckSquare, isAutomatic: false, hint: 'Combinado com a equipe: nenhum bot confere.' },
  { key: 'votarBan', label: 'Votar em banimentos', icon: Ban, isAutomatic: true, hint: 'Pedir e votar no grupo do Clubinho.' },
  { key: 'publicarCombos', label: 'Publicar combos no Elementário', icon: Images, isAutomatic: true, hint: 'Sem ele, os combos já publicados saem do site.' },
  { key: 'capaJardim', label: 'Capa personalizada no Jardim', icon: Flower, isAutomatic: true, hint: 'O /addcapa do FortMe. Sem ele, volta a capa padrão, e a escolhida fica guardada.' },
  { key: 'receberCards', label: 'Skins do Clube no FortCards', icon: Cards, isAutomatic: true, hint: 'A quantidade por mês fica em cada plano, na aba Planos.' },
  { key: 'maisCards', label: 'Mais cards por pacotinho no FortCards', icon: Package, isAutomatic: true, hint: 'Os números ficam na aba Cards por pacotinho. Sem ele, valem os de quem não assina.' },
  { key: 'maisTrocas', label: 'Mais trocas no FortCards', icon: Repeat, isAutomatic: true, hint: 'Os números ficam na aba Limites de trocas. Sem ele, valem os de quem não assina.' },
  { key: 'cardsLive', label: 'Cards para dar na live da Twitch', icon: Tv, isAutomatic: true, hint: 'As quantidades ficam em cada plano, na aba Planos. Com zero nas duas, o plano não dá cards.' },
  { key: 'paginasAlbum', label: 'Páginas exclusivas nos álbuns do FortCards', icon: Book, isAutomatic: true, hint: 'As páginas ficam na aba Álbuns. Sem ele, elas aparecem borradas.' },
  { key: 'seloPerfil', label: 'Selo do plano no perfil dos sites', icon: Badge, isAutomatic: true, hint: 'A imagem ou o emoji fica em cada plano, na aba Planos.' },
];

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
