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
      toneClass: 'bg-gradient-to-br from-[#f3e4cf] to-[#e6cfb0] text-[#7c4d24]',
      label: 'Warm Brews',
    };
  }
  if (key.includes('bread') || key.includes('toast') || key.includes('paratha') || key.includes('roti') || key.includes('bun')) {
    return {
      Icon: Croissant,
      toneClass: 'bg-gradient-to-br from-[#f6ead6] to-[#ead5b5] text-[#8b5a23]',
      label: 'Freshly Toasted',
    };
  }
  if (key.includes('fuska') || key.includes('fuchka') || key.includes('chotpoti') || key.includes('chaat')) {
    return {
      Icon: Sparkles,
      toneClass: 'bg-gradient-to-br from-[#e7f0e4] to-[#d2e4cb] text-[#2f6539]',
      label: 'Street Classics',
    };
  }
  if (key.includes('jhal') || key.includes('muri') || key.includes('snack') || key.includes('fries')) {
    return {
      Icon: Flame,
      toneClass: 'bg-gradient-to-br from-[#fae6dc] to-[#f1ccb8] text-[#9e4326]',
      label: 'Crisp & Spiced',
    };
  }
  if (key.includes('main') || key.includes('halim') || key.includes('haleem') || key.includes('meal') || key.includes('rice')) {
    return {
      Icon: Soup,
      toneClass: 'bg-gradient-to-br from-[#f1e6da] to-[#e2cdb6] text-[#754524]',
      label: 'Hearty Plates',
    };
  }
  if (key.includes('drink') || key.includes('juice') || key.includes('shake') || key.includes('lassi') || key.includes('water')) {
    return {
      Icon: GlassWater,
      toneClass: 'bg-gradient-to-br from-[#e3f0f2] to-[#cce2e6] text-[#24616d]',
      label: 'Chilled Sips',
    };
  }
  if (key.includes('cake') || key.includes('dessert') || key.includes('sweet') || key.includes('doi')) {
    return {
      Icon: CakeSlice,
      toneClass: 'bg-gradient-to-br from-[#f8e5ea] to-[#efd0d9] text-[#8a3a53]',
      label: 'Sweet Treats',
    };
  }
  if (key.includes('biscuit') || key.includes('cookie')) {
    return {
      Icon: Cookie,
      toneClass: 'bg-gradient-to-br from-[#f6ead6] to-[#ead5b5] text-[#8b5a23]',
      label: 'Light Bites',
    };
  }

  return {
    Icon: UtensilsCrossed,
    toneClass: 'bg-gradient-to-br from-[#eee8dc] to-[#dfd6c5] text-[#6b5e49]',
    label: 'House Picks',
  };
}
