import { GameSecretAttempt, GameGroup, GameGroupSchedule, GameAnimation, GameAssetSlot, GameCharacterSettings, GameCharacterUnlock, GameConfig, GameDetailsSupporterCodesInner, GameEasyRules, GameEffects, GameLayer, GameLayoutSlot, GameOffset, GamePrizeKey, GameDetails, GameInput, GameReading, GameReplay, GameReviewItem, GameRewardSettings, GameRules, GameRulesSettings, GameRun, GameRunStatus, GameSprite, GameSupporterSettings, GameTextSlot } from '../../core/api/generated';

type NumberKey = Exclude<keyof GameRulesSettings, 'elementals'>;
export interface Control { key: NumberKey; group: string; label: string; hint: string; min: number; max: number; step: number; unit: string }
/** Os limites são os do contrato. */
export const CONTROLS: Control[] = [
  { key: 'stageMetres', group: 'Fases', label: 'Tamanho da fase', hint: 'A cada tantos metros um portal troca o cenário, os perigos e a mecânica. Com 200, a primeira volta pelos cinco cenários tem 1.000 metros. Para ver portais com mais frequência, diminua.', min: 60, max: 1000, step: 10, unit: 'm' },
  { key: 'stageBonus', group: 'Fases', label: 'Placar por fase nova', hint: 'Ganho ao atravessar o portal.', min: 0, max: 1000, step: 1, unit: '' },
  { key: 'stageBonusStep', group: 'Fases', label: 'A mais em cada portal', hint: 'Quanto cada portal vale além do anterior, para quem vai longe. Em zero, todos valem o mesmo.', min: 0, max: 1000, step: 1, unit: '' },
  { key: 'stageBonusMax', group: 'Fases', label: 'Máximo de um portal', hint: 'O valor para de crescer aqui, antes do multiplicador.', min: 0, max: 10000, step: 5, unit: '' },
  { key: 'difficulty', group: 'Fases', label: 'Quanto a pista aperta', hint: 'De uma fase para a outra: buracos, obstáculos e trechos difíceis. Em zero, todas são como a primeira.', min: 0, max: 300, step: 10, unit: '%' },
  { key: 'speedGrowth', group: 'Fases', label: 'Velocidade a mais por fase', hint: 'Depois da velocidade máxima, para a corrida nunca parar de apertar. Soma até 35%.', min: 0, max: 20, step: 0.5, unit: '%' },
  { key: 'playerSize', group: 'Personagem', label: 'Tamanho', hint: 'De todos os personagens: muda o desenho, o que machuca e o que ele alcança. Para mudar só o desenho de um, use o tamanho dele em Personagens.', min: 75, max: 130, step: 1, unit: '%' },
  { key: 'startSpeed', group: 'Velocidade', label: 'Velocidade no começo', hint: 'A do original é 330.', min: 200, max: 700, step: 10, unit: 'px/s' },
  { key: 'maxSpeed', group: 'Velocidade', label: 'Velocidade máxima', hint: 'Acima de 750 fica difícil enxergar o próximo buraco no celular.', min: 200, max: 1000, step: 10, unit: 'px/s' },
  { key: 'secondsToMax', group: 'Velocidade', label: 'Tempo até a velocidade máxima', hint: 'Quanto menor, mais rápido o jogo aperta.', min: 10, max: 900, step: 10, unit: 's' },
  { key: 'jumpHeight', group: 'Pista', label: 'Altura do pulo', hint: 'O corpo que bate nas coisas tem 130 px. Os obstáculos nunca ficam maiores do que este pulo passa.', min: 110, max: 220, step: 5, unit: 'px' },
  { key: 'gapSize', group: 'Pista', label: 'Tamanho dos buracos', hint: 'O espaço entre as plataformas. Nunca passa do que um pulo simples alcança.', min: 40, max: 160, step: 5, unit: '%' },
  { key: 'hazardRate', group: 'Pista', label: 'Obstáculos', hint: 'Chance de cada espaço livre receber um.', min: 0, max: 100, step: 1, unit: '%' },
  { key: 'hazardSize', group: 'Obstáculos', label: 'Tamanho', hint: 'Muda o desenho e o que machuca. 100% é o tamanho antigo. Cada um para de crescer no maior tamanho que um pulo simples ainda passa: para irem além, aumente a altura do pulo.', min: 60, max: 250, step: 5, unit: '%' },
  { key: 'airHeight', group: 'Obstáculos', label: 'Altura do que fica no alto', hint: 'O espaço livre embaixo dele. O personagem aparece com cerca de 165 px: abaixo disso, a cabeça passa pelo desenho.', min: 140, max: 260, step: 5, unit: 'px' },
  { key: 'barRate', group: 'Deslize', label: 'Barras na pista', hint: 'As que ficam na altura do peito e pedem o deslize, ou o pulo duplo. Aparecem a partir da segunda fase. Em zero, nenhuma.', min: 0, max: 400, step: 10, unit: '%' },
  { key: 'dashSeconds', group: 'Deslize', label: 'Duração', hint: 'Em zero, o botão e as barras saem do jogo. Embaixo de uma barra ele dura até ela passar.', min: 0, max: 2, step: 0.05, unit: 's' },
  { key: 'dashPower', group: 'Deslize', label: 'Impulso', hint: 'Quanto acelera enquanto desliza.', min: 0, max: 60, step: 5, unit: '%' },
  { key: 'dashWait', group: 'Deslize', label: 'Espera até o próximo', hint: 'O anel do botão mostra quanto falta.', min: 0, max: 10, step: 0.1, unit: 's' },
  { key: 'coinRate', group: 'Pista', label: 'Moedas', hint: 'Chance de cada plataforma receber moedas.', min: 0, max: 100, step: 5, unit: '%' },
  { key: 'coinPoints', group: 'Placar', label: 'Placar por moeda', hint: 'As moedas da corrida só contam no placar.', min: 0, max: 100, step: 1, unit: '' },
  { key: 'pointsPerMetre', group: 'Placar', label: 'Placar por metro', hint: '', min: 0, max: 20, step: 0.1, unit: '' },
  { key: 'comboMax', group: 'Sequência e estilo', label: 'Sequência máxima', hint: 'Quem pega coisas em seguida multiplica o que coleta até este número. Em 1, não há sequência.', min: 1, max: 10, step: 1, unit: '×' },
  { key: 'multiplierMax', group: 'Sequência e estilo', label: 'Teto do multiplicador', hint: 'A sequência e os elementais que multiplicam, juntos, nunca passam deste número.', min: 1, max: 60, step: 1, unit: '×' },
  { key: 'distanceMax', group: 'Sequência e estilo', label: 'Teto do caminho', hint: 'Até quanto o Embananado e a Rocha do Vazio multiplicam os metros e os portais. A sequência não conta aqui.', min: 1, max: 60, step: 1, unit: '×' },
  { key: 'bananaPower', group: 'Sequência e estilo', label: 'Embananado', hint: 'Quanto ele multiplica o placar enquanto dura. Em 1, não multiplica.', min: 1, max: 10, step: 0.5, unit: '×' },
  { key: 'rochaPower', group: 'Sequência e estilo', label: 'Rocha do Vazio', hint: 'O mesmo. Com os dois ao mesmo tempo, um multiplica o outro, até os tetos.', min: 1, max: 10, step: 0.5, unit: '×' },
  { key: 'comboStep', group: 'Sequência e estilo', label: 'Coisas por nível da sequência', hint: 'Quantas moedas seguidas sobem um nível.', min: 2, max: 100, step: 1, unit: '' },
  { key: 'chainLetter', group: 'Sequência e estilo', label: 'Uma letra conta por', hint: 'Na sequência, em moedas.', min: 0, max: 100, step: 1, unit: '' },
  { key: 'chainElemental', group: 'Sequência e estilo', label: 'Um elemental conta por', hint: 'Na sequência, em moedas.', min: 0, max: 100, step: 1, unit: '' },
  { key: 'chainClose', group: 'Sequência e estilo', label: 'Passar raspando conta por', hint: 'Na sequência, em moedas.', min: 0, max: 100, step: 1, unit: '' },
  { key: 'comboSeconds', group: 'Sequência e estilo', label: 'Tempo para continuar', hint: 'Sem pegar nada por este tempo, a sequência cai um nível.', min: 1, max: 20, step: 0.5, unit: 's' },
  { key: 'closeCall', group: 'Sequência e estilo', label: 'Placar por passar raspando', hint: 'Pular um obstáculo por pouco. Em zero, não conta.', min: 0, max: 200, step: 1, unit: '' },
  { key: 'burnPoints', group: 'Sequência e estilo', label: 'Placar por atravessar um obstáculo', hint: 'Com um elemental que destrói o que está no caminho. Em zero, não conta.', min: 0, max: 100, step: 1, unit: '' },
  { key: 'letterEvery', group: 'Palavra FORTCARDS', label: 'Distância entre as letras', hint: 'As letras vêm na ordem, e a que passou volta mais à frente. Em zero, elas não aparecem.', min: 0, max: 200, step: 1, unit: 'm' },
  { key: 'letterPoints', group: 'Palavra FORTCARDS', label: 'Placar por letra', hint: '', min: 0, max: 200, step: 1, unit: '' },
  { key: 'wordBonus', group: 'Palavra FORTCARDS', label: 'Placar por completar', hint: '', min: 0, max: 3000, step: 5, unit: '' },
  { key: 'letterGrowth', group: 'Palavra FORTCARDS', label: 'Mais longe a cada palavra', hint: 'Depois de cada palavra completa, a distância entre as letras cresce este tanto, até a quarta. Com 18 m e 50%: 18, 27, 40 e 60 metros.', min: 0, max: 200, step: 5, unit: '%' },
  { key: 'rideSeconds', group: 'Palavra FORTCARDS', label: 'Duração do voo', hint: 'Entre completar a palavra e cair em outra corrida. A pessoa sobe e desce com o toque, e nada do voo vale placar.', min: 1.5, max: 12, step: 0.5, unit: 's' },
  { key: 'rivalSeconds', group: 'Invasão', label: 'Tempo do rival na pista', hint: 'Quantos segundos o rival ainda corre depois do encontro, até cair onde caiu de verdade. Quanto menor, mais fácil vencer. Em zero, não há invasão, e a palavra só dá o placar. Só acontece em corridas de verdade, não na prévia.', min: 0, max: 45, step: 1, unit: 's' },
  { key: 'trainingRivals', group: 'Invasão', label: 'Corridas de treino', hint: 'Corridas feitas pelo sistema, que aparecem com o nome Treino, para haver rival enquanto há poucas gravações de pessoas. As pessoas sempre vêm antes. Em zero, só pessoas.', min: 0, max: 5, step: 1, unit: '' },
  { key: 'overtakeBonus', group: 'Invasão', label: 'Placar por ultrapassar', hint: 'Só na primeira vez em cada invasão. Nada multiplica.', min: 0, max: 3000, step: 1, unit: '' },
  { key: 'invasionBonus', group: 'Invasão', label: 'Placar por vencer', hint: 'Para quem continua de pé quando o rival cai. Nada multiplica.', min: 0, max: 3000, step: 5, unit: '' },
  { key: 'entryReach', group: 'Invasão', label: 'Maior salto na pista', hint: 'O rival pode estar até tantos metros à frente ou atrás. Os metros pulados não contam como corridos.', min: 100, max: 2000, step: 50, unit: 'm' },
  { key: 'entryRate', group: 'Invasão', label: 'Bônus por cair à frente', hint: 'Parte dos metros pulados que vira placar. Quem cai atrás não perde nada.', min: 0, max: 100, step: 5, unit: '%' },
  { key: 'entryMax', group: 'Invasão', label: 'Limite do bônus por invasão', hint: 'Com 10% e 20, quem pula de 300 para 800 metros ganha 20, e de 300 para 400, 10.', min: 0, max: 3000, step: 5, unit: '' },
  { key: 'entryTotal', group: 'Invasão', label: 'Limite do bônus por corrida', hint: 'Soma de todas as invasões da mesma corrida.', min: 0, max: 6000, step: 5, unit: '' },
  { key: 'countSeconds', group: 'Invasão', label: 'Duração de cada número', hint: 'Do 3, 2, 1 do encontro.', min: 0.3, max: 3, step: 0.05, unit: 's' },
  { key: 'arenaSpeed', group: 'Invasão', label: 'Velocidade na contagem', hint: 'Os dois correm devagar até o Já!, em relação à velocidade normal.', min: 10, max: 100, step: 5, unit: '%' },
  { key: 'gearEvery', group: 'Itens de velocidade', label: 'Distância entre os itens', hint: 'Um acelera e pede um pulo; o próximo atrasa e fica no caminho. São eles que fazem um passar o outro. Em zero, não aparecem.', min: 0, max: 1000, step: 5, unit: 'm' },
  { key: 'gearPower', group: 'Itens de velocidade', label: 'Força', hint: 'Quanto cada um muda a velocidade. Acima de 15%, o que atrasa pode pedir o pulo duplo em buracos largos.', min: 0, max: 30, step: 1, unit: '%' },
  { key: 'gearSeconds', group: 'Itens de velocidade', label: 'Duração', hint: '', min: 0, max: 20, step: 0.5, unit: 's' },
  { key: 'climbGates', group: 'Segredo', label: 'Portais seguidos', hint: 'Quantos portais a pessoa precisa atravessar no ar e deslizando, um atrás do outro, para começar a subir até o personagem secreto. Errar um recomeça a conta. Em zero, ninguém sobe. No treino a subida nunca acontece.', min: 0, max: 10, step: 1, unit: '' },
  { key: 'climbSpeed', group: 'Segredo', label: 'Velocidade da subida', hint: 'Os metros daqui são de altura: nada da subida vale placar nem distância.', min: 4, max: 20, step: 0.5, unit: 'm/s' },
  { key: 'climbRush', group: 'Segredo', label: 'Pressa até ele aparecer', hint: 'Sem nada para desviar, o começo pode passar mais rápido. 100% é a velocidade normal.', min: 100, max: 400, step: 10, unit: '%' },
  { key: 'climbMeet', group: 'Segredo', label: 'Ele aparece', hint: '', min: 20, max: 500, step: 5, unit: 'm' },
  { key: 'climbThrow', group: 'Segredo', label: 'Ele começa a jogar coisas', hint: 'O que cai são os perigos da pista, e encostar em um elimina. Escudo e poderes não protegem.', min: 25, max: 600, step: 5, unit: 'm' },
  { key: 'climbLeave', group: 'Segredo', label: 'Ele foge', hint: '', min: 30, max: 900, step: 5, unit: 'm' },
  { key: 'climbMetres', group: 'Segredo', label: 'Altura do fim', hint: 'Pelo menos 10 metros depois de ele fugir.', min: 50, max: 1000, step: 10, unit: 'm' },
  { key: 'climbEvery', group: 'Segredo', label: 'Tempo entre uma coisa e outra', hint: 'Se for curto demais para dar tempo de desviar, o jogo espera o necessário.', min: 0.4, max: 5, step: 0.1, unit: 's' },
  { key: 'climbFall', group: 'Segredo', label: 'Velocidade do que cai', hint: 'Mais rápido dá menos tempo de ver, e cabem mais coisas no caminho.', min: 2, max: 9, step: 0.5, unit: 'm/s' },
  { key: 'climbSide', group: 'Segredo', label: 'Velocidade para os lados', hint: 'Segurar leva para a direita, e soltar, para a esquerda.', min: 4, max: 14, step: 0.5, unit: 'm/s' },
  { key: 'elementalEvery', group: 'Pista', label: 'Tempo entre elementais', hint: 'Em média.', min: 2, max: 60, step: 1, unit: 's' },
];
/** O que multiplica: `all`, a sequência e os elementais até o teto; `power`, só o Embananado (×2) e a Rocha (×3); `combo`, só a sequência. */
export interface ScoreSource { key: NumberKey; label: string; hint: string; step: number; by: 'all' | 'power' | 'combo' | null }
/** Tudo o que soma no placar, na ordem da Central de pontos. Os elementais vêm depois. Uma regra nova de placar entra aqui. */
export const SCORE_SOURCES: ScoreSource[] = [
  { key: 'pointsPerMetre', label: 'Metro corrido', hint: 'Os metros pulados no voo e na invasão não contam.', step: 0.1, by: 'power' },
  { key: 'coinPoints', label: 'Moeda', hint: 'As moedas da corrida só contam no placar.', step: 1, by: 'all' },
  { key: 'letterPoints', label: 'Letra de FORTCARDS', hint: 'São nove em cada palavra.', step: 1, by: 'all' },
  { key: 'wordBonus', label: 'Palavra completa', hint: 'Nada multiplica.', step: 1, by: null },
  { key: 'stageBonus', label: 'Primeiro portal', hint: 'Os seguintes valem mais: veja “A mais em cada portal”, abaixo.', step: 1, by: 'power' },
  { key: 'closeCall', label: 'Passar raspando', hint: 'Pular um obstáculo por pouco.', step: 1, by: 'combo' },
  { key: 'burnPoints', label: 'Atravessar um obstáculo', hint: 'Com um elemental que destrói o que está no caminho.', step: 1, by: 'all' },
  { key: 'overtakeBonus', label: 'Ultrapassar o rival', hint: 'Uma vez por invasão. Nada multiplica.', step: 1, by: null },
  { key: 'invasionBonus', label: 'Vencer a invasão', hint: 'O rival cai primeiro. Nada multiplica.', step: 1, by: null },
];
/** O que limita ou multiplica o placar. */
export const SCORE_LIMITS: NumberKey[] = ['multiplierMax', 'distanceMax', 'bananaPower', 'rochaPower', 'stageBonusStep', 'stageBonusMax', 'comboMax', 'comboStep', 'comboSeconds', 'chainLetter', 'chainElemental', 'chainClose', 'entryRate', 'entryMax', 'entryTotal'];
export const SCORE_KEYS: NumberKey[] = [...SCORE_SOURCES.map(({ key }) => key), ...SCORE_LIMITS];
/** O máximo que uma coisa vale, com tudo o que a multiplica. */
export function mostOf(value: number, by: ScoreSource['by'], { comboMax = 4, multiplierMax = 6, distanceMax = Infinity, bananaPower = 2, rochaPower = 3 }: Pick<GameRulesSettings, 'comboMax' | 'multiplierMax' | 'distanceMax' | 'bananaPower' | 'rochaPower'>): number {
  const powers = bananaPower * rochaPower;
  return value * (by === 'all' ? Math.min(multiplierMax, powers * comboMax) : by === 'power' ? Math.min(distanceMax, powers) : by === 'combo' ? comboMax : 1);
}
/** Mais de 30 corridas no máximo para chegar ao limite do dia é o mesmo que não ter limite. */
export const hasDailyLimit = ({ maxPointsPerDay, maxPointsPerRun }: Pick<GameRewardSettings, 'maxPointsPerDay' | 'maxPointsPerRun'>): boolean => maxPointsPerDay <= Math.max(1, maxPointsPerRun) * 30;

/** Onde e em que aparelho a corrida foi jogada. */
export function platformOf({ origin, device }: Pick<GameRun, 'origin' | 'device'>): { label: string } {
  const place = origin === 'site' ? 'no site' : 'no Telegram';
  if (device === 'mobile') return { label: `No celular, ${place}` };
  return device === 'desktop' ? { label: `No computador, ${place}` } : { label: `Aparelho não registrado, ${place}` };
}
/** Como a tela estava. Num computador ela é sempre deitada, e isso não diz nada. Deitado, o celular mostra mais da pista. */
export function orientationOf({ orientation, device }: Pick<GameRun, 'orientation' | 'device'>): { label: string; isOdd: boolean } | null {
  if (device === 'desktop') return null;
  if (!orientation) return { label: 'Posição da tela não registrada', isOdd: false };
  return { portrait: { label: 'Celular em pé', isOdd: false }, landscape: { label: 'Celular deitado', isOdd: true }, mixed: { label: 'Celular virado no meio da corrida', isOdd: true } }[orientation];
}
type EasyKey = keyof GameEasyRules;
const EASY_KEYS: EasyKey[] = ['startSpeed', 'maxSpeed', 'secondsToMax', 'speedGrowth', 'difficulty', 'jumpHeight', 'gapSize', 'hazardRate', 'hazardSize', 'barRate', 'coinRate', 'elementalEvery', 'letterEvery', 'gearEvery'];
/** Os números que o modo fácil tem à parte, com os nomes e os limites de Corrida e fases. */
export const EASY_CONTROLS = EASY_KEYS.map((key) => CONTROLS.find((control) => control.key === key) as Control & { key: EasyKey }).map((control) => control.key === 'hazardSize' ? { ...control, label: 'Tamanho dos obstáculos' } : control);
/** IDs e @usuários separados por vírgula, espaço ou linha, sem repetir. */
export const peopleIn = (text: string): string[] => [...new Set(text.split(/[\s,;]+/).filter(Boolean))];
/** Como a pessoa consegue um personagem. */
export const UNLOCKS: { value: GameCharacterUnlock; label: string }[] = [{ value: 'free', label: 'Grátis' }, { value: 'total', label: 'Ao juntar pontos' }, { value: 'price', label: 'Comprado com pontos' }];
/** Só um personagem pode ser o segredo. */
export const SECRET_UNLOCK: (typeof UNLOCKS)[number] = { value: 'secret', label: 'Segredo da corrida' };
export const hasPrice = (unlock: GameCharacterUnlock): boolean => unlock === 'total' || unlock === 'price';
/** O movimento do personagem nos menus. */
export const ANIMATIONS: { value: GameAnimation; label: string }[] = [
  { value: 'run', label: 'Correndo' }, { value: 'jump', label: 'Pulando' }, { value: 'idle', label: 'Parado' }, { value: 'spin', label: 'Pirueta' }, { value: 'celebrate', label: 'Comemorando' }, { value: 'dash', label: 'Turbo' },
];
type Switch = { [Key in keyof GameEffects]-?: NonNullable<GameEffects[Key]> extends boolean ? Key : never }[keyof GameEffects];
export const EFFECT_LEVELS: { key: Exclude<keyof GameEffects, Switch>; label: string; hint: string }[] = [
  { key: 'motion', label: 'Movimento do fundo e da câmera', hint: 'O vaivém das camadas, das letras e dos elementais, o fundo que sobe e desce a cada pulo e a câmera que se afasta. Diminua se alguém ficar tonto. A velocidade de cada camada fica em Cenários.' },
  { key: 'particles', label: 'Partículas', hint: 'Faíscas, folhas, neve e poeira.' }, { key: 'shake', label: 'Tremor da tela', hint: 'Ao bater, queimar um obstáculo e perder o escudo.' }, { key: 'flash', label: 'Clarão', hint: 'Ao pegar algo, trocar de fase e cair. Um clarão forte incomoda algumas pessoas.' },
];
export const EFFECT_SWITCHES: { key: Switch; label: string; hint: string }[] = [
  { key: 'parachute', label: 'Chegada de paraquedas', hint: 'O personagem desce durante a contagem do começo. Desligado, os paraquedas também somem do menu do jogo.' },
  { key: 'bursts', label: 'Animação ao pegar um elemental', hint: 'Cada um tem a sua, em tela cheia, atrás das plataformas. Dá para trocar por uma sua em Imagens e sons.' },
  { key: 'trails', label: 'Rastro', hint: 'Atrás do personagem com um poder ou no turbo.' }, { key: 'speedLines', label: 'Riscos de velocidade', hint: 'Aparecem conforme a corrida acelera.' },
  { key: 'confetti', label: 'Papel picado', hint: 'No recorde, no prêmio e no personagem novo.' }, { key: 'vibration', label: 'Vibração do celular', hint: 'O iPhone não deixa sites vibrarem.' },
];
/** `cupons`, `estrelas` ou o card, com os nomes que as moedas têm no FortCards. */
export const prizeName = (key: GamePrizeKey, coins: Record<string, string>): string => key === 'card' ? 'Card' : coins[key];
/** O que o BotFather aceita como nome curto. */
const SHORT_NAME = /^[A-Za-z0-9_]{3,30}$/;
export const RUN_STATUS: Record<GameRunStatus, { label: string; badge: string }> = {
  review: { label: 'Esperando você', badge: 'bg-amber-500/10 text-amber-400' }, rejected: { label: 'Recusada', badge: 'bg-red-500/10 text-red-400' }, approved: { label: 'Aprovada', badge: 'bg-green-500/10 text-green-400' },
};
/** Prova é o que não pode ter acontecido; suspeita pode ter explicação. */
export const REASONS: Record<GameReviewItem['reason'], { label: string; isProof: boolean }> = {
  score: { label: 'Placar alterado', isProof: true }, desync: { label: 'Partida impossível', isProof: true }, speed: { label: 'Jogo acelerado', isProof: true }, history: { label: 'Voltou no tempo', isProof: true },
  robotic: { label: 'Parece um robô', isProof: false }, slow: { label: 'Câmera lenta', isProof: false }, pauses: { label: 'Pausas demais', isProof: false }, gaps: { label: 'Sem acompanhamento', isProof: false }, high: { label: 'Placar muito alto', isProof: false },
};

export const inputOf = ({ title, description, imageUrl, isEnabled, isOnSite, config, defaults, bots }: GameDetails): GameInput => ({ title, description, imageUrl: imageUrl === defaults.imageUrl ? null : imageUrl, isEnabled, isOnSite, config,
  telegram: Object.fromEntries(bots.flatMap(({ id, shortName }) => shortName ? [[id, shortName]] : [])) });

/** Chance de cada elemental, em %, na mesma ordem. */
export function chances(config: GameConfig): number[] {
  const total = config.rules.elementals.reduce((sum, { weight }) => sum + weight, 0);
  return config.rules.elementals.map(({ weight }) => total ? Math.round(weight / total * 1000) / 10 : 0);
}

/** O que impede de salvar, ou nulo. As regras finas são da API. */
export function gameProblem({ title, config, telegram }: GameInput): string | null {
  const { rules, characters, tracks, prizes, shop, rewards, assets, supporters, gliders, scenes } = config;
  if (!title.trim()) return 'Dê um título ao jogo.';
  for (const { key, label, min } of CONTROLS) if (rules[key] !== undefined && !(rules[key]! >= min)) return `${label}: use um número a partir de ${min}.`;
  if (rules.maxSpeed < rules.startSpeed) return 'A velocidade máxima não pode ser menor que a do começo.';
  if (config.easy && config.easy.rules.maxSpeed < config.easy.rules.startSpeed) return 'No modo fácil, a velocidade máxima não pode ser menor que a do começo.';
  if (rules.elementals.some(({ name }) => !name.trim()) || characters.some(({ name }) => !name.trim())) return 'Todo elemental e personagem precisa de um nome.';
  if (tracks.some(({ name }) => !name.trim())) return 'Toda música precisa de um nome.';
  if (!characters.some(({ isEnabled }) => isEnabled)) return 'Deixe pelo menos um personagem ligado.';
  if (!characters.some(({ isEnabled, unlock }) => isEnabled && unlock === 'free')) return 'Deixe pelo menos um personagem ligado e grátis: é com ele que todos começam.';
  if (characters.filter(({ unlock }) => unlock === 'secret').length > 1) return 'Só um personagem pode ser o segredo da corrida.';
  const { climbMeet = 100, climbThrow = 110, climbLeave = 180, climbMetres = 200 } = rules;
  if (!(climbMeet < climbThrow && climbThrow < climbLeave && climbLeave + 10 <= climbMetres)) return 'Em Corrida, no Segredo, ele aparece, começa a jogar, foge e a subida acaba, nesta ordem, com pelo menos 10 metros entre a fuga e o fim.';
  if (characters.some(({ unlock, amount }) => hasPrice(unlock) && !(amount >= 1))) return 'Diga quantos pontos cada personagem bloqueado pede.';
  if (tracks.some(({ unlock, amount }) => unlock !== 'free' && !(amount >= 1))) return 'Diga quantos pontos cada música bloqueada pede.';
  const noSheet = characters.find(({ key }) => isOwnKey(key) && !assets[`players/${key}`]);
  if (noSheet) return `Envie a folha de animação de ${noSheet.name}, em Personagens.`;
  const noFile = tracks.find(({ key }) => !assets[`music/${key}`]);
  if (noFile) return `Envie o arquivo da música ${noFile.name}, em Músicas.`;
  if (gliders?.some(({ name, unlock, amount }) => !name.trim() || (unlock !== 'free' && !(amount >= 1)))) return 'Todo paraquedas precisa de um nome, e os bloqueados, de quantos pontos pedem.';
  const noImage = gliders?.find(({ key }) => !assets[`gliders/${key}`]);
  if (noImage) return `Envie a imagem de ${noImage.name}, em Paraquedas.`;
  if (Object.values(scenes ?? {}).flat().some(({ name }) => !name.trim())) return 'Toda camada do fundo precisa de um nome, em Cenários.';
  if (prizes.items.some(({ chance, amount, perDay }) => !(chance >= 0 && chance <= 100 && amount >= 1 && perDay >= 1))) return 'Nos prêmios, a chance vai de 0 a 100, e a quantidade e o máximo por dia começam em 1.';
  if (Object.values(telegram ?? {}).some((name) => !SHORT_NAME.test(name))) return 'O nome curto do jogo tem de 3 a 30 letras, números ou _, igual ao do BotFather.';
  if (supporters.footerMode === 'rotate' && !(Number.isInteger(supporters.rotateMinutes) && supporters.rotateMinutes! >= 1 && supporters.rotateMinutes! <= 1440)) return 'Em Apoiadores, a troca do código vai de 1 a 1440 minutos.';
  if (!(rewards.scorePerPoint >= 1)) return 'O placar por ponto precisa ser 1 ou mais.';
  if (rewards.reducedRate !== undefined && !(rewards.reducedRate !== null && rewards.reducedRate >= 0 && rewards.reducedRate <= 1)) return 'Em Pontos, os pontos reduzidos vão de 0 a 1.';
  if (rewards.reducedPrizes !== undefined && !(rewards.reducedPrizes !== null && rewards.reducedPrizes >= 0 && rewards.reducedPrizes <= 1)) return 'Em Pontos, os prêmios com pontos reduzidos vão de 0 a 1.';
  if (shop.items.some(({ amount, price, perDay }) => !(amount >= 1 && price >= 1 && perDay >= 1))) return 'Na loja, quantidade, preço e trocas por dia começam em 1.';
  return null;
}

/** Marca as chaves criadas aqui: as que vieram com o jogo não podem ser excluídas. */
const OWN = 'x-';
export const isOwnKey = (key: string): boolean => key.startsWith(OWN);
/** Uma chave a partir do nome, sem repetir nenhuma. Ela não muda depois: é o que liga quem comprou ao personagem ou à música. */
export function newKey(name: string, taken: string[]): string {
  const base = `${OWN}${name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 22) || 'novo'}`;
  let key = base;
  for (let count = 2; taken.includes(key); count += 1) key = `${base}-${count}`;
  return key;
}
/** Troca um item de lugar com o vizinho. */
export function moved<Item>(items: Item[], index: number, step: number): Item[] {
  const next = [...items];
  if (next[index + step] !== undefined) [next[index], next[index + step]] = [next[index + step], next[index]];
  return next;
}

export interface SupporterRow extends GameSupporterSettings { code: string; ownerName: string }
/** Os códigos liberados para os jogos, na ordem deste jogo. O que ainda não foi configurado fica no fim, com um dos personagens. */
export function supporterRows(codes: GameDetailsSupporterCodesInner[], items: GameSupporterSettings[], characters: GameCharacterSettings[]): SupporterRow[] {
  const order = (id: number) => { const at = items.findIndex(({ codeId }) => codeId === id); return at < 0 ? items.length : at; };
  const people = characters.filter(({ isEnabled, unlock }) => isEnabled && unlock !== 'secret');
  return [...codes].sort((a, b) => order(a.id) - order(b.id)).map(({ id, code, ownerName }, index) => ({
    ...(items.find(({ codeId }) => codeId === id) ?? { codeId: id, isEnabled: true, character: people[index % Math.max(1, people.length)]?.key ?? '', animation: 'idle' as const, message: '' }), code, ownerName }));
}

/** Dias de jogo no limite para pagar uma troca. */
export const daysFor = (price: number, { maxPointsPerDay }: GameRewardSettings): number => maxPointsPerDay ? Math.ceil(price / maxPointsPerDay * 10) / 10 : Infinity;

export interface SlotGroup<Slot> { name: string; slots: Slot[] }
export function groupsOf<Slot extends { group: string }>(slots: Slot[]): SlotGroup<Slot>[] {
  const names = [...new Set(slots.map(({ group }) => group))];
  return names.map((name) => ({ name, slots: slots.filter(({ group }) => group === name) }));
}
/** As vagas levam o nome que o elemental, o personagem ou o cenário tem hoje. */
export function namedSlots(slots: GameAssetSlot[], config: GameConfig, texts: GameTextSlot[]): GameAssetSlot[] {
  const names = new Map<string, string>([...config.rules.elementals.flatMap(({ key, name }) => [`elementals/${key}`, `effects/${key}`, `audio/elemental-${key}`].map((slot) => [slot, name] as const)), ...config.characters.flatMap(({ key, name }) => [[`players/${key}`, name], [`moves/${key}`, name]] as const), ...config.tracks.map(({ key, name }) => [`music/${key}`, name] as const), ...(config.gliders ?? []).map(({ key, name }) => [`gliders/${key}`, name] as const)]);
  return slots.map((slot) => {
    const biome = /^scenes\/(\w+)\//.exec(slot.key)?.[1];
    const text = biome && texts.find(({ key }) => key === `biome.${biome}`);
    return { ...slot, label: names.get(slot.key) ?? slot.label, group: text ? slot.group.replace(text.defaultText, textOf(config, text)) : slot.group };
  });
}

export const textOf = ({ texts }: GameConfig, { key, defaultText }: GameTextSlot): string => texts?.[key]?.trim() || defaultText;
/** Troca um texto. Em branco, ou igual ao original, volta ao original. */
export function withText(config: GameConfig, { key, defaultText }: GameTextSlot, text: string): GameConfig {
  const { [key]: _old, ...texts } = config.texts ?? {};
  return { ...config, texts: text.trim() && text !== defaultText ? { ...texts, [key]: text } : texts };
}

/** Troca um arquivo. Nulo volta ao original. */
export function withAsset(config: GameConfig, { key, defaultUrl }: Pick<GameAssetSlot, 'key' | 'defaultUrl'>, url: string | null | undefined): GameConfig {
  const { [key]: _old, ...assets } = config.assets;
  return { ...config, assets: url && url !== defaultUrl ? { ...assets, [key]: url } : assets };
}

// Peças e fundo ------------------------------------------------------------------------------------------------

export const FIXED: GameSprite = { frames: 1, fps: 10, size: 100 };
/** Como a imagem de uma vaga é desenhada agora. Uma trocada é fixa enquanto ninguém disser que é animada. */
export const spriteOf = ({ sprites, assets }: Pick<GameConfig, 'sprites' | 'assets'>, { key, sprite }: Pick<GameAssetSlot, 'key'> & Partial<Pick<GameAssetSlot, 'sprite'>>): GameSprite => sprites?.[key] ?? (assets[key] ? FIXED : sprite ?? FIXED);

/** Quanto o tamanho de uma imagem, ou o volume de um som, pode mudar. Os limites são os da API. */
export const sizeRange = (kind: GameAssetSlot['kind']) => kind === 'audio' ? { label: 'Volume', min: 0, max: 200 } : { label: 'Tamanho no jogo', min: 30, max: 300 };
/** Em 100% volta ao original, e nada fica guardado. */
export function withSize(config: GameConfig, key: string, size: number): GameConfig {
  const { [key]: _old, ...sizes } = config.sizes ?? {};
  return { ...config, sizes: size === 100 ? sizes : { ...sizes, [key]: size } };
}

/** Uma proporção do menu, da câmera ou das peças. No original, nada fica guardado. */
export function withLayout(config: GameConfig, { key, default: usual }: Pick<GameLayoutSlot, 'key' | 'default'>, value: number): GameConfig {
  const { [key]: _old, ...layout } = config.layout ?? {};
  return { ...config, layout: value === usual ? layout : { ...layout, [key]: value } };
}

/** A distância entre o efeito e o elemental. No centro, nada fica guardado. */
export function withOffset(config: GameConfig, key: string, { x, y }: GameOffset): GameConfig {
  const { [key]: _old, ...offsets } = config.offsets ?? {};
  return { ...config, offsets: x || y ? { ...offsets, [key]: { x, y } } : offsets };
}

type LayerNumber = { [Key in keyof GameLayer]: GameLayer[Key] extends number ? Key : never }[keyof GameLayer];
/** Os limites são os do contrato. */
export const LAYER_CONTROLS: { key: LayerNumber; group: string; label: string; hint: string; min: number; max: number; step: number; unit: string }[] = [
  { key: 'speed', group: 'Movimento', label: 'Velocidade', hint: '0 fica parada, 100 anda junto com a pista. Quanto mais longe, menor.', min: 0, max: 150, step: 1, unit: '%' },
  { key: 'drift', group: 'Movimento', label: 'Movimento próprio', hint: 'Anda mesmo com a pista parada, como nuvens. Negativo vai para a direita.', min: -200, max: 200, step: 2, unit: 'px/s' },
  { key: 'rise', group: 'Movimento', label: 'Acompanha a subida', hint: 'Quanto desce quando o personagem sobe. Só dá para ver jogando.', min: 0, max: 100, step: 5, unit: '%' },
  { key: 'sway', group: 'Movimento', label: 'Balanço', hint: 'Sobe e desce devagar, como algo flutuando.', min: 0, max: 60, step: 1, unit: 'px' },
  { key: 'height', group: 'Lugar', label: 'Tamanho', hint: 'Da altura da tela. 100 ocupa tudo.', min: 5, max: 200, step: 1, unit: '%' },
  { key: 'bottom', group: 'Lugar', label: 'Distância do chão', hint: 'Da borda de baixo da tela. Negativo esconde o pé da imagem.', min: -50, max: 100, step: 1, unit: '%' },
  { key: 'gap', group: 'Lugar', label: 'Espaço até repetir', hint: 'Zero emenda uma na outra. Use para um elemento solto, como uma lua.', min: 0, max: 3000, step: 25, unit: 'px' },
  { key: 'opacity', group: 'Lugar', label: 'Opacidade', hint: '', min: 5, max: 100, step: 5, unit: '%' },
];
export const MAX_LAYERS = 8;

export type LayerMotion = Pick<GameLayer, LayerNumber>;
/** O movimento e o lugar de uma camada, sem a imagem, o nome nem se está ligada. */
export const motionOf = (layer: GameLayer): LayerMotion => Object.fromEntries(LAYER_CONTROLS.map(({ key }) => [key, layer[key]])) as unknown as LayerMotion;
export interface SceneSettings { layers: LayerMotion[]; /** Pelo fim da vaga, que é igual em todos os cenários. Uma peça fixa não tem velocidade. */ pieces: Record<string, { size: number; fps: number | null }> }
type PieceSlot = Pick<GameAssetSlot, 'key' | 'sprite'>;
const piecesOf = (biome: string, slots: PieceSlot[]) => slots.filter(({ key, sprite }) => sprite && key.startsWith(`scenes/${biome}/`)).map((slot) => ({ slot, name: slot.key.slice(`scenes/${biome}/`.length) }));
/** Os números de um cenário, para colar em outro. */
export function sceneSettings(config: GameConfig, biome: string, slots: PieceSlot[]): SceneSettings {
  return { layers: (config.scenes?.[biome] ?? []).map(motionOf), pieces: Object.fromEntries(piecesOf(biome, slots).map(({ slot, name }) => { const { frames, fps, size } = spriteOf(config, slot); return [name, { size, fps: frames > 1 ? fps : null }]; })) };
}
/** Cola no cenário: as camadas pela ordem, e as peças pelo nome. As imagens e a quantidade de quadros ficam como estão, e o que não tem par também. */
export function withSceneSettings(config: GameConfig, biome: string, slots: PieceSlot[], { layers, pieces }: SceneSettings): GameConfig {
  const sprites = { ...config.sprites };
  for (const { slot, name } of piecesOf(biome, slots)) {
    const [now, copied] = [spriteOf(config, slot), pieces[name]];
    if (!copied) continue;
    const next = { ...now, size: copied.size, fps: now.frames > 1 && copied.fps ? copied.fps : now.fps };
    if (next.size !== now.size || next.fps !== now.fps) sprites[slot.key] = next;
  }
  const own = config.scenes?.[biome];
  return { ...config, sprites, ...(own ? { scenes: { ...config.scenes, [biome]: own.map((layer, index) => ({ ...layer, ...layers[index] })) } } : {}) };
}
/** O lugar de costume de cada camada, da mais longe para a mais perto: a primeira cobre a tela, e as outras ficam no pé dela. */
export const newLayer = (name: string, imageUrl: string, taken: string[]): GameLayer => ({
  key: newKey(name, taken), name: name.slice(0, 40), imageUrl, isEnabled: true, speed: Math.min(60, 10 + taken.length * 15), drift: 0, rise: taken.length * 10, sway: 0, height: taken.length ? 60 : 100, bottom: 0, gap: 0, opacity: 100 });

/** O que a página de prévia do Elementário recebe por mensagem. */
export interface PreviewOrder { type: 'elementario:jogo'; rules: GameRules; effects?: GameEffects; elementals?: { key: string; name: string }[]; characters?: { key: string; name: string; animation: GameAnimation; unlock: GameCharacterUnlock; amount: number; hint: string }[]; assets?: Record<string, string>; texts?: Record<string, string>; replay?: GameReplay;
  sprites?: Record<string, GameSprite>; sizes?: Record<string, number>; layout?: Record<string, number>; /** As proporções: o menu do jogo, ou a corrida com uma coisa de cada. */ view?: 'menu' | 'race' | 'result' | 'ascent' | /** Começa na subida do segredo. */ 'climb'; offsets?: Record<string, GameOffset>; /** Acerta onde o efeito de um elemental aparece. */ place?: { elemental: string; frame: number | null }; scenes?: Record<string, object[]>; /** Mostra só este cenário, com uma peça de cada passando. */ scene?: string }
export function draftOrder(config: GameConfig, slots: GameAssetSlot[], texts: GameTextSlot[], layout: GameLayoutSlot[] = []): PreviewOrder {
  const { elementals, ...numbers } = config.rules;
  const layers = Object.entries(config.scenes ?? {}).flatMap(([biome, list]) => list.filter(({ isEnabled }) => isEnabled).map((layer) => ({ biome, ...layer })));
  return {
    type: 'elementario:jogo', rules: { ...numbers, elementals: elementals.map(({ key, weight, points, seconds }) => ({ key, weight, points, seconds })), prizes: config.prizes.items.map(({ isEnabled, chance }) => config.prizes.isEnabled && isEnabled ? chance : 0) }, effects: config.effects,
    elementals: elementals.map(({ key, name }) => ({ key, name })), characters: config.characters.filter(({ isEnabled }) => isEnabled).map(({ key, name, animation, unlock, amount, hint = '' }) => ({ key, name, animation, unlock, amount, hint })),
    assets: Object.fromEntries([...slots.flatMap(({ key, defaultUrl }) => { const url = config.assets[key] ?? defaultUrl; return url ? [[key, url]] : []; }), ...layers.map(({ biome, key, imageUrl }) => [`scenes/${biome}/layer-${key}`, imageUrl])]),
    sprites: Object.fromEntries(slots.filter(({ sprite }) => sprite).map((slot) => [slot.key, spriteOf(config, slot)])),
    sizes: config.sizes ?? {}, layout: Object.fromEntries(layout.map(({ key, default: usual }) => [key, config.layout?.[key] ?? usual])), offsets: config.offsets ?? {},
    scenes: Object.fromEntries(Object.keys(config.scenes ?? {}).map((biome) => [biome, layers.filter((layer) => layer.biome === biome).map(({ biome: _in, key, name: _name, imageUrl: _url, isEnabled: _on, ...motion }) => ({ asset: `scenes/${biome}/layer-${key}`, ...motion }))])),
    texts: Object.fromEntries(texts.map((slot) => [slot.key, textOf(config, slot)])),
  };
}
export const replayOrder = (replay: GameReplay): PreviewOrder => ({ type: 'elementario:jogo', rules: replay.rules, replay });

/** Um bot num grupo. O número da conversa não tem dois-pontos. */
export const groupKey = ({ botId, chatInstance }: Pick<GameGroup, 'botId' | 'chatInstance'>): string => `${chatInstance}:${botId}`;
export function groupOfKey(key: string): { botId: string; chatInstance: string } | null {
  const at = key.indexOf(':');
  return at > 0 && at < key.length - 1 ? { chatInstance: key.slice(0, at), botId: key.slice(at + 1) } : null;
}
/** Quanto faltou para o segredo, na corrida. */
export function secretText({ outcome, gates, neededGates, height, neededHeight }: Pick<GameSecretAttempt, 'outcome' | 'gates' | 'neededGates' | 'height' | 'neededHeight'>): string {
  if (outcome === 'found') return 'Achou o segredo';
  return outcome === 'climbed' ? `Subiu ${height ?? 0} de ${neededHeight ?? 0} m` : `${gates} de ${neededGates} portais`;
}

// Reinício automático do placar dos grupos ---------------------------------------------------------------------------
export const FREQUENCIES: { id: GameGroupSchedule['frequency']; label: string }[] = [
  { id: 'none', label: 'Nunca' }, { id: 'daily', label: 'Todo dia' }, { id: 'weekly', label: 'Toda semana' }, { id: 'biweekly', label: 'A cada quinzena' }, { id: 'monthly', label: 'Todo mês' }];
export const WEEKDAYS = ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo'];
/** Os dias que a API aceita: todo mês tem o 28, e a quinzena tem dois dias com 15 de distância. */
export function scheduleDays(frequency: string): { day: number; label: string }[] {
  const isBiweekly = frequency === 'biweekly';
  return Array.from({ length: isBiweekly ? 13 : 28 }, (_, index) => ({ day: index + 1, label: isBiweekly ? `${index + 1} e ${index + 16}` : `${index + 1}` }));
}
/** `toda segunda-feira, às 09:00` */
export function scheduleText({ frequency, hour, day }: GameGroupSchedule): string {
  if (frequency === 'none') return 'nunca zera sozinho';
  const when = frequency === 'daily' ? 'todo dia' : frequency === 'weekly' ? `${day > 5 ? 'todo' : 'toda'} ${WEEKDAYS[day - 1].toLowerCase()}`
    : frequency === 'biweekly' ? `nos dias ${day} e ${day + 15} de cada mês` : `no dia ${day} de cada mês`;
  return `${when}, às ${String(hour).padStart(2, '0')}:00`;
}

export const groupLabel = ({ name, chatId }: Pick<GameGroup, 'name' | 'chatId'>): string => name ?? `Grupo ${chatId ?? 'sem nome'}`;

const count = (value: number) => value.toLocaleString('pt-BR');
/**
 * Por que o placar que vale não é o que o navegador disse. Só `isLie` é sinal de trapaça: uma correção feita por nós e os pontos reduzidos também deixam os
 * números diferentes.
 */
export function scoreNotes({ score, claimedScore, fullScore, originalScore, isEasy }: Pick<GameRun, 'score' | 'claimedScore' | 'fullScore' | 'originalScore'> & { isEasy?: boolean }): { text: string; isLie: boolean }[] {
  const made = originalScore ?? fullScore ?? score;
  return [
    ...(originalScore !== null && originalScore !== score ? [{ text: `corrigido por nós, antes era ${count(originalScore)}`, isLie: false }] : []),
    ...(fullScore !== null ? [{ text: `${isEasy && !score ? 'fora dos rankings' : 'pontos reduzidos'}, a pessoa fez ${count(fullScore)}`, isLie: false }] : []),
    ...(claimedScore !== made ? [{ text: `o navegador disse ${count(claimedScore)}`, isLie: true }] : []),
  ];
}
/** Quanto os toques se repetem, em uma frase. */
export function readingText({ runs, jumps, sameLead, touches, sameHold }: GameReading): string {
  const parts = [...(sameLead === null ? [] : [`${sameLead}% dos ${jumps} pulos à mesma distância do perigo`]), ...(sameHold === null ? [] : [`${sameHold}% dos ${touches} toques com a mesma duração`])];
  return parts.length ? `${parts.join(' e ')}, ${runs > 1 ? `somando ${runs} partidas` : 'só nesta partida'}` : 'sem pulos para medir';
}

/** `2 min 5 s` a partir de instantes de 1/60 s. */
export function duration(ticks: number): string {
  const seconds = Math.round(ticks / 60);
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
}
