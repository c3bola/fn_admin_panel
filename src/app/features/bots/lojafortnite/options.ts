import { LojafortniteSettings } from '../../../core/api/generated';

export const FILE_MODES: { value: LojafortniteSettings.FileModeEnum; label: string; hint: string }[] = [
  { value: 'off', label: 'Não enviar', hint: 'Só as imagens, com a compressão do Telegram.' },
  { value: 'message', label: 'Em nova mensagem', hint: 'As mesmas imagens como arquivo, sem perda de qualidade, em resposta à postagem.' },
  { value: 'comment', label: 'Nos comentários do canal', hint: 'Vai para o grupo de discussão, como comentário da postagem. O bot precisa ser administrador do canal e desse grupo; nos grupos comuns, vira uma nova mensagem.' },
];

export const percent = (value: number): string => `${(value * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
/** "2026-12-29" em "29/12/2026". */
export const brDate = (value: string): string => value.split('-').reverse().join('/');
