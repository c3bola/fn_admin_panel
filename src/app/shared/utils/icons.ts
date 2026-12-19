import {
  Bomb, Bot, Box, Bus, Crosshair, Crown, Diamond, Flame, Gamepad2, Gift, Handshake, Headphones, Heart, Images, Layers, LayoutDashboard, LucideIconData, Map,
  Megaphone, MessageSquare, Mic, Moon, Music, Settings, Shield, ShieldAlert, Shirt, ShoppingCart, Sparkles, Star, Sword, Swords, Target, Terminal,
  Trophy, Tv, UserCheck, Users, Zap,
} from 'lucide-angular';

/** Ícones que podem vir do banco pelo nome. Importar o pacote inteiro somaria centenas de KB ao carregamento. */
const ICONS: Record<string, LucideIconData> = {
  Bomb, Bot, Box, Bus, Crosshair, Crown, Diamond, Flame, Gamepad2, Gift, Handshake, Headphones, Heart, Images, Layers, LayoutDashboard, Map,
  Megaphone, MessageSquare, Mic, Moon, Music, Settings, Shield, ShieldAlert, Shirt, ShoppingCart, Sparkles, Star, Sword, Swords, Target, Terminal,
  Trophy, Tv, UserCheck, Users, Zap,
};

export const GROUP_ICONS = [
  'Users', 'Star', 'Megaphone', 'Gift', 'ShieldAlert', 'Bus', 'Bot', 'ShoppingCart', 'Sword', 'Crosshair', 'Shield', 'Bomb', 'Zap', 'Target',
  'Trophy', 'Crown', 'Flame', 'Sparkles', 'MessageSquare', 'Mic', 'Heart', 'Gamepad2', 'Headphones', 'Tv', 'Map'];
export const RESOURCE_ICONS = [
  'Box', 'Terminal', 'Sparkles', 'Layers', 'Shirt', 'Swords', 'Shield', 'Moon', 'Headphones', 'Handshake', 'Gift', 'Star', 'Trophy', 'Users',
  'MessageSquare', 'Megaphone', 'Crown', 'Flame', 'Zap', 'Settings'];

export function iconByName(name: string | null | undefined, fallback = 'Box'): LucideIconData {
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
