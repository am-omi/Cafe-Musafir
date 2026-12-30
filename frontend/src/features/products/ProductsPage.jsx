import { createProduct, getProducts, updateProduct } from '../../api/products';
import { getOwners } from '../../api/reports';
import ErrorMessage from '../../components/ErrorMessage';
import PageHeading from '../../components/PageHeading';
import { useAction } from '../../hooks/useAction';
import { useFetch } from '../../hooks/useFetch';
import { formatMoney } from '../../utils/format';
import ProductForm from './ProductForm';

export default function ProductsPage() {
  const products = useFetch(getProducts, 'Could not load menu products');
  const owners = useFetch(getOwners, 'Could not load owners');
  const action = useAction();

  const runAndReload = async (change, fallbackMessage) => {
    const succeeded = await action.run(change, fallbackMessage);
    if (succeeded) products.reload();
    return succeeded;
  };

  const toggleActive = (product) => runAndReload(
    () => updateProduct(product._id, { active: !product.active }),
    'Could not update product'
  );

  return (
    <div className="page">
      <PageHeading eyebrow="Catalog" title="Menu management" />
      <div className="management-grid">
        <ProductForm
          owners={owners.data || []}
          onSave={(product) => runAndReload(() => createProduct(product), 'Could not add product')}
        />
        <section className="panel">
          <h2>Products</h2>
          <ErrorMessage>{action.error || products.error || owners.error}</ErrorMessage>
          <div className="product-admin-list">
            {products.data?.map((product) => (
              <div key={product._id}>
                <div>
                  <strong>{product.name}</strong>
                  <span>{formatMoney(product.price)} · {product.owner?.name}</span>
                </div>
                <button onClick={() => toggleActive(product)}>{product.active ? 'Deactivate' : 'Activate'}</button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
