import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Coffee,
  LayoutGrid,
  MessageSquareHeart,
  Search,
  Sparkles,
  Table2,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import Brand from '../../components/Brand';
import CartBar from './CartBar';
import { categorySlug, getCategoryMeta } from './categoryMeta';
import MenuProductCard from './MenuProductCard';

export default function CustomerMenu({
  table,
  products,
  cart,
  cartItems,
  submitting,
  error,
  hasRunningOrder,
  onChangeQuantity,
  onSubmit,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const chipRefs = useRef(new Map());
  const isManualScrollRef = useRef(false);
  const manualScrollTimerRef = useRef(null);

  const categories = useMemo(() => {
    const counts = new Map();
    for (const product of products) {
      counts.set(product.category, (counts.get(product.category) || 0) + 1);
    }
    return [...counts.entries()].map(([name, count]) => ({
      name,
      count,
      slug: categorySlug(name),
      meta: getCategoryMeta(name),
    }));
  }, [products]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const cartCountByCategory = useMemo(() => {
    const map = new Map();
    for (const product of products) {
      const qty = cart[product._id] || 0;
      if (qty > 0) {
        map.set(product.category, (map.get(product.category) || 0) + qty);
      }
    }
    return map;
  }, [products, cart]);

  const filteredProducts = useMemo(() => {
    if (!normalizedQuery) return products;
    return products.filter((product) => {
      const name = product.name?.toLowerCase() || '';
      const category = product.category?.toLowerCase() || '';
      const description = product.description?.toLowerCase() || '';
      return (
        name.includes(normalizedQuery)
        || category.includes(normalizedQuery)
        || description.includes(normalizedQuery)
      );
    });
  }, [products, normalizedQuery]);

  const visibleSections = useMemo(() => (
    categories
      .map((cat) => ({
        ...cat,
        items: filteredProducts.filter((product) => product.category === cat.name),
      }))
      .filter((section) => section.items.length > 0)
  ), [categories, filteredProducts]);

  // Keep active category chip scrolled into view on mobile
  useEffect(() => {
    const chipEl = chipRefs.current.get(selectedCategory);
    if (chipEl) {
      chipEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [selectedCategory]);

  // Scroll-spy for visible sections when not searching
  useEffect(() => {
    if (normalizedQuery || visibleSections.length === 0) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (isManualScrollRef.current) return;
        const intersecting = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (intersecting.length > 0) {
          const slug = intersecting[0].target.id;
          const match = visibleSections.find((s) => s.slug === slug);
          if (match) setSelectedCategory(match.name);
        }
      },
      { rootMargin: '-28% 0px -60% 0px', threshold: 0 }
    );

    visibleSections.forEach(({ slug }) => {
      const el = document.getElementById(slug);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [visibleSections, normalizedQuery]);

  useEffect(() => () => {
    if (manualScrollTimerRef.current) clearTimeout(manualScrollTimerRef.current);
  }, []);

  const handleSelectCategory = (categoryName, slug) => {
    setSelectedCategory(categoryName);

    if (categoryName === 'all') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const section = document.getElementById(slug);
    if (section) {
      isManualScrollRef.current = true;
      if (manualScrollTimerRef.current) clearTimeout(manualScrollTimerRef.current);
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      manualScrollTimerRef.current = setTimeout(() => {
        isManualScrollRef.current = false;
      }, 750);
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
  };

  const hasCart = cartItems.length > 0;

  return (
    <main
      className={`font-sans text-cm-ink transition-[padding-bottom] duration-200 ${
        hasRunningOrder ? 'min-h-0' : 'min-h-dvh'
      } ${
        hasCart
          ? 'pb-[calc(122px+env(safe-area-inset-bottom))]'
          : 'pb-[calc(48px+env(safe-area-inset-bottom))]'
      } bg-[radial-gradient(circle_at_12%_0%,rgba(230,184,104,0.09),transparent_36%),radial-gradient(circle_at_88%_8%,rgba(35,99,71,0.06),transparent_34%),var(--color-cm-canvas)]`}
    >
      {!hasRunningOrder && (
        <header className="border-b border-cm-line bg-white/95 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <Brand variant="customer" subtitle={table ? 'Table ordering' : 'Freshly crafted menu'} />
            <div className="flex shrink-0 items-center gap-2">
              {table ? (
                <div className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#cce0d3] bg-cm-green-soft px-3 py-1.5 text-[13px] font-bold text-cm-forest">
                  <Table2 size={15} />
                  <span>Table {table.number}</span>
                </div>
              ) : (
                <Link
                  to="/review"
                  aria-label="Leave a review"
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-cm-line bg-white px-2.5 py-1.5 text-[12.5px] font-semibold text-cm-ink-soft no-underline transition hover:border-cm-line-strong hover:bg-cm-surface-warm hover:text-cm-forest min-[421px]:px-3"
                >
                  <MessageSquareHeart size={15} />
                  <span className="hidden min-[421px]:inline">Review</span>
                </Link>
              )}
            </div>
          </div>
        </header>
      )}

      {!hasRunningOrder && (
        <section className="relative overflow-hidden bg-[radial-gradient(circle_at_88%_18%,rgba(230,184,104,0.24),transparent_40%),radial-gradient(circle_at_8%_92%,rgba(71,145,109,0.28),transparent_42%),linear-gradient(135deg,#123626_0%,#1d513a_58%,#153e2d_100%)] text-cm-canvas">
          <div className="cm-hero-dots pointer-events-none absolute inset-0 opacity-55" aria-hidden="true" />
          <div className="relative z-10 mx-auto flex max-w-[1180px] flex-col gap-2 px-4 pb-[22px] pt-5 sm:px-6 sm:pb-7 sm:pt-[26px]">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-cm-gold-bright/30 bg-white/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-cm-gold-bright">
              <Sparkles size={12} />
              {table ? `Ordering for Table ${table.number}` : 'Fresh to Order'}
            </span>
            <h1 className="m-0 mt-0.5 font-display text-[clamp(24px,4.8vw,36px)] font-bold leading-[1.12] tracking-[-0.025em] text-[#fffdf8]">
              Warm cups &amp; street favorites
            </h1>
            <p className="m-0 max-w-[520px] text-[13.5px] leading-normal text-cm-canvas/80">
              Tap any item below to build your tray, then confirm when you’re ready.
            </p>
            <div className="mt-1 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-[#fffdf8]/90">
                <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-[#2f9e66] shadow-[0_0_0_3px_rgba(47,158,102,0.18)]" aria-hidden="true" />
                Open for orders
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-[#fffdf8]/90">
                <Coffee size={12} />
                {products.length} {products.length === 1 ? 'item' : 'items'}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-[#fffdf8]/90">
                <LayoutGrid size={12} />
                {categories.length} {categories.length === 1 ? 'category' : 'categories'}
              </span>
            </div>
          </div>
        </section>
      )}

      {error && (
        <p
          className="mx-4 mt-3 flex max-w-[1148px] items-center gap-2 rounded-xl border border-[#ecc6be] bg-[#fff1ee] px-3.5 py-3 text-[13.5px] font-semibold text-[#8f3529] sm:mx-auto sm:mt-3.5 sm:w-[calc(100%-48px)]"
          role="alert"
        >
          <AlertCircle size={16} className="shrink-0" />
          <span>{error}</span>
        </p>
      )}

      {hasRunningOrder && (
        <div className="mx-auto flex max-w-[1180px] items-center gap-2.5 px-4 pt-3 sm:px-6">
          <span className="h-px flex-1 bg-cm-line" aria-hidden="true" />
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-cm-muted">
            Add more items
          </span>
          <span className="h-px flex-1 bg-cm-line" aria-hidden="true" />
        </div>
      )}

      <nav
        className="sticky top-0 z-15 border-b border-cm-line/90 bg-cm-canvas/92 shadow-[0_4px_16px_rgba(28,34,30,0.035)] backdrop-blur-[14px]"
        aria-label="Menu search and categories"
      >
        <div className="mx-auto flex max-w-[1180px] flex-col gap-2.5 px-4 pb-2.5 pt-3 sm:flex-row sm:items-center sm:gap-3.5 sm:px-6 sm:py-3">
          <div className="relative flex h-11 shrink-0 items-center rounded-[14px] border border-cm-line bg-white px-3 shadow-[0_1px_2px_rgba(28,34,30,0.03)] transition focus-within:border-cm-green focus-within:shadow-[0_0_0_3px_rgba(35,99,71,0.12)] sm:w-[260px] lg:w-[300px]">
            <Search size={17} className="shrink-0 text-cm-muted" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search tea, fuska, bread…"
              aria-label="Search menu items"
              className="min-w-0 flex-1 border-0 bg-transparent px-2.5 text-[14.5px] font-medium text-cm-ink outline-none placeholder:font-normal placeholder:text-[#938e83]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-0 bg-cm-surface-warm p-0 text-cm-ink-soft transition hover:bg-[#e5ded1] hover:text-cm-ink"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div
            className="no-scrollbar flex flex-1 snap-x snap-proximity gap-2 overflow-x-auto px-0.5 pb-1 pt-0.5 [-webkit-overflow-scrolling:touch] sm:pb-0.5"
            role="tablist"
            aria-label="Categories"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              ref={(el) => {
                if (el) chipRefs.current.set('all', el);
                else chipRefs.current.delete('all');
              }}
              onClick={() => handleSelectCategory('all')}
              className={`inline-flex min-h-9 shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-2 text-[13px] font-semibold transition active:scale-95 ${
                selectedCategory === 'all'
                  ? 'border-cm-forest bg-cm-forest text-[#fffdf8] shadow-[0_4px_12px_rgba(21,62,45,0.22)] hover:border-cm-forest-mid hover:bg-cm-forest-mid'
                  : 'border-cm-line bg-white text-cm-ink-soft hover:border-cm-line-strong hover:bg-[#fffdf9] hover:text-cm-forest'
              }`}
            >
              <LayoutGrid size={14} />
              <span>All</span>
              <span
                className={`rounded-full px-1.5 py-px text-[11px] font-bold tabular-nums ${
                  selectedCategory === 'all'
                    ? 'bg-white/20 text-[#fffdf8]'
                    : 'bg-cm-ink/[0.07] text-cm-muted'
                }`}
              >
                {products.length}
              </span>
            </button>

            {categories.map(({ name, count, slug, meta }) => {
              const { Icon } = meta;
              const isActive = selectedCategory === name;
              const inTrayCount = cartCountByCategory.get(name) || 0;
              return (
                <button
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  key={name}
                  ref={(el) => {
                    if (el) chipRefs.current.set(name, el);
                    else chipRefs.current.delete(name);
                  }}
                  onClick={() => handleSelectCategory(name, slug)}
                  className={`inline-flex min-h-9 shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-2 text-[13px] font-semibold transition active:scale-95 ${
                    isActive
                      ? 'border-cm-forest bg-cm-forest text-[#fffdf8] shadow-[0_4px_12px_rgba(21,62,45,0.22)] hover:border-cm-forest-mid hover:bg-cm-forest-mid'
                      : inTrayCount > 0
                        ? 'border-[#b7d7c3] bg-cm-green-soft/80 text-cm-forest hover:bg-cm-green-soft'
                        : 'border-cm-line bg-white text-cm-ink-soft hover:border-cm-line-strong hover:bg-[#fffdf9] hover:text-cm-forest'
                  }`}
                >
                  <Icon size={14} />
                  <span>{name}</span>
                  <span
                    className={`rounded-full px-1.5 py-px text-[11px] font-bold tabular-nums ${
                      isActive
                        ? inTrayCount > 0
                          ? 'bg-cm-gold-bright text-cm-gold-ink'
                          : 'bg-white/20 text-[#fffdf8]'
                        : inTrayCount > 0
                          ? 'bg-cm-forest text-[#fffdf8]'
                          : 'bg-cm-ink/[0.07] text-cm-muted'
                    }`}
                  >
                    {inTrayCount > 0 ? `${inTrayCount} in tray` : count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      <div className="mx-auto max-w-[1180px] px-4 pb-6 pt-2 sm:px-6">
        {visibleSections.length === 0 ? (
          <div className="mx-auto mb-6 mt-10 flex max-w-[440px] flex-col items-center gap-2.5 rounded-[20px] border border-dashed border-cm-line-strong bg-white px-6 py-8 text-center">
            <div className="grid h-[52px] w-[52px] place-items-center rounded-2xl bg-cm-surface-warm text-cm-muted">
              <Search size={22} />
            </div>
            <h3 className="m-0 font-display text-xl font-bold text-cm-ink">No dishes found</h3>
            <p className="m-0 text-[13.5px] leading-normal text-cm-muted">
              We couldn’t find anything matching “{searchQuery.trim()}”. Try another keyword or
              browse all categories.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-1.5 rounded-[10px] border border-cm-line-strong bg-white px-4 py-2 text-[13.5px] font-bold text-cm-forest transition hover:border-cm-green hover:bg-cm-green-soft"
            >
              Show full menu
            </button>
          </div>
        ) : (
          visibleSections.map(({ name, slug, meta, items }) => {
            const { Icon, toneClass, label } = meta;
            return (
              <section
                className="my-[22px] mb-[30px] scroll-mt-[132px] sm:scroll-mt-[86px]"
                id={slug}
                key={name}
              >
                <div className="mb-3.5 flex items-end justify-between gap-3 border-b border-cm-line/75 pb-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[10px] ${toneClass}`}
                      aria-hidden="true"
                    >
                      <Icon size={17} strokeWidth={2} />
                    </span>
                    <div>
                      <h2 className="m-0 font-display text-[22px] font-bold leading-[1.15] tracking-[-0.02em] text-cm-ink lg:text-[25px]">
                        {name}
                      </h2>
                      <span className="mt-0.5 block text-[11.5px] font-semibold text-cm-muted">
                        {label}
                      </span>
                    </div>
                  </div>
                  <span className="whitespace-nowrap text-xs font-semibold tabular-nums text-cm-muted">
                    {items.length} {items.length === 1 ? 'item' : 'items'}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 lg:gap-[18px]">
                  {items.map((product) => (
                    <MenuProductCard
                      key={product._id}
                      product={product}
                      quantity={cart[product._id] || 0}
                      showCategoryLabel={Boolean(normalizedQuery)}
                      onChangeQuantity={(delta) => onChangeQuantity(product._id, delta)}
                    />
                  ))}
                </div>
              </section>
            );
          })
        )}
      </div>

      <footer className="mx-auto mt-2 flex max-w-[1180px] flex-wrap items-center justify-between gap-2.5 border-t border-cm-line px-4 pb-2 pt-[18px] text-[12.5px] text-cm-muted sm:px-6">
        <div>
          <strong className="font-display text-sm font-bold text-cm-forest">Café Musafir</strong> · Freshly prepared with care
        </div>
        <Link
          to="/review"
          className="inline-flex items-center gap-1.5 font-bold text-cm-forest no-underline hover:underline"
        >
          <MessageSquareHeart size={14} />
          Share your feedback
        </Link>
      </footer>

      {hasCart && (
        <CartBar
          items={cartItems}
          disabled={submitting}
          isAddition={hasRunningOrder}
          onSubmit={onSubmit}
        />
      )}
    </main>
  );
}
