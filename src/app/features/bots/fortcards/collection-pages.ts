import {
  LucideArrowLeftRight, LucideBookOpen, LucideCoins, LucideDices, LucideGauge, LucideGlobe, LucideImage, LucideLayers, LucideListChecks, LucidePackage, LucideSettings2, LucideSlidersHorizontal, LucideTags, LucideTrophy, LucideUsers,
} from '@lucide/angular';

/** As páginas da seção “Coleção de Cards” do menu do FortCards, na ordem dele. O `id` é o fim do endereço: `/bots/fortcards/colecao/quests`. */
export const COLLECTION_PAGES = [
  { id: 'cards', label: 'Cards', icon: LucideLayers }, { id: 'chances', label: 'Chances', icon: LucideDices }, { id: 'pack-cards', label: 'Cards por pacotinho', icon: LucidePackage },
  { id: 'coins', label: 'Moedas', icon: LucideCoins }, { id: 'covers', label: 'Capas', icon: LucideImage }, { id: 'album-levels', label: 'Níveis do álbum', icon: LucideTrophy },
  { id: 'card-origins', label: 'Ícones de origem', icon: LucideTags }, { id: 'quests', label: 'Missões', icon: LucideListChecks }, { id: 'players', label: 'Jogadores', icon: LucideUsers },
  { id: 'trades', label: 'Trocas', icon: LucideArrowLeftRight }, { id: 'trade-limits', label: 'Limites de trocas', icon: LucideGauge }, { id: 'trade-options', label: 'Opções de trocas', icon: LucideSlidersHorizontal },
  { id: 'site', label: 'Site', icon: LucideGlobe }, { id: 'guide', label: 'Como jogar', icon: LucideBookOpen }, { id: 'settings', label: 'Ajustes', icon: LucideSettings2 },
] as const;
export type CollectionPage = (typeof COLLECTION_PAGES)[number]['id'];

/** Um endereço antigo ou errado abre os cards. */
export const collectionPage = (id: unknown) => COLLECTION_PAGES.find((page) => page.id === id) ?? COLLECTION_PAGES[0];
