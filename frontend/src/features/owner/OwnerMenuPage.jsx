import { useState } from 'react';
import { Eye, EyeOff, RefreshCw } from 'lucide-react';
import { getOwnerProducts } from '../../api/products';
import { setOwnerProductActive } from '../../api/orders';
import ErrorMessage from '../../components/ErrorMessage';
import PageHeading from '../../components/PageHeading';
import { useAction } from '../../hooks/useAction';
import { useFetch } from '../../hooks/useFetch';
import { formatMoney } from '../../utils/format';

export default function OwnerMenuPage() {
  const { data: products, error, loading, reload } = useFetch(
    getOwnerProducts,
    'Could not load your menu items.'
  );
  const action = useAction();
  const [busyProduct, setBusyProduct] = useState('');

  const toggleProduct = async (product) => {
    setBusyProduct(product._id);
    const succeeded = await action.run(
      () => setOwnerProductActive(product._id, !product.active),
      'Could not update this product.'
    );
    if (succeeded) reload();
    setBusyProduct('');
  };

  return (
    <div className="page">
      <PageHeading eyebrow="Owner menu" title="My menu">
        <button className="secondary-button" onClick={reload} disabled={loading}>
          <RefreshCw size={16} /> {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </PageHeading>
      <ErrorMessage>{action.error || error}</ErrorMessage>
      <section className="panel">
        <div className="owner-orders-heading">
          <h2>Menu items</h2>
          <p>Show or hide your products on the customer menu.</p>
        </div>
        {products?.length ? (
          <div className="mt-3 divide-y divide-cm-line">
            {products.map((product) => (
              <div key={product._id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <strong className="block text-sm text-cm-ink">{product.name}</strong>
                  <span className="text-xs text-cm-muted">
                    {product.category} · {formatMoney(product.price)}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={loading || busyProduct === product._id}
                  onClick={() => toggleProduct(product)}
                  aria-label={`${product.active ? 'Hide' : 'Show'} ${product.name} on customer menu`}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-cm-line bg-white px-3 text-xs font-bold text-cm-forest hover:bg-cm-green-soft disabled:opacity-50"
                >
                  {product.active ? <Eye size={14} /> : <EyeOff size={14} />}
                  {product.active ? 'Active' : 'Hidden'}
                </button>
              </div>
            ))}
          </div>
        ) : products ? (
          <p className="empty-state">You have no menu items assigned.</p>
        ) : loading ? (
          <p className="page-loading">Loading your menu…</p>
        ) : null}
      </section>
    </div>
  );
}
