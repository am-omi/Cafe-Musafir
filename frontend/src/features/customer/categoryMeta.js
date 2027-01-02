import {
  CakeSlice,
  Coffee,
  Cookie,
  Croissant,
  Flame,
  GlassWater,
  Soup,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';

export function categorySlug(category = '') {
  return `cat-${category
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'menu'}`;
}

export function getCategoryMeta(category = '') {
  const key = category.toLowerCase();

  if (key.includes('tea') || key.includes('chai') || key.includes('coffee') || key.includes('latte')) {
    return {
      Icon: Coffee,
      toneClass: 'bg-gradient-to-br from-[#e6dcdc] to-[#e5b1b2] text-[#7c2425]',
      label: 'Warm Brews',
    };
  }
  if (key.includes('bread') || key.includes('toast') || key.includes('paratha') || key.includes('roti') || key.includes('bun')) {
    return {
      Icon: Croissant,
      toneClass: 'bg-gradient-to-br from-[#ebe2e2] to-[#e7b8b9] text-[#8b2325]',
      label: 'Freshly Toasted',
    };
  }
  if (key.includes('fuska') || key.includes('fuchka') || key.includes('chotpoti') || key.includes('chaat')) {
    return {
      Icon: Sparkles,
      toneClass: 'bg-gradient-to-br from-[#eee6e6] to-[#dfd0d0] text-[#682c2d]',
      label: 'Street Classics',
    };
  }
  if (key.includes('jhal') || key.includes('muri') || key.includes('snack') || key.includes('fries')) {
    return {
      Icon: Flame,
      toneClass: 'bg-gradient-to-br from-[#efe7e7] to-[#eabfc0] text-[#9e2628]',
      label: 'Crisp & Spiced',
    };
  }
  if (key.includes('main') || key.includes('halim') || key.includes('haleem') || key.includes('meal') || key.includes('rice')) {
    return {
      Icon: Soup,
      toneClass: 'bg-gradient-to-br from-[#eae1e1] to-[#e2b6b7] text-[#752425]',
      label: 'Hearty Plates',
    };
  }
  if (key.includes('drink') || key.includes('juice') || key.includes('shake') || key.includes('lassi') || key.includes('water')) {
    return {
      Icon: GlassWater,
      toneClass: 'bg-gradient-to-br from-[#eee7e7] to-[#e0d2d2] text-[#6d2425]',
      label: 'Chilled Sips',
    };
  }
  if (key.includes('cake') || key.includes('dessert') || key.includes('sweet') || key.includes('doi')) {
    return {
      Icon: CakeSlice,
      toneClass: 'bg-gradient-to-br from-[#f1ecec] to-[#e5dada] text-[#8a3a3b]',
      label: 'Sweet Treats',
    };
  }
  if (key.includes('biscuit') || key.includes('cookie')) {
    return {
      Icon: Cookie,
      toneClass: 'bg-gradient-to-br from-[#ebe2e2] to-[#e7b8b9] text-[#8b2325]',
      label: 'Light Bites',
    };
  }

  return {
    Icon: UtensilsCrossed,
    toneClass: 'bg-gradient-to-br from-[#eae0e0] to-[#dfc5c5] text-[#7e3637]',
    label: 'House Picks',
  };
}
