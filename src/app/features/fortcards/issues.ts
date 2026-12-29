import { FortcardsIssue, FortcardsIssueCard, FortcardsIssueKind, FortcardsIssueStatus, FortcardsMergeSide } from '../../core/api/generated';

interface KindInfo { value: FortcardsIssueKind; label: string; hint: string; /** O que o botão de corrigir faz; nulo quando não há o que corrigir. */ apply: string | null; confirm: string }

export const KINDS: KindInfo[] = [
  { value: 'merge', label: 'Coleção de outra conta', apply: 'Entregar os cards', confirm: 'Os cards escolhidos entram no álbum da pessoa.',
    hint: 'A pessoa ligou uma segunda conta do Google. Os cards, as moedas e as evoluções dela não foram somados: podem ser um engano de login ou uma forma de ganhar cards sem fim. A entrega devolve os cards; moedas e evoluções, só pelo bônus em Jogadores.' },
  { value: 'overspent', label: 'Gastou mais do que tinha', apply: 'Retirar e acertar', confirm: 'Os cards escolhidos saem do álbum e o extrato volta a bater com o saldo.',
    hint: 'O extrato mostra mais moedas gastas do que recebidas. Os cards listados são os últimos que saíram com elas. Se houve uma união de contas, o mais comum é o bônus de boas-vindas ter sido gasto nas duas: compare os números antes de decidir, porque isso não prova má-fé.' },
  { value: 'balance', label: 'Saldo menor que o extrato', apply: 'Devolver a diferença', confirm: 'O saldo da pessoa sobe até o valor do extrato.', hint: 'A pessoa recebeu moedas que não estão no saldo.' },
  { value: 'extra', label: 'Cards sem origem', apply: 'Retirar os cards', confirm: 'Os cards escolhidos saem do álbum da pessoa.', hint: 'Há cópias no álbum que nenhum pacotinho, compra, troca ou entrega explica.' },
  { value: 'missing', label: 'Cards que faltam', apply: 'Entregar os cards', confirm: 'Os cards escolhidos voltam para o álbum da pessoa.', hint: 'O histórico diz que a pessoa recebeu estas cópias, mas elas não estão no álbum.' },
  { value: 'trades', label: 'Trocas repetidas', apply: null, confirm: '', hint: 'As mesmas duas pessoas trocaram os mesmos cards várias vezes em 30 dias. Elas já não pagam missão mais de uma vez; aqui é só um aviso.' },
];
export const infoOf = (kind: FortcardsIssueKind) => KINDS.find((item) => item.value === kind)!;

export const STATUSES: { value: FortcardsIssueStatus; label: string }[] = [
  { value: 'open', label: 'Esperando decisão' }, { value: 'applied', label: 'Corrigidas' }, { value: 'ignored', label: 'Ignoradas' }, { value: 'gone', label: 'Resolvidas sozinhas' }];

const COIN_NAMES: Record<FortcardsIssue.CoinEnum, [string, string]> = { coupon: ['cupom', 'cupons'], star: ['estrela', 'estrelas'], vbuck: ['V-Buck', 'V-Bucks'] };

/** `3 cópias`, `2 cupons` ou `4 trocas`, conforme o tipo. */
export function amountText({ kind, coin, amount }: Pick<FortcardsIssue, 'kind' | 'coin' | 'amount'>): string {
  const [one, many] = kind === 'trades' ? ['troca', 'trocas'] : coin ? COIN_NAMES[coin] : ['cópia', 'cópias'];
  return `${amount.toLocaleString('pt-BR')} ${amount === 1 ? one : many}`;
}

/** O antes e o depois da união de contas, uma linha por número. */
export function mergeRows({ from, into, after }: NonNullable<FortcardsIssue['merge']>) {
  const rows: [string, keyof FortcardsMergeSide][] = [['Cards diferentes', 'cards'], ['Cópias', 'copies'], ['Evoluções', 'styles'], ['Cupons', 'coupons'], ['Estrelas', 'stars'], ['V-Bucks', 'vbucks'], ['Missões feitas', 'quests']];
  const text = (side: FortcardsMergeSide | null | undefined, key: keyof FortcardsMergeSide) => side ? side[key].toLocaleString('pt-BR') : '—';
  return rows.map(([label, key]) => ({ label, from: text(from, key), into: text(into, key), after: text(after, key) }));
}

/** Os cards em que a equipe quer mexer, sempre entre zero e o que o item aponta. */
export function chosenCards(cards: FortcardsIssueCard[], amounts: ReadonlyMap<number, number>) {
  return cards.map(({ cardId, amount }) => ({ cardId, amount: Math.max(0, Math.min(amount, Math.trunc(amounts.get(cardId) ?? amount) || 0)) })).filter(({ amount }) => amount > 0);
}
