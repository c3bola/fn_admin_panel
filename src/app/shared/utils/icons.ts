import { LucideBomb as Bomb, LucideSmile as Smile, LucideBookImage as BookImage, LucideBot as Bot, LucideBox as Box, LucideBus as Bus, LucideChartColumn as ChartColumn, LucideCreditCard as CreditCard, LucideCrosshair as Crosshair, LucideCrown as Crown, LucideDiamond as Diamond, LucideFlame as Flame, LucideGamepad2 as Gamepad2, LucideGift as Gift, LucideGlobe as Globe, LucideHandshake as Handshake, LucideHeadphones as Headphones, LucideHeart as Heart, LucideImages as Images, LucideLayers as Layers, LucideLayoutDashboard as LayoutDashboard, LucideIconInput, LucideMap as Map, LucideMegaphone as Megaphone, LucideMessageSquare as MessageSquare, LucideMic as Mic, LucideMoon as Moon, LucideMusic as Music, LucidePalette as Palette, LucideScrollText as ScrollText, LucideSettings as Settings, LucideShield as Shield, LucideShieldAlert as ShieldAlert, LucideShirt as Shirt, LucideShoppingCart as ShoppingCart, LucideSlidersHorizontal as SlidersHorizontal, LucideSparkles as Sparkles, LucideStar as Star, LucideSword as Sword, LucideSwords as Swords, LucideTarget as Target, LucideTerminal as Terminal, LucideTrophy as Trophy, LucideTv as Tv, LucideUmbrella as Umbrella, LucideUserCheck as UserCheck, LucideUsers as Users, LucideWallet as Wallet, LucideZap as Zap } from '@lucide/angular';

/** Ícones que podem vir do banco pelo nome. Importar o pacote inteiro somaria centenas de KB ao carregamento. */
const ICONS: Record<string, LucideIconInput> = {
  Bomb, BookImage, Bot, Box, Bus, ChartColumn, CreditCard, Crosshair, Crown, Diamond, Flame, Gamepad2, Gift, Globe, Handshake, Headphones, Heart, Images, Layers, LayoutDashboard, Map,
  Megaphone, MessageSquare, Mic, Moon, Music, Palette, ScrollText, Settings, Shield, ShieldAlert, Shirt, ShoppingCart, SlidersHorizontal, Sparkles, Star, Sword, Swords, Target, Terminal,
  Trophy, Tv, Smile, Umbrella, UserCheck, Users, Wallet, Zap,
};

export const GROUP_ICONS = [
  'Users', 'Star', 'Megaphone', 'Gift', 'ShieldAlert', 'Bus', 'Bot', 'ShoppingCart', 'Sword', 'Crosshair', 'Shield', 'Bomb', 'Zap', 'Target',
  'Trophy', 'Crown', 'Flame', 'Sparkles', 'MessageSquare', 'Mic', 'Heart', 'Gamepad2', 'Headphones', 'Tv', 'Map'];
export const RESOURCE_ICONS = [
  'Box', 'Terminal', 'Sparkles', 'Layers', 'Shirt', 'Swords', 'Shield', 'Moon', 'Headphones', 'Handshake', 'Gift', 'Star', 'Trophy', 'Users',
  'MessageSquare', 'Megaphone', 'Crown', 'Flame', 'Zap', 'Settings'];

export function iconByName(name: string | null | undefined, fallback = 'Box'): LucideIconInput {
  return ICONS[name ?? ''] ?? ICONS[fallback];
}

const COLORS: Record<string, { bg: string; text: string; bar: string; hex: string }> = {
  purple: { bg: 'bg-purple-600/20', text: 'text-purple-400', bar: 'bg-purple-500', hex: '#a855f7' },
  blue: { bg: 'bg-blue-500/20', text: 'text-blue-400', bar: 'bg-blue-500', hex: '#3b82f6' },
  cyan: { bg: 'bg-cyan-500/20', text: 'text-cyan-400', bar: 'bg-cyan-500', hex: '#06b6d4' },
  yellow: { bg: 'bg-yellow-500/20', text: 'text-yellow-400', bar: 'bg-yellow-500', hex: '#eab308' },
  orange: { bg: 'bg-orange-500/20', text: 'text-orange-400', bar: 'bg-orange-500', hex: '#f97316' },
  green: { bg: 'bg-green-500/20', text: 'text-green-400', bar: 'bg-green-500', hex: '#22c55e' },
  pink: { bg: 'bg-pink-500/20', text: 'text-pink-400', bar: 'bg-pink-500', hex: '#ec4899' },
  red: { bg: 'bg-red-500/20', text: 'text-red-400', bar: 'bg-red-500', hex: '#ef4444' },
};

/** Classes do tema de um bot. O banco guarda o nome da cor. */
export function themeClasses(color: string | null | undefined) {
  return COLORS[color ?? ''] ?? COLORS['purple'];
}
