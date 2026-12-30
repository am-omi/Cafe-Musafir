import { useState } from 'react';
import { createProduct, deleteProduct, getProducts, updateProduct } from '../../api/products';
import { getOwners } from '../../api/reports';
import Dialog from '../../components/Dialog';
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
  const [editingProduct, setEditingProduct] = useState(null);

  const runAndReload = async (change, fallbackMessage) => {
    const succeeded = await action.run(change, fallbackMessage);
    if (succeeded) products.reload();
    return succeeded;
  };

  const toggleActive = (product) => runAndReload(
    () => updateProduct(product._id, { active: !product.active }),
    'Could not update product'
  );

  const saveProductChanges = async (changes) => {
    const succeeded = await runAndReload(
      () => updateProduct(editingProduct._id, changes),
      'Could not update product'
    );
    if (succeeded) setEditingProduct(null);
    return succeeded;
  };

  const removeProduct = (product) => {
    if (window.confirm(`Delete ${product.name}? Products with order history will be deactivated instead.`)) {
      runAndReload(() => deleteProduct(product._id), 'Could not delete product');
    }
  };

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
                <div className="product-admin-actions">
                  <button type="button" onClick={() => setEditingProduct(product)}>Edit</button>
                  <button type="button" className="product-delete-button" onClick={() => removeProduct(product)}>Delete</button>
                  <button type="button" onClick={() => toggleActive(product)}>{product.active ? 'Deactivate' : 'Activate'}</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
      {editingProduct && (
        <Dialog eyebrow="Catalog" title={`Edit ${editingProduct.name}`} onClose={() => setEditingProduct(null)}>
          <ProductForm
            key={editingProduct._id}
            product={editingProduct}
            owners={owners.data || []}
            onSave={saveProductChanges}
            onCancel={() => setEditingProduct(null)}
          />
        </Dialog>
      )}
    </div>
  );
}
