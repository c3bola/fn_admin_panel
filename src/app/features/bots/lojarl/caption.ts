import { LojarlCaptionVariable } from '../../../core/api/generated';

/** Como a API: sem a variável da fonte, o link entra no fim. */
export const fullCaption = (caption: string): string => caption.includes('{{source}}') ? caption : `${caption}\n\n📊 {{source}}`;

/** Mensagem do código de apoiador deste bot, vazia quando está desligada. */
export const supportText = (variables: LojarlCaptionVariable[]): string => variables.find(({ name }) => name === 'support')?.sample ?? '';
