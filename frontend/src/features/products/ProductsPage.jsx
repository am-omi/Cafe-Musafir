import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  EyeOff,
  LayoutGrid,
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  Save,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  createProduct,
  deleteProduct,
  getCategoryOrder,
  getProducts,
  updateCategoryOrder,
  updateProduct,
} from '../../api/products';
import { getOwners } from '../../api/reports';
import ErrorMessage from '../../components/ErrorMessage';
import { useAction } from '../../hooks/useAction';
import { useFetch } from '../../hooks/useFetch';
import { formatMoney } from '../../utils/format';
import { getCategoryMeta } from '../customer/categoryMeta';
import ProductForm from './ProductForm';

const STATUS_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'inactive', label: 'Hidden' },
];

function EditProductModal({ product, owners, categories, onSave, onClose }) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  return (
    <div
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-product-title"
      className="fixed inset-0 z-[100] grid animate-cm-fade-in place-items-center bg-[#1d0c0c]/50 p-4 font-sans backdrop-blur-[4px]"
    >
      <section className="max-h-[90vh] w-full max-w-[500px] animate-cm-pop overflow-y-auto rounded-2xl border border-cm-line bg-white shadow-[0_24px_70px_rgba(31,14,14,0.28)]">
        <div className="flex items-start justify-between gap-4 border-b border-cm-line bg-cm-canvas/55 px-6 py-4">
          <div>
            <p className="m-0 text-[11px] font-extrabold uppercase tracking-[0.09em] text-cm-green">
              Catalog
            </p>
            <h2
              id="edit-product-title"
              className="m-0 mt-0.5 font-display text-[21px] font-bold tracking-[-0.02em] text-cm-ink"
            >
              Edit {product.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-cm-line bg-white text-cm-muted transition hover:bg-cm-surface-warm hover:text-cm-ink"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-6">
          <ProductForm
            key={product._id}
            product={product}
            owners={owners}
            categories={categories}
            onSave={onSave}
            onCancel={onClose}
            variant="dialog"
          />
        </div>
      </section>
    </div>
  );
}

export default function ProductsPage() {
  const products = useFetch(getProducts, 'Could not load menu products');
  const categoryOrderRequest = useFetch(getCategoryOrder, 'Could not load menu category order');
  const owners = useFetch(getOwners, 'Could not load owners');
  const action = useAction();

  const [editingProduct, setEditingProduct] = useState(null);
  const [busyId, setBusyId] = useState('');
  const [categorySequence, setCategorySequence] = useState(null);
  const [savingCategoryOrder, setSavingCategoryOrder] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [ownerFilter, setOwnerFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const allProducts = useMemo(() => products.data || [], [products.data]);
  const ownerList = useMemo(() => owners.data || [], [owners.data]);

  const categories = useMemo(
    () => [...new Set(allProducts.map((item) => item.category).filter(Boolean))].sort(),
    [allProducts]
  );
  const orderedCategories = useMemo(() => [
    ...(categorySequence ?? categoryOrderRequest.data ?? []).filter((category) => categories.includes(category)),
    ...categories.filter((category) => !(categorySequence ?? categoryOrderRequest.data ?? []).includes(category)),
  ], [categories, categoryOrderRequest.data, categorySequence]);

  const stats = useMemo(() => {
    const activeCount = allProducts.filter((item) => item.active).length;
    return {
      total: allProducts.length,
      active: activeCount,
      inactive: allProducts.length - activeCount,
      categories: categories.length,
    };
  }, [allProducts, categories.length]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return allProducts.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (ownerFilter !== 'all') {
        const itemOwnerId = item.owner?._id || item.owner || '';
        if (itemOwnerId !== ownerFilter) return false;
      }
      if (statusFilter === 'active' && !item.active) return false;
      if (statusFilter === 'inactive' && item.active) return false;

      if (!query) return true;
      return (
        item.name?.toLowerCase().includes(query)
        || item.category?.toLowerCase().includes(query)
        || item.owner?.name?.toLowerCase().includes(query)
        || item.description?.toLowerCase().includes(query)
      );
    });
  }, [allProducts, searchQuery, categoryFilter, ownerFilter, statusFilter]);

  const hasFilters =
    Boolean(searchQuery.trim())
    || categoryFilter !== 'all'
    || ownerFilter !== 'all'
    || statusFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
    setOwnerFilter('all');
    setStatusFilter('all');
  };

  const moveCategory = (index, offset) => {
    const targetIndex = index + offset;
    if (targetIndex < 0 || targetIndex >= orderedCategories.length) return;
    const nextOrder = [...orderedCategories];
    [nextOrder[index], nextOrder[targetIndex]] = [nextOrder[targetIndex], nextOrder[index]];
    setCategorySequence(nextOrder);
  };

  const savedOrderMatches = categoryOrderRequest.data
    && orderedCategories.length === categoryOrderRequest.data.length
    && orderedCategories.every((category, index) => category === categoryOrderRequest.data[index]);

  const saveCategoryOrder = async () => {
    setSavingCategoryOrder(true);
    const succeeded = await action.run(
      () => updateCategoryOrder(orderedCategories),
      'Could not save category order'
    );
    if (succeeded) categoryOrderRequest.reload();
    setSavingCategoryOrder(false);
  };

  const runAndReload = async (change, fallbackMessage, productId = '') => {
    if (productId) setBusyId(productId);
    try {
      const succeeded = await action.run(change, fallbackMessage);
      if (succeeded) products.reload();
      return succeeded;
    } finally {
      if (productId) setBusyId('');
    }
  };

  const toggleActive = (product) =>
    runAndReload(
      () => updateProduct(product._id, { active: !product.active }),
      'Could not update product',
      product._id
    );

  const saveProductChanges = async (changes) => {
    const succeeded = await runAndReload(
      () => updateProduct(editingProduct._id, changes),
      'Could not update product',
      editingProduct._id
    );
    if (succeeded) setEditingProduct(null);
    return succeeded;
  };

  const removeProduct = (product) => {
    if (
      window.confirm(
        `Delete "${product.name}"? Products with order history will be deactivated instead.`
      )
    ) {
      runAndReload(
        () => deleteProduct(product._id),
        'Could not delete product',
        product._id
      );
    }
  };

  const isLoading = products.loading && allProducts.length === 0;

  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-10 pt-5 font-sans text-cm-ink lg:px-7">
      {/* Page Heading */}
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="m-0 text-[11px] font-extrabold uppercase tracking-[0.12em] text-cm-green">
            Catalog
          </p>
          <h1 className="m-0 mt-1 font-display text-[30px] font-bold leading-tight tracking-[-0.025em] text-cm-ink">
            Menu management
          </h1>
          <p className="m-0 mt-1 text-[13.5px] text-cm-muted">
            Manage items, prices, availability, and owner assignments across your cafe menu.
          </p>
        </div>

        <button
          type="button"
          onClick={() => products.reload()}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-cm-line bg-white px-3.5 text-[13px] font-bold text-cm-ink-soft shadow-[0_1px_2px_rgba(43,19,19,0.04)] transition hover:border-cm-line-strong hover:bg-cm-canvas hover:text-cm-forest"
        >
          <RefreshCw size={14} className={products.loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </header>

      {/* Summary KPI Strip */}
      <section className="mb-5 grid grid-cols-2 gap-3.5 xl:grid-cols-4" aria-label="Menu summary">
        <div className="flex items-center gap-3.5 rounded-2xl border border-cm-line bg-white px-4 py-3.5 shadow-cm-card">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cm-green-soft text-cm-forest">
            <UtensilsCrossed size={18} />
          </span>
          <div>
            <p className="m-0 text-[12px] font-semibold text-cm-muted">Total items</p>
            <strong className="text-[22px] font-extrabold leading-tight tabular-nums text-cm-ink">
              {stats.total}
            </strong>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-cm-line bg-white px-4 py-3.5 shadow-cm-card">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#ece3e3] text-[#621819]">
            <CheckCircle2 size={18} />
          </span>
          <div>
            <p className="m-0 text-[12px] font-semibold text-cm-muted">Active on menu</p>
            <strong className="text-[22px] font-extrabold leading-tight tabular-nums text-cm-ink">
              {stats.active}
            </strong>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-cm-line bg-white px-4 py-3.5 shadow-cm-card">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#ede5e5] text-[#7e1315]">
            <EyeOff size={18} />
          </span>
          <div>
            <p className="m-0 text-[12px] font-semibold text-cm-muted">Hidden items</p>
            <strong className="text-[22px] font-extrabold leading-tight tabular-nums text-cm-ink">
              {stats.inactive}
            </strong>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-cm-line bg-white px-4 py-3.5 shadow-cm-card">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cm-surface-warm text-cm-ink-soft">
            <LayoutGrid size={18} />
          </span>
          <div>
            <p className="m-0 text-[12px] font-semibold text-cm-muted">Categories</p>
            <strong className="text-[22px] font-extrabold leading-tight tabular-nums text-cm-ink">
              {stats.categories}
            </strong>
          </div>
        </div>
      </section>

      <section className="mb-5 rounded-2xl border border-cm-line bg-white p-5 shadow-cm-card">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="m-0 font-display text-[19px] font-bold text-cm-ink">Category display order</h2>
            <p className="m-0 mt-1 text-[13px] text-cm-muted">
              Move categories to set the order customers see on the menu.
            </p>
          </div>
          <button
            type="button"
            onClick={saveCategoryOrder}
            disabled={categoryOrderRequest.loading || !orderedCategories.length || savingCategoryOrder || savedOrderMatches}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border-0 bg-cm-forest px-4 text-[13px] font-bold text-white transition hover:bg-cm-forest-mid disabled:cursor-not-allowed disabled:opacity-50"
          >
            {savingCategoryOrder ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            Save order
          </button>
        </div>
        {orderedCategories.length ? (
          <ol className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2 xl:grid-cols-3">
            {orderedCategories.map((category, index) => (
              <li
                key={category}
                className="flex min-h-12 items-center gap-3 rounded-xl border border-cm-line bg-cm-canvas/45 px-3 py-2"
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-cm-green-soft text-xs font-extrabold tabular-nums text-cm-forest">
                  {index + 1}
                </span>
                <strong className="min-w-0 flex-1 truncate text-[13px] text-cm-ink">{category}</strong>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => moveCategory(index, -1)}
                    disabled={index === 0 || categoryOrderRequest.loading || savingCategoryOrder}
                    aria-label={`Move ${category} up`}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-cm-line bg-white text-cm-ink-soft transition hover:border-cm-green hover:text-cm-forest disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronUp size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveCategory(index, 1)}
                    disabled={index === orderedCategories.length - 1 || categoryOrderRequest.loading || savingCategoryOrder}
                    aria-label={`Move ${category} down`}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-cm-line bg-white text-cm-ink-soft transition hover:border-cm-green hover:text-cm-forest disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronDown size={16} />
                  </button>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="m-0 rounded-xl bg-cm-canvas px-4 py-3 text-[13px] text-cm-muted">
            Add products to create menu categories.
          </p>
        )}
      </section>

      {/* Main 2-column laptop workspace */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[350px_minmax(0,1fr)]">
        {/* Sticky Add Product Form */}
        <aside className="lg:sticky lg:top-5">
          <ProductForm
            owners={ownerList}
            categories={categories}
            onSave={(product) =>
              runAndReload(() => createProduct(product), 'Could not add product')
            }
          />
        </aside>

        {/* Products Catalog Table Card */}
        <section className="overflow-hidden rounded-2xl border border-cm-line bg-white shadow-cm-card">
          {/* Card Header & Filters */}
          <div className="flex flex-col gap-3 border-b border-cm-line px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-baseline gap-2.5">
                <h2 className="m-0 font-display text-[19px] font-bold tracking-[-0.015em] text-cm-ink">
                  Products
                </h2>
                <span className="rounded-full bg-cm-canvas px-2.5 py-0.5 text-[11.5px] font-bold tabular-nums text-cm-muted">
                  {filteredProducts.length}
                  {hasFilters ? ` of ${allProducts.length}` : ''}
                </span>
              </div>

              <div className="inline-flex rounded-xl border border-cm-line bg-cm-canvas/70 p-0.5" role="group" aria-label="Filter by status">
                {STATUS_FILTERS.map(({ key, label }) => {
                  const active = statusFilter === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setStatusFilter(key)}
                      className={`rounded-[9px] border-0 px-3 py-1.5 text-xs font-bold transition ${
                        active
                          ? 'bg-cm-forest text-[#fffdf8] shadow-[0_2px_6px_rgba(62,21,22,0.2)]'
                          : 'bg-transparent text-cm-ink-soft hover:text-cm-forest'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex min-w-[200px] flex-1 items-center">
                <Search size={15} className="pointer-events-none absolute left-3 text-cm-muted" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search items, category, or owner…"
                  aria-label="Search products"
                  className="min-h-10 w-full rounded-xl border border-cm-line bg-cm-canvas/45 pl-9 pr-8 text-[13.5px] font-medium text-cm-ink outline-none transition placeholder:font-normal placeholder:text-[#be6869] focus:border-cm-green focus:bg-white focus:shadow-[0_0_0_3px_rgba(99,35,36,0.11)]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2 grid h-6 w-6 place-items-center rounded-full border-0 bg-cm-surface-warm text-cm-ink-soft hover:bg-[#e1d5d5]"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              <select
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
                aria-label="Filter by category"
                className="min-h-10 rounded-xl border border-cm-line bg-cm-canvas/45 px-3 text-[13px] font-semibold text-cm-ink-soft outline-none transition focus:border-cm-green focus:bg-white"
              >
                <option value="all">All categories</option>
                {categories.map((cat) => (
                  <option value={cat} key={cat}>{cat}</option>
                ))}
              </select>

              <select
                value={ownerFilter}
                onChange={(event) => setOwnerFilter(event.target.value)}
                aria-label="Filter by owner"
                className="min-h-10 rounded-xl border border-cm-line bg-cm-canvas/45 px-3 text-[13px] font-semibold text-cm-ink-soft outline-none transition focus:border-cm-green focus:bg-white"
              >
                <option value="all">All owners</option>
                {ownerList.map(({ _id, name }) => (
                  <option value={_id} key={_id}>{name}</option>
                ))}
              </select>

              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-cm-line bg-white px-3 text-xs font-bold text-cm-forest transition hover:border-cm-green hover:bg-cm-green-soft"
                >
                  <X size={13} />
                  Reset
                </button>
              )}
            </div>

            <ErrorMessage>{action.error || categoryOrderRequest.error || products.error || owners.error}</ErrorMessage>
          </div>

          {/* Product Table */}
          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="divide-y divide-cm-line/70 px-5">
                {[0, 1, 2, 3, 4].map((row) => (
                  <div key={row} className="flex items-center gap-4 py-3.5">
                    <div className="cm-shimmer h-10 w-10 shrink-0 rounded-xl" />
                    <div className="flex-1 space-y-1.5">
                      <div className="cm-shimmer h-4 w-40 rounded-md" />
                      <div className="cm-shimmer h-3 w-24 rounded-md" />
                    </div>
                    <div className="cm-shimmer h-6 w-20 rounded-full" />
                    <div className="cm-shimmer h-5 w-14 rounded-md" />
                    <div className="cm-shimmer h-8 w-24 rounded-lg" />
                  </div>
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-cm-surface-warm text-cm-muted">
                  <Search size={20} />
                </span>
                <h3 className="m-0 font-display text-lg font-bold text-cm-ink">
                  {hasFilters ? 'No matching items' : 'Your menu is empty'}
                </h3>
                <p className="m-0 max-w-[320px] text-[13px] text-cm-muted">
                  {hasFilters
                    ? 'Try clearing your search or adjusting the category, owner, or status filters.'
                    : 'Use the form on the left to add your first Cafe Musafir menu item.'}
                </p>
                {hasFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-2 rounded-xl border border-cm-line-strong bg-white px-4 py-2 text-xs font-bold text-cm-forest transition hover:bg-cm-green-soft"
                  >
                    Show all products
                  </button>
                )}
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-[13.5px]">
                <thead>
                  <tr className="border-b border-cm-line bg-cm-canvas/55 text-[11px] font-bold uppercase tracking-[0.07em] text-cm-muted">
                    <th className="py-3 pl-5 pr-3">Item</th>
                    <th className="px-3 py-3">Category</th>
                    <th className="px-3 py-3">Owner</th>
                    <th className="px-3 py-3 text-right">Menu order</th>
                    <th className="px-3 py-3 text-right">Price</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cm-line/65">
                  {filteredProducts.map((product) => {
                    const { Icon, toneClass } = getCategoryMeta(product.category);
                    const isBusy = busyId === product._id;

                    return (
                      <tr
                        key={product._id}
                        className={`transition-colors hover:bg-cm-canvas/60 ${
                          product.active ? '' : 'bg-cm-canvas/30 opacity-75 hover:opacity-100'
                        }`}
                      >
                        {/* Item cell */}
                        <td className="py-2.5 pl-5 pr-3">
                          <div className="flex min-w-[200px] items-center gap-3">
                            <div
                              className={`grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl ${
                                product.imageUrl ? 'bg-cm-surface-warm' : toneClass
                              }`}
                            >
                              {product.imageUrl ? (
                                <img
                                  src={product.imageUrl}
                                  alt={product.name}
                                  loading="lazy"
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <Icon size={17} strokeWidth={1.9} />
                              )}
                            </div>
                            <div className="min-w-0">
                              <strong className="block truncate text-[14px] font-bold text-cm-ink">
                                {product.name}
                              </strong>
                              {product.description ? (
                                <span className="block max-w-[260px] truncate text-[12px] text-cm-muted">
                                  {product.description}
                                </span>
                              ) : (
                                <span className="block text-[11.5px] text-cm-muted/75">
                                  No description
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Category pill */}
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <span className="inline-flex items-center rounded-full border border-cm-line bg-cm-canvas px-2.5 py-1 text-[12px] font-semibold text-cm-ink-soft">
                            {product.category}
                          </span>
                        </td>

                        {/* Owner */}
                        <td className="whitespace-nowrap px-3 py-2.5 text-[13px] font-medium text-cm-ink-soft">
                          {product.owner?.name || '—'}
                        </td>

                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums text-cm-muted">
                          {product.menuOrder ?? '—'}
                        </td>

                        {/* Price */}
                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-extrabold tabular-nums text-cm-forest">
                          {formatMoney(product.price)}
                        </td>

                        {/* Interactive Status Toggle */}
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => toggleActive(product)}
                            title={
                              product.active
                                ? 'Click to hide from customer menu'
                                : 'Click to show on customer menu'
                            }
                            className={`inline-flex min-h-7 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-bold transition ${
                              product.active
                                ? 'border-[#e3bfc0] bg-[#eee7e7] text-[#621819] hover:bg-[#e5dada]'
                                : 'border-[#e4adae] bg-[#ede5e5] text-[#7e1315] hover:bg-[#e0d2d2]'
                            }`}
                          >
                            {isBusy ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  product.active ? 'bg-[#8a1f21]' : 'bg-[#c52023]'
                                }`}
                              />
                            )}
                            {product.active ? 'Active' : 'Hidden'}
                          </button>
                        </td>

                        {/* Horizontal Actions */}
                        <td className="whitespace-nowrap py-2.5 pl-3 pr-5">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setEditingProduct(product)}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-cm-line bg-white px-2.5 text-[12px] font-bold text-cm-ink-soft transition hover:border-cm-green hover:bg-cm-green-soft hover:text-cm-forest"
                            >
                              <Pencil size={13} />
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => removeProduct(product)}
                              aria-label={`Delete ${product.name}`}
                              title={`Delete ${product.name}`}
                              className="grid h-8 w-8 place-items-center rounded-lg border border-cm-line bg-white text-[#a93234] transition hover:border-[#e6b5b6] hover:bg-[#f8f5f5]"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>

      {editingProduct && (
        <EditProductModal
          product={editingProduct}
          owners={ownerList}
          categories={categories}
          onSave={saveProductChanges}
          onClose={() => setEditingProduct(null)}
        />
      )}
    </div>
  );
}
