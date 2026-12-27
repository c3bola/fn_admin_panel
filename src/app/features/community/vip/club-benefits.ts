import { LucideBan as Ban, LucideCheckSquare as CheckSquare, LucideGauge as Gauge, LucideGift as Gift, LucideGalleryVerticalEnd as Cards, LucideIconInput, LucideImages as Images, LucideMegaphone as Megaphone, LucideTag as Tag, LucideUnlock as Unlock } from '@lucide/angular';
import { Promotion, VipBenefitPatch } from '../../../core/api/generated';

export type BenefitKey = VipBenefitPatch['benefitKey'];

/** `isAutomatic`: um bot aplica sozinho. Os demais são combinados que a equipe cumpre à mão. */
export const BENEFITS: { key: BenefitKey; label: string; icon: LucideIconInput; isAutomatic: boolean }[] = [
  { key: 'divulgacao', label: 'Divulgação', icon: Megaphone, isAutomatic: true },
  { key: 'votarBan', label: 'Votação de banimento', icon: Ban, isAutomatic: true },
  { key: 'acoesPromocionais', label: 'Sorteios exclusivos', icon: Gift, isAutomatic: true },
  { key: 'tagCustomizada', label: 'Tag personalizada', icon: Tag, isAutomatic: true },
  { key: 'publicarCombos', label: 'Publicar combos no Elementário', icon: Images, isAutomatic: true },
  { key: 'receberCards', label: 'Receber skins do Clube no FortCards', icon: Cards, isAutomatic: true },
  { key: 'bypassSlowMode', label: 'Sem modo lento', icon: Gauge, isAutomatic: false },
  { key: 'falarGrupoFechado', label: 'Falar com o grupo fechado', icon: Unlock, isAutomatic: false },
  { key: 'opinarDecisoes', label: 'Opinar em decisões', icon: CheckSquare, isAutomatic: false },
];

export const PROMOTION_STATUS: Record<Promotion['status'], string> = {
  reserved: 'Em andamento', in_review: 'Aguardando a equipe', publishing: 'Publicando', uncertain: 'Conferir no Telegram',
  consumed: 'Publicada', released: 'Não publicada', rejected: 'Recusada', expired: 'Prazo vencido',
};
