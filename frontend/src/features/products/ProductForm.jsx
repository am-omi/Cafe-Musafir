import { useState } from 'react';

const EMPTY_FORM = { name: '', description: '', price: '', category: '', owner: '', imageUrl: '' };

/** `onSave` must resolve to true when the product was saved. */
export default function ProductForm({ owners, onSave, product, onCancel }) {
  const [form, setForm] = useState(product ? {
    name: product.name,
    description: product.description || '',
    price: product.price,
    category: product.category,
    owner: product.owner?._id || product.owner || '',
    imageUrl: product.imageUrl || ''
  } : EMPTY_FORM);
  const owner = form.owner || owners[0]?._id || '';

  const updateField = ({ target }) => setForm((current) => ({ ...current, [target.name]: target.value }));

  const submit = async (event) => {
    event.preventDefault();
    if (await onSave({ ...form, owner, active: product ? product.active : true }) && !product) setForm(EMPTY_FORM);
  };

  return (
    <form className="panel form-panel" onSubmit={submit}>
      <h2>{product ? 'Edit product' : 'Add product'}</h2>
      <label>Name<input name="name" value={form.name} onChange={updateField} required /></label>
      <label>Description<input name="description" value={form.description} onChange={updateField} /></label>
      <div className="form-row">
        <label>Price<input name="price" type="number" min="0" step="0.01" value={form.price} onChange={updateField} required /></label>
        <label>Category<input name="category" value={form.category} onChange={updateField} required /></label>
      </div>
      <label>
        Owner
        <select name="owner" value={owner} onChange={updateField}>
          {owners.map(({ _id, name }) => <option value={_id} key={_id}>{name}</option>)}
        </select>
      </label>
      <label>Image URL<input name="imageUrl" value={form.imageUrl} onChange={updateField} /></label>
      <div className="product-form-actions">
        {onCancel && <button className="secondary-button" type="button" onClick={onCancel}>Cancel</button>}
        <button className="primary-button" type="submit">{product ? 'Save changes' : 'Add to menu'}</button>
      </div>
    </form>
  );
}
