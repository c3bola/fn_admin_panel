import { FortcardsNotice, FortcardsNoticeInput, FortcardsNoticeKind, FortcardsNoticeRule } from '../../core/api/generated';

export const NOTICE_KINDS: Record<FortcardsNoticeKind, string> = { manual: 'Escritas pela equipe', trade: 'Troca aceita', wish: 'Lista de desejos', bonus: 'Bônus', quest: 'Missões novas', story: 'Álbum novo' };

export const NOTICE_RULES: Record<FortcardsNoticeRule['kind'], { label: string; hint: string }> = {
  trade: { label: 'Troca aceita', hint: 'Para quem publicou a oferta na vitrine, quando outra pessoa aceita.' },
  wish: { label: 'Card da lista de desejos', hint: 'Para quem tem o card na lista, quando ele entra para troca na vitrine. O mesmo card, da mesma pessoa, avisa no máximo uma vez por dia.' },
  bonus: { label: 'Bônus recebido', hint: 'Cupons, estrelas, V-Bucks e cards dados pela equipe, com o motivo que você escrever.' },
  quest: { label: 'Missões novas', hint: 'Para todos, cerca de 5 minutos depois de uma missão ficar ativa. As criadas em sequência saem num aviso só.' },
  story: { label: 'Álbum novo', hint: 'Para todos, quando um álbum é publicado e todas as páginas dele já foram desenhadas.' },
};

export const NOTICE_STATUS: Record<FortcardsNotice.StatusEnum, { label: string; style: string }> = {
  scheduled: { label: 'Agendada', style: 'bg-blue-500/15 text-blue-300' },
  sending: { label: 'Enviando', style: 'bg-amber-500/15 text-amber-300' },
  sent: { label: 'Enviada', style: 'bg-green-500/15 text-green-300' },
};

export const EMPTY_NOTICE: FortcardsNoticeInput = { title: '', body: '', link: '', audience: 'all', userId: null, toSite: true, toBot: false, sendAt: '' };

/** O que falta para poder enviar, ou `null`. `sendAt` vem de um `datetime-local`. */
export function noticeProblem(form: FortcardsNoticeInput, now = new Date()): string | null {
  if (!form.title.trim() || !form.body.trim()) return 'Escreva o título e a mensagem.';
  if (form.link?.trim() && !/^(\/(?![/\\])\S*|https:\/\/\S+)$/.test(form.link.trim())) return 'O link precisa começar com / (página do site) ou https://.';
  if (!form.toSite && !form.toBot) return 'Escolha onde avisar: no site, no bot ou nos dois.';
  if (form.audience === 'user' && !form.userId) return 'Escolha quem recebe.';
  if (form.sendAt && !(new Date(form.sendAt) > now)) return 'Escolha uma data futura.';
  return null;
}
