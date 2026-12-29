import { assetUrl } from '../../utils/format';

/** Formato padrão do card individual. Cada modelo pode definir largura e altura próprias. */
export const CARD = { width: 600, height: 900 };
export interface CanvasSize { width: number; height: number }
export const SIZE_PRESETS: (CanvasSize & { label: string })[] = [
  { label: 'Card', ...CARD }, { label: 'Quadrado', width: 1080, height: 1080 }, { label: 'Retrato', width: 1080, height: 1350 },
  { label: 'Paisagem', width: 1280, height: 720 }, { label: 'Mosaico', width: 1200, height: 1600 }, { label: 'Mosaico largo', width: 1920, height: 1440 },
];

/** Ajustes da grade guardados no modelo. O que fica de fora vem da temporada, do bot ou do padrão, nesta ordem. */
export type MosaicOverrides = Partial<Record<'maxColumns' | 'itemGap' | 'rowGap' | 'categoryGap' | 'spriteScale' | 'missingOpacity' | 'missingDarken' | 'gradientIntensity' | 'border', number>> & {
  autoColumns?: boolean;
  /** A imagem acompanha o conteúdo, com `border` pixels em volta (sem ela, 40). */
  fitBackground?: boolean;
};
/** Os limites são os mesmos da API (`mosaic-theme.ts`). */
export const MOSAIC_SETTINGS: { key: Exclude<keyof MosaicOverrides, 'autoColumns' | 'maxColumns' | 'fitBackground' | 'border'>; label: string; min: number; max: number; step: number }[] = [
  { key: 'itemGap', label: 'Entre cartas', min: 0, max: 100, step: 1 }, { key: 'rowGap', label: 'Entre fileiras', min: 0, max: 200, step: 1 },
  { key: 'categoryGap', label: 'Entre categorias', min: 0, max: 500, step: 5 }, { key: 'spriteScale', label: 'Tamanho da arte', min: 0.1, max: 2, step: 0.05 },
  { key: 'missingOpacity', label: 'Opacidade do que falta', min: 0.1, max: 1, step: 0.1 }, { key: 'missingDarken', label: 'Escurecer o que falta', min: 0, max: 100, step: 5 },
  { key: 'gradientIntensity', label: 'Cor do painel', min: 0, max: 100, step: 5 },
];

export interface CardNode extends Record<string, unknown> {
  type?: string; src?: string; bindField?: string | null; customType?: string; customName?: string; imageFit?: ImageFit; assetReference?: string; mosaicTheme?: MosaicOverrides;
  /** Raridades em que a camada aparece. Sem a lista, aparece em todas. */
  showFor?: string[];
  /** Camada do código de apoiador: o primeiro da ordem, um fixo, um sorteado a cada imagem ou todos. */
  supportMode?: SupportMode; supportCode?: string;
  /** Campo do qual a camada depende: sem ele, a camada sai da imagem junto (ex.: arcos de um item do combo). */
  showIf?: string;
  /** Páginas dos álbuns: código da skin de um espaço de card e o máximo de linhas de um texto ligado a um campo. */
  cardCode?: string; maxLines?: number;
  left?: number; top?: number; width?: number; height?: number; scaleX?: number; scaleY?: number; objects?: CardNode[];
}
export interface CardCanvas extends Record<string, unknown> { objects?: CardNode[] }
export type ImageFit = 'livre' | 'cover' | 'contain' | 'stretch' | 'original';

/** Propriedades do editor que o Fabric precisa levar para o JSON. */
export const CUSTOM_PROPERTIES = ['customName', 'customType', 'bindField', 'imageFit', 'assetReference', 'mosaicTheme', 'showFor', 'showIf', 'supportMode', 'supportCode', 'cardCode', 'maxLines'];

/** Páginas dos álbuns ilustrados: tamanho fixo, textos vindos do formulário e espaços onde o site põe os cards. */
export const ALBUM_TEMPLATE = 'fortcards_album';
/** Proporção do card no site e na API (`fortcards.story-pages.ts`). */
export const SLOT_RATIO = 822 / 1122;
/** O mesmo espaço que a API desenha: vidro escuro com moldura clara. */
export const slotFill = (width: number, height: number) => ({
  type: 'linear' as const, coords: { x1: 0, y1: 0, x2: width, y2: height }, gradientUnits: 'pixels' as const,
  colorStops: [{ offset: 0, color: 'rgba(120,140,176,.46)' }, { offset: 0.56, color: 'rgba(12,26,50,.44)' }, { offset: 1, color: 'rgba(8,18,38,.58)' }],
});
/** Centros de novos espaços, em linhas de até cinco no meio da página. */
export function slotGrid(total: number, size: CanvasSize, width: number): { left: number; top: number }[] {
  const [columns, stepX, stepY] = [Math.min(5, total), width + 24, width / SLOT_RATIO + 24];
  const rows = Math.ceil(total / columns);
  return Array.from({ length: total }, (_, index) => ({
    left: Math.round(size.width / 2 + ((index % columns) - (columns - 1) / 2) * stepX), top: Math.round(size.height / 2 + (Math.floor(index / columns) - (rows - 1) / 2) * stepY) }));
}

export type SupportMode = 'first' | 'fixed' | 'random' | 'all';
/** Campos que recebem o código de apoiador. A API lê o modo da camada ao montar a imagem. */
export const SUPPORT_FIELDS = ['combo.support'];
export const SUPPORT_MODES: { value: SupportMode; label: string; hint: string }[] = [
  { value: 'first', label: 'Como em Códigos de apoiador', hint: 'Segue a regra de "Imagens dos bots" na página Códigos de apoiador (Comunidade). Os outros modos valem só para este modelo.' },
  { value: 'fixed', label: 'Só neste modelo: um fixo', hint: 'Sempre o código escolhido, em qualquer grupo.' },
  { value: 'random', label: 'Só neste modelo: um sorteado', hint: 'Um dos códigos ativos liberados no grupo, sorteado a cada imagem.' },
  { value: 'all', label: 'Só neste modelo: todos', hint: 'Todos os ativos liberados no grupo, separados por ·. Deixe espaço na camada.' },
];

/** Raridades com fundo e detalhes próprios, com os códigos da API (`rarity-art.ts`). */
export const RARITIES = [
  { value: 'Common', label: 'Comum' }, { value: 'Uncommon', label: 'Incomum' }, { value: 'Rare', label: 'Raro' }, { value: 'Epic', label: 'Épico' },
  { value: 'Legendary', label: 'Lendário' }, { value: 'CreatorCollabSeries', label: 'Série Ícones' }, { value: 'MarvelSeries', label: 'Série Marvel' },
  { value: 'DCUSeries', label: 'Série DC' }, { value: 'PlatformSeries', label: 'Série Lendas dos Jogos' }, { value: 'ColumbusSeries', label: 'Série Star Wars' },
  { value: 'FrozenSeries', label: 'Série Congelada' }, { value: 'LavaSeries', label: 'Série Lava' }, { value: 'ShadowSeries', label: 'Série Sombria' },
  { value: 'SlurpSeries', label: 'Série Slurp' }, { value: 'CUBESeries', label: 'Série Obscura' },
];
/** Só os modelos de skin mudam conforme a raridade. */
export const raritiesFor = (templateCode?: string | null) => ['fortme_skin', 'skin_combo', 'fortcards_card'].includes(templateCode ?? '') ? RARITIES : [];
export const showsFor = (node: Pick<CardNode, 'showFor'>, rarity: string) => !node.showFor?.length || node.showFor.includes(rarity);

export interface TextFieldOption { value: string; label: string; sample: string }
export interface ImageFieldOption { value: string; label: string }

export const TEXT_FIELDS: TextFieldOption[] = [
  { value: 'elemental.name', label: 'Nome', sample: 'Sparky' },
  { value: 'elemental.category', label: 'Categoria', sample: 'Lendário' },
  { value: 'elemental.description', label: 'Descrição', sample: 'Um elemental que aparece quando a tempestade fecha.' },
  { value: 'elemental.location', label: 'Local', sample: 'Fazenda Frenética' },
  { value: 'elemental.cost', label: 'Custo de invocação', sample: '1.500' },
  { value: 'elemental.chance', label: 'Chance', sample: '2,5%' },
];
export const IMAGE_FIELDS: ImageFieldOption[] = [
  { value: 'elemental.sprite', label: 'Arte do elemental' },
  { value: 'elemental.background', label: 'Fundo da categoria' },
];

const TEMPLATE_TEXT_FIELDS: Record<string, TextFieldOption[]> = {
  elemental_card: TEXT_FIELDS,
  fortme_skin: [
    { value: 'skin.command', label: 'Título do comando', sample: 'FORTME DO DIA' },
    { value: 'skin.name', label: 'Nome da skin', sample: 'Cavaleiro Negro' },
    { value: 'skin.text', label: 'Legenda', sample: 'Sua skin do dia na comunidade FNBR!' },
    { value: 'skin.season', label: 'Capítulo e temporada', sample: 'C2\nT8' },
  ],
  skin_combo: [
    { value: 'combo.name', label: 'Nome da skin', sample: 'Ninja' },
    { value: 'combo.title', label: 'Nome da skin em maiúsculas', sample: 'NINJA' },
    { value: 'combo.rarity', label: 'Raridade', sample: 'SÉRIE ÍCONES' },
    { value: 'combo.backpackLabel', label: 'Rótulo do acessório', sample: 'ACESSÓRIO' },
    { value: 'combo.backpackName', label: 'Nome do acessório', sample: 'Lâminas do Ninja' },
    { value: 'combo.pickaxeLabel', label: 'Rótulo da picareta', sample: 'PICARETA' },
    { value: 'combo.pickaxeName', label: 'Nome da picareta', sample: 'Katanas Duplas' },
    { value: 'combo.gliderLabel', label: 'Rótulo da asa-delta', sample: 'ASA-DELTA' },
    { value: 'combo.gliderName', label: 'Nome da asa-delta', sample: 'Passageiro Melloso' },
    { value: 'combo.wrapLabel', label: 'Rótulo do envelopamento', sample: 'ENVELOPAMENTO' },
    { value: 'combo.wrapName', label: 'Nome do envelopamento', sample: 'Choque Azul' },
    { value: 'combo.petLabel', label: 'Rótulo do mascote', sample: 'MASCOTE' },
    { value: 'combo.petName', label: 'Nome do mascote', sample: 'Ossinho' },
    { value: 'combo.supportLabel', label: 'Chamada do código de apoiador', sample: 'APOIE UM CRIADOR' },
    { value: 'combo.support', label: 'Código de apoiador', sample: 'C3BOLA' },
  ],
  fortcards_card: [
    { value: 'card.name', label: 'Nome da skin', sample: 'Cavaleiro Negro' },
    { value: 'card.description', label: 'Descrição', sample: 'Traje Lendário Cavaleiro Negro.' },
    { value: 'card.season', label: 'Capítulo e temporada', sample: 'C1\nT6' },
    { value: 'card.number', label: 'Número do card', sample: '#123' },
    { value: 'card.source', label: 'Origem', sample: 'Loja de Itens' },
    { value: 'card.release', label: 'Capítulo e temporada por extenso', sample: 'Capítulo 2, Temp. 3' },
    { value: 'card.price', label: 'Preço em V-Bucks (só skins da loja)', sample: '1.500' },
    { value: 'card.seal', label: 'Raridade no selo', sample: 'LENDÁRIO' },
    { value: 'card.signature', label: 'Assinatura (nos ajustes do FortCards)', sample: '@FortCardsBot & @FortniteBrasil — Telegram' },
  ],
  fortcards_trade: [
    { value: 'trade.give.name', label: 'Nome da skin (oferece)', sample: 'Ninja' },
    { value: 'trade.take.name', label: 'Nome da skin (quer)', sample: 'Cavaleiro Negro' },
    { value: 'trade.give.season', label: 'Capítulo e temporada (oferece)', sample: 'C1\nT6' },
    { value: 'trade.take.season', label: 'Capítulo e temporada (quer)', sample: 'C1\nT2' },
    { value: 'trade.give.unknown', label: 'Interrogação do card à escolha (oferece)', sample: '?' },
    { value: 'trade.take.unknown', label: 'Interrogação do card à escolha (quer)', sample: '?' },
    { value: 'trade.give.more', label: 'Quantos cards não couberam (oferece)', sample: '+2' },
    { value: 'trade.take.more', label: 'Quantos cards não couberam (quer)', sample: '+2' },
  ],
  [ALBUM_TEMPLATE]: [
    { value: 'page.eyebrow', label: 'Temporada e seção', sample: 'TEMPORADA 1   /   A ILHA' },
    { value: 'page.title', label: 'Título', sample: 'TÍTULO DA PÁGINA' },
    { value: 'page.story', label: 'História', sample: 'Texto da história.' },
    { value: 'page.scene', label: 'Cenário', sample: 'CENÁRIO' },
    { value: 'page.chapter', label: 'Rodapé do álbum', sample: 'CAPÍTULO 1' },
    { value: 'page.left', label: 'Número da página esquerda', sample: '001' },
    { value: 'page.right', label: 'Número da página direita', sample: '002' },
  ],
  awards_skin: [{ value: 'awards.name', label: 'Nome da skin', sample: 'VALENTIA CAÇA-TESOUROS' }],
  tryhardme_card: [
    { value: 'tryhard.percentage', label: 'Porcentagem Try Hard', sample: '87% Try Hard' },
    { value: 'tryhard.banana', label: 'Porcentagem Embananado', sample: '13% Embananado' },
    { value: 'tryhard.user', label: 'Nome do jogador', sample: 'Colecionador' },
  ],
  garden_cover: [
    { value: 'garden.user', label: 'Nome do colecionador', sample: 'C3bola' },
    { value: 'garden.season', label: 'Temporada atual', sample: 'Temporada Atual' },
    { value: 'garden.progress', label: 'Progresso (X/Y)', sample: '18/18' },
    { value: 'garden.stats', label: 'Resumo do Jardim', sample: '18/18 · 10 dominados · 12 ajudas' },
  ],
  elemental_mosaic: [
    { value: 'mosaic.title', label: 'Título do mosaico', sample: 'COLEÇÃO DE ELEMENTAIS' },
    { value: 'mosaic.subtitle', label: 'Subtítulo', sample: 'Temporada ativa · Colecionador' },
    { value: 'mosaic.progress', label: 'Progresso (X/Y)', sample: '12/24 · 50%' },
    { value: 'mosaic.user', label: 'Nome do colecionador', sample: 'Colecionador' },
    { value: 'mosaic.season', label: 'Temporada atual', sample: 'Temporada Atual (C7S1)' },
  ],
  elementario_collection: [
    { value: 'collection.owner', label: 'Nome do colecionador', sample: 'Colecionador' },
    { value: 'collection.season', label: 'Temporada', sample: 'Temporada atual · Capítulo 7 · Temporada 2' },
    { value: 'collection.progress', label: 'Progresso por extenso', sample: '18 de 30 coletados' },
    { value: 'collection.percent', label: 'Porcentagem', sample: '60%' },
  ],
  lojarl_shop: [
    { value: 'shop.summary', label: 'Data, itens e seções', sample: '28/12/2026   •   61 itens   •   11 seções' },
    { value: 'shop.pageNumber', label: 'Número da página', sample: '01' },
    { value: 'shop.pageTotal', label: 'Total de páginas', sample: '/ 06' },
    { value: 'shop.source', label: 'Fonte dos dados', sample: 'Fonte: itemshop.gg' },
    { value: 'shop.date', label: 'Data da loja', sample: '28/12/2026' },
    { value: 'shop.title', label: 'Título da loja', sample: 'LOJA ROCKET LEAGUE' },
    { value: 'shop.subtitle', label: 'Contagem e expiração', sample: '61 itens · 11 seções · Até 29/12 17:00' },
    { value: 'shop.page', label: 'Página por extenso', sample: 'PÁG. 1/6' },
    { value: 'shop.brand', label: 'Bot e comunidade', sample: '@LojaRLBot · Comunidade FNBR' },
    { value: 'shop.attribution', label: 'Atribuição em inglês', sample: 'Data from itemshop.gg' },
  ],
  lojarl_item: [
    { value: 'item.name', label: 'Nome do item', sample: 'Marred Shard' },
    { value: 'item.type', label: 'Tipo', sample: 'Adesivo animado' },
    { value: 'item.price', label: 'Preço em créditos', sample: '2.500' },
    { value: 'item.priceNote', label: 'Aviso do preço (esgotado, incluído)', sample: 'ESGOTADO' },
    { value: 'item.paintName', label: 'Pintura', sample: 'Branco-titânio' },
    { value: 'item.rarity', label: 'Raridade', sample: 'LIMITADO' },
    { value: 'item.section', label: 'Seção da loja', sample: 'DESTAQUES' },
    { value: 'item.until', label: 'Prazo', sample: 'Até 29/12/2026 às 17h' },
    { value: 'item.source', label: 'Fonte dos dados', sample: 'Fonte: itemshop.gg' },
    { value: 'item.paint', label: 'Pintura por extenso', sample: 'Pintura: Branco-titânio' },
    { value: 'item.availability', label: 'Disponibilidade', sample: 'Disponível até 29/12 17:00' },
    { value: 'item.attribution', label: 'Atribuição em inglês', sample: 'Data from itemshop.gg' },
  ],
  lojafn_loja: [
    { value: 'shop.title', label: 'Título', sample: 'LOJA DO DIA' }, { value: 'shop.date', label: 'Data da loja', sample: '29/12/2026' },
    { value: 'shop.summary', label: 'Ofertas e seções', sample: '344 ofertas   •   27 seções' }, { value: 'shop.until', label: 'Prazo', sample: 'Vale até 29/12 às 21h' },
    { value: 'shop.pageNumber', label: 'Número da página', sample: '01' }, { value: 'shop.pageTotal', label: 'Total de páginas', sample: '/ 10' },
    { value: 'shop.brand', label: 'Bot e comunidade', sample: '@LojaFortniteBot   •   Comunidade FNBR' }, { value: 'shop.source', label: 'Fonte dos dados', sample: 'Fonte: Fortnite-API.com' },
  ],
  lojafn_item: [
    { value: 'item.name', label: 'Nome do item', sample: 'Hulk' }, { value: 'item.type', label: 'Tipo', sample: 'Traje' }, { value: 'item.rarity', label: 'Raridade ou série', sample: 'Série Marvel' },
    { value: 'item.set', label: 'Conjunto', sample: 'Conjunto Hulk' }, { value: 'item.status', label: 'Situação', sample: 'NA LOJA AGORA' }, { value: 'item.price', label: 'Preço (vazio fora da loja)', sample: '1.500' },
    { value: 'item.away', label: 'Prazo ou tempo fora', sample: 'Até 01/01 às 21h' }, { value: 'item.times', label: 'Passagens pela loja', sample: '14' },
    { value: 'item.first', label: 'Primeira vez', sample: '09/12/2022' }, { value: 'item.last', label: 'Última vez', sample: 'Hoje' },
    { value: 'item.brand', label: 'Bot e comunidade', sample: '@LojaFortniteBot   •   Comunidade FNBR' }, { value: 'item.source', label: 'Fonte dos dados', sample: 'Fonte: Fortnite-API.com' },
  ],
  lojafn_previsao: [
    { value: 'shop.title', label: 'Título', sample: 'PREVISÃO DA LOJA' }, { value: 'shop.date', label: 'Data da loja prevista', sample: 'Loja de 29/12/2026' },
    { value: 'shop.summary', label: 'Resumo', sample: 'Palpites feitos com o histórico da loja. Não é informação oficial.' },
    { value: 'shop.brand', label: 'Bot e comunidade', sample: '@LojaFortniteBot   •   Comunidade FNBR' }, { value: 'shop.source', label: 'Fonte dos dados', sample: 'Fonte: Fortnite-API.com' },
  ],
};

/** Peças do cabeçalho das imagens do Rocket League. */
const LOJARL_HEADER_ART: ImageFieldOption[] = [
  { value: 'art.arena', label: 'Arena' }, { value: 'art.boost', label: 'Impulso' }, { value: 'art.car', label: 'Carro' }, { value: 'art.logo', label: 'Logo do jogo' },
];

const TEMPLATE_IMAGE_FIELDS: Record<string, ImageFieldOption[]> = {
  elemental_card: IMAGE_FIELDS,
  fortme_skin: [
    { value: 'skin.image', label: 'Arte da skin' }, { value: 'skin.background', label: 'Fundo da raridade' },
    { value: 'skin.frame', label: 'Moldura da raridade' }, { value: 'skin.gradient', label: 'Degradê da raridade' },
  ],
  skin_combo: [
    { value: 'combo.skin', label: 'Arte da skin' }, { value: 'combo.background', label: 'Fundo da raridade' }, { value: 'combo.backpack', label: 'Arte do acessório' },
    { value: 'combo.pickaxe', label: 'Arte da picareta' }, { value: 'combo.glider', label: 'Arte da asa-delta' }, { value: 'combo.wrap', label: 'Arte do envelopamento' },
    { value: 'combo.pet', label: 'Arte do mascote' },
  ],
  fortcards_card: [
    { value: 'card.image', label: 'Arte da skin' }, { value: 'card.background', label: 'Fundo da raridade' }, { value: 'card.gradient', label: 'Degradê da raridade' },
    { value: 'card.frame', label: 'Moldura da raridade' }, { value: 'card.type', label: 'Ícone da origem' }, { value: 'card.logo', label: 'Logo do FortCards' },
  ],
  fortcards_trade: [
    { value: 'trade.give.image', label: 'Arte da skin (oferece)' }, { value: 'trade.give.background', label: 'Fundo da raridade (oferece)' },
    { value: 'trade.give.gradient', label: 'Degradê da raridade (oferece)' }, { value: 'trade.give.frame', label: 'Moldura da raridade (oferece)' },
    { value: 'trade.take.image', label: 'Arte da skin (quer)' }, { value: 'trade.take.background', label: 'Fundo da raridade (quer)' },
    { value: 'trade.take.gradient', label: 'Degradê da raridade (quer)' }, { value: 'trade.take.frame', label: 'Moldura da raridade (quer)' },
    { value: 'trade.background', label: 'Fundo da oferta' }, { value: 'trade.jonesy', label: 'Jonesy' },
    { value: 'trade.title', label: 'Faixa "Oferta de troca"' }, { value: 'trade.logo', label: 'Logo do FortCards' },
    { value: 'trade.give.type', label: 'Ícone da origem (oferece)' }, { value: 'trade.take.type', label: 'Ícone da origem (quer)' },
    { value: 'trade.give.2.image', label: 'Arte da skin (oferece, 2º card)' },
    { value: 'trade.give.2.background', label: 'Fundo da raridade (oferece, 2º card)' },
    { value: 'trade.give.2.gradient', label: 'Degradê da raridade (oferece, 2º card)' },
    { value: 'trade.give.2.frame', label: 'Moldura da raridade (oferece, 2º card)' },
    { value: 'trade.give.3.image', label: 'Arte da skin (oferece, 3º card)' },
    { value: 'trade.give.3.background', label: 'Fundo da raridade (oferece, 3º card)' },
    { value: 'trade.give.3.gradient', label: 'Degradê da raridade (oferece, 3º card)' },
    { value: 'trade.give.3.frame', label: 'Moldura da raridade (oferece, 3º card)' },
    { value: 'trade.take.2.image', label: 'Arte da skin (quer, 2º card)' },
    { value: 'trade.take.2.background', label: 'Fundo da raridade (quer, 2º card)' },
    { value: 'trade.take.2.gradient', label: 'Degradê da raridade (quer, 2º card)' },
    { value: 'trade.take.2.frame', label: 'Moldura da raridade (quer, 2º card)' },
    { value: 'trade.take.3.image', label: 'Arte da skin (quer, 3º card)' },
    { value: 'trade.take.3.background', label: 'Fundo da raridade (quer, 3º card)' },
    { value: 'trade.take.3.gradient', label: 'Degradê da raridade (quer, 3º card)' },
    { value: 'trade.take.3.frame', label: 'Moldura da raridade (quer, 3º card)' },
  ],
  [ALBUM_TEMPLATE]: [],
  awards_skin: [{ value: 'awards.skin', label: 'Arte da skin' }, { value: 'awards.logo', label: 'Troféu do FNBR Awards' }],
  tryhardme_card: [{ value: 'tryhard.image', label: 'Arte TryHard / Banana' }],
  garden_cover: [{ value: 'garden.cover', label: 'Capa do Jardim' }],
  elemental_mosaic: [{ value: 'mosaic.grid', label: 'Área dos Elementais (Mosaico)' }],
  elementario_collection: [
    { value: 'mosaic.grid', label: 'Área dos Elementais (Mosaico)' }, { value: 'collection.background', label: 'Fundo da temporada' },
    { value: 'collection.top', label: 'Arte de cima da temporada' }, { value: 'collection.bottom', label: 'Arte de baixo da temporada' },
  ],
  lojafn_loja: [{ value: 'mosaic.grid', label: 'Área dos itens da loja' }, { value: 'art.vbuck', label: 'Ícone de V-Bucks' }],
  lojafn_previsao: [{ value: 'mosaic.grid', label: 'Área das skins' }],
  lojafn_item: [{ value: 'item.image', label: 'Arte do item' }, { value: 'item.background', label: 'Fundo da raridade' }, { value: 'art.vbuck', label: 'Ícone de V-Bucks' }],
  lojarl_shop: [{ value: 'mosaic.grid', label: 'Área dos itens da loja' }, ...LOJARL_HEADER_ART],
  lojarl_item: [
    { value: 'item.image', label: 'Arte do item' }, { value: 'item.glow', label: 'Brilho da cor' }, { value: 'item.paintDot', label: 'Bolinha da pintura' }, ...LOJARL_HEADER_ART,
  ],
};

export const textFieldsFor = (templateCode?: string | null): TextFieldOption[] =>
  (templateCode && TEMPLATE_TEXT_FIELDS[templateCode]) || TEXT_FIELDS;

export const imageFieldsFor = (templateCode?: string | null): ImageFieldOption[] =>
  (templateCode && templateCode in TEMPLATE_IMAGE_FIELDS ? TEMPLATE_IMAGE_FIELDS[templateCode] : IMAGE_FIELDS);

const REFERENCE = /^asset:\/\/([0-9a-f-]{36})$/i;
const isImage = (node: CardNode) => String(node.type).toLowerCase() === 'image';

/** Endereço para exibir uma imagem guardada no modelo como `asset://<id>`. */
export const referenceUrl = (reference: string) => assetUrl(`/uploads/assets/${REFERENCE.exec(reference)?.[1] ?? ''}`);

/** Ajuste da arte dentro da caixa da camada. O fundo, cuja caixa é o card inteiro, preenche por padrão. */
export function imageFitOf(node: Pick<CardNode, 'imageFit' | 'customType'>): ImageFit {
  return node.imageFit ?? (node.customType === 'background_layer' ? 'cover' : 'livre');
}

/**
 * O Fabric transforma cada traçado numa lista de comandos com 15 casas decimais, várias vezes maior que o texto original.
 * De volta a texto, com duas casas, o desenho é o mesmo e o modelo continua pequeno.
 */
export function compactPath(path: unknown): unknown {
  if (!Array.isArray(path) || !path.every((command) => Array.isArray(command) && typeof command[0] === 'string')) return path;
  return (path as [string, ...number[]][]).map(([letter, ...values]) => [letter, ...values.map((value) => Math.round(value * 100) / 100)].join(' ')).join(' ');
}

/**
 * Prepara o JSON do Fabric para salvar. As artes de exemplo saem, e as imagens enviadas viram referências:
 * a API recusa qualquer outro endereço.
 */
export function toTemplate(canvas: CardCanvas): CardCanvas {
  const convert = (node: CardNode): CardNode => {
    const { assetReference, ...rest } = node;
    if (node.objects) rest.objects = node.objects.map(convert);
    if (rest['path']) rest['path'] = compactPath(rest['path']);
    if (isImage(node)) rest.src = node.bindField ? '' : assetReference ?? '';
    return rest;
  };
  return { ...canvas, objects: (canvas.objects ?? []).filter((node) => !isImage(node) || node.bindField || node.assetReference).map(convert) };
}

/** Caminho inverso, ao abrir. `sample` desenha a arte de exemplo no tamanho da caixa do campo. */
export async function fromTemplate(
  canvas: CardCanvas,
  sample: (node: CardNode, width: number, height: number) => Promise<string>,
  size: CanvasSize = CARD,
): Promise<CardCanvas> {
  const convert = async (node: CardNode): Promise<CardNode> => {
    const result = { ...node };
    if (node.objects) result.objects = await Promise.all(node.objects.map(convert));
    // Modelos antigos chamavam a categoria de raridade.
    if (result.bindField === 'elemental.rarity') result.bindField = 'elemental.category';
    if (result.bindField === 'mosaic.grid' || result.customType === 'mosaic_grid') {
      const box = imageBox(node, size);
      return {
        ...result,
        type: 'Image',
        customType: 'mosaic_grid',
        bindField: 'mosaic.grid',
        ...box,
        src: await sample({ ...result, bindField: 'mosaic.grid', customType: 'mosaic_grid' }, box.width, box.height),
      };
    }
    if (!isImage(node)) return result;
    if (!node.bindField) return { ...result, assetReference: node.src, src: referenceUrl(node.src ?? ''), crossOrigin: 'anonymous' };
    const box = imageBox(node, size);
    return { ...result, ...box, src: await sample(node, box.width, box.height) };
  };
  return { ...canvas, objects: await Promise.all((canvas.objects ?? []).map(convert)) };
}

/**
 * Caixa do campo em pixels do card, com escala 1: assim ela não muda com o tamanho da arte de exemplo.
 * O ajuste vale dentro da própria caixa; só o fundo ocupa o card inteiro.
 */
export function imageBox(node: CardNode, size: CanvasSize = CARD) {
  if (node.customType === 'background_layer') {
    return { left: size.width / 2, top: size.height / 2, originX: 'center', originY: 'center', width: size.width, height: size.height, scaleX: 1, scaleY: 1, cropX: 0, cropY: 0 };
  }
  return { width: Math.max(1, (node.width ?? 1) * (node.scaleX ?? 1)), height: Math.max(1, (node.height ?? 1) * (node.scaleY ?? 1)), scaleX: 1, scaleY: 1, cropX: 0, cropY: 0 };
}

/** Posição e fator de escala do conteúdo quando a tela muda de tamanho. */
export function resizePlan(from: CanvasSize, to: CanvasSize, mode: 'scale' | 'area') {
  const factor = mode === 'scale' ? Math.min(to.width / from.width, to.height / from.height) : 1;
  return { factor, x: (to.width - from.width * factor) / 2, y: (to.height - from.height * factor) / 2 };
}

/** `centerX` é o meio do corpo da arte, sem as partes quase transparentes, como a sombra no chão. */
export interface ArtArea { x: number; y: number; width: number; height: number; centerX?: number }

/**
 * Onde a arte de um campo entra na caixa, com a mesma conta do worker (`fitArt` em image-worker/src/card.ts).
 * `art` é a parte visível da imagem; o que passa da caixa é recortado, e o desenho fica centrado nela pelo corpo da arte.
 */
export function fitArt(fit: ImageFit, box: { width: number; height: number }, art: ArtArea) {
  const [ratioX, ratioY] = [box.width / art.width, box.height / art.height];
  const scale = fit === 'cover' ? Math.max(ratioX, ratioY) : fit === 'original' ? 1 : Math.min(ratioX, ratioY);
  const [scaleX, scaleY] = fit === 'stretch' ? [ratioX, ratioY] : [scale, scale];
  const width = Math.min(art.width, box.width / scaleX);
  const height = Math.min(art.height, box.height / scaleY);
  const [drawnWidth, drawnHeight] = [width * scaleX, height * scaleY];
  const center = art.centerX ?? art.x + art.width / 2;
  const sourceX = Math.min(art.x + art.width - width, Math.max(art.x, center - width / 2));
  const shift = fit === 'cover' || fit === 'stretch' ? 0 : (sourceX + width / 2 - center) * scaleX;
  return {
    source: { x: sourceX, y: art.y + (art.height - height) / 2, width, height },
    target: { x: (box.width - drawnWidth) / 2 + shift, y: (box.height - drawnHeight) / 2, width: drawnWidth, height: drawnHeight },
  };
}

/**
 * Retângulo com pixels visíveis (alfa acima de 8) e o centro do corpo (alfa de 200 em diante), como no worker. Uma imagem toda
 * transparente fica inteira.
 */
export function visibleArea(pixels: Uint8ClampedArray, width: number, height: number): ArtArea {
  let [left, top, right, bottom] = [width, height, -1, -1];
  let [bodyLeft, bodyRight, visible, body] = [width, -1, 0, 0];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = pixels[(y * width + x) * 4 + 3];
      if (alpha <= 8) continue;
      visible++;
      if (alpha >= 200) {
        body++;
        if (x < bodyLeft) bodyLeft = x;
        if (x > bodyRight) bodyRight = x;
      }
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  if (right < 0) return { x: 0, y: 0, width, height, centerX: width / 2 };
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1, centerX: body >= visible * 0.2 ? (bodyLeft + bodyRight + 1) / 2 : (left + right + 1) / 2 };
}

/** Onde uma imagem enviada fica dentro da caixa (ou do card), com a mesma conta do worker. */
export function placeArt(fit: ImageFit, box: { width: number; height: number }, art: { width: number; height: number }) {
  const [ratioX, ratioY] = [box.width / art.width, box.height / art.height];
  const scale = fit === 'cover' ? Math.max(ratioX, ratioY) : fit === 'original' ? 1 : Math.min(ratioX, ratioY);
  const width = fit === 'stretch' ? box.width : art.width * scale;
  const height = fit === 'stretch' ? box.height : art.height * scale;
  return { x: (box.width - width) / 2, y: (box.height - height) / 2, width, height };
}
