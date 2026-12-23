/**
 * Default icon set bound at the application root.
 *
 * These names are referenced from many showcase pages — declaring them
 * once at the root saves every page from re-registering the same
 * basics. Page-level `provideWrIcons(...)` calls add on top of these
 * (the lib's `<wr-icon>` merges root + element-level multi-provider
 * contributions, so root names stay visible even when a page declares
 * its own providers).
 */

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Box,
  ChartNoAxesColumn,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  Funnel,
  Monitor,
  Plus,
  Search,
  Settings2,
  ShoppingCart,
  Smartphone,
  Trash2,
  Users,
  X,
} from 'lucide';
import { wrLucideIcons, type WrIconDef } from 'ngwr/icon';

export const COMMON_ICONS: readonly WrIconDef[] = wrLucideIcons({
  'arrow-back': ArrowLeft,
  'arrow-down': ArrowDown,
  'arrow-forward': ArrowRight,
  'arrow-up': ArrowUp,
  box: Box,
  'caret-back': ChevronLeft,
  'caret-down': ChevronDown,
  'caret-forward': ChevronRight,
  'caret-up': ChevronUp,
  cart: ShoppingCart,
  chart: ChartNoAxesColumn,
  checkmark: Check,
  'chevron-down': ChevronDown,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  'chevron-up': ChevronUp,
  close: X,
  copy: Copy,
  download: Download,
  eye: Eye,
  'eye-off': EyeOff,
  filter: Funnel,
  monitor: Monitor,
  plus: Plus,
  search: Search,
  settings: Settings2,
  smartphone: Smartphone,
  time: Clock,
  trash: Trash2,
  users: Users,
});
