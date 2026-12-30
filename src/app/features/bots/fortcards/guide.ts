import { FortcardsGuideInput, FortcardsGuideSection } from '../../../core/api/generated';

/** Os mesmos limites da API (`fortcards.guide.ts`). */
export const MAX_SECTIONS = 20;
export const MAX_ITEMS = 12;

/** O que o site desenha sozinho em cada parte fixa, para quem edita saber o que o texto acompanha. */
export const PART_HINTS: Record<string, string> = {
  pacotinhos: 'Ao lado do texto fica o treino do pacotinho, com as chances do cupom.',
  moedas: 'Embaixo entram as três moedas, com o nome, a figura e a descrição da página Moedas.',
  evolucao: 'Embaixo fica o treino da evolução. Some do site quando a evolução está desligada em Ajustes.',
  trocas: 'Ao lado do texto fica o treino da troca.',
  chances: 'Ao lado do texto fica a tabela com as chances de quem não assina o Clubinho.',
  mais: 'Cada item vira um cartão com imagem, link e comando.',
  'jogo-limpo': 'Cada item vira uma lista: uma linha do texto para cada regra.',
};

const LINK = /^(\/(?!\/)[A-Za-z0-9/_-]*|https:\/\/\S+)$/;

/** O que impede de salvar, ou `null`. */
export function guideError({ heading, sections }: FortcardsGuideInput, known: readonly string[]): string | null {
  if (!heading.trim()) return 'Escreva o título da página.';
  for (const section of sections) {
    if (!section.heading.trim()) return 'Cada parte precisa de um título.';
    const name = section.heading.trim();
    if (section.items.some(({ title }) => !title.trim())) return `Em “${name}”, cada item precisa de um título.`;
    if (section.items.some(({ link }) => link && !LINK.test(link))) return `Em “${name}”, use um link como /loja ou https://...`;
    const wrong = [section.heading, section.text, ...section.items.flatMap(({ title, text }) => [title, text])].flatMap((text) => [...text.matchAll(/{{(\w*)}}/g)].map((match) => match[1])).find((tag) => !known.includes(tag));
    if (wrong !== undefined) return `Em “${name}”, a variável {{${wrong}}} não existe.`;
  }
  return null;
}

/** Endereço novo, que não repete o de nenhuma parte. */
export function newSection(sections: readonly FortcardsGuideSection[]): FortcardsGuideSection {
  let number = 1;
  while (sections.some(({ id }) => id === `extra-${number}`)) number += 1;
  return { id: `extra-${number}`, isVisible: true, heading: 'Nova parte', text: '', items: [] };
}

/** O texto como fica no site, com os valores de agora. */
export const withValues = (text: string, variables: readonly { tag: string; value: string }[]) =>
  text.replace(/{{(\w+)}}/g, (tag, name: string) => variables.find((item) => item.tag === name)?.value ?? tag);
