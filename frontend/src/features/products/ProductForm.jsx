import { useState } from 'react';
import { Check, ImageOff, Loader2, Plus, Save, Sparkles } from 'lucide-react';
import { getCategoryMeta } from '../customer/categoryMeta';

const EMPTY_FORM = {
  name: '',
  description: '',
  price: '',
  category: '',
  owner: '',
  imageUrl: '',
  menuOrder: '',
};

/** `onSave` must resolve to true when the product was saved. */
export default function ProductForm({
  owners = [],
  categories = [],
  onSave,
  product,
  onCancel,
  variant = 'panel',
}) {
  const [form, setForm] = useState(
    product
      ? {
          name: product.name,
          description: product.description || '',
          price: product.price,
          category: product.category,
          owner: product.owner?._id || product.owner || '',
          imageUrl: product.imageUrl || '',
          menuOrder: product.menuOrder ?? 0,
        }
      : EMPTY_FORM
  );
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [brokenImageUrl, setBrokenImageUrl] = useState('');

  const owner = form.owner || owners[0]?._id || '';
  const trimmedUrl = form.imageUrl.trim();
  const hasValidImage = Boolean(trimmedUrl) && brokenImageUrl !== trimmedUrl;
  const { Icon, toneClass } = getCategoryMeta(form.category);
  const datalistId = product ? `product-categories-${product._id}` : 'product-categories-new';

  const updateField = ({ target }) => {
    setForm((current) => ({ ...current, [target.name]: target.value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const ok = await onSave({
        ...form,
        name: form.name.trim(),
        description: form.description.trim(),
        category: form.category.trim(),
        imageUrl: trimmedUrl,
        price: Number(form.price),
        menuOrder: form.menuOrder === '' ? undefined : Number(form.menuOrder),
        owner,
        active: product ? product.active : true,
      });
      if (ok && !product) {
        setForm(EMPTY_FORM);
        setBrokenImageUrl('');
        setSavedFlag(true);
        setTimeout(() => setSavedFlag(false), 2200);
      }
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'min-h-10 w-full rounded-xl border border-cm-line bg-cm-canvas/45 px-3 py-2 text-[13.5px] font-medium text-cm-ink outline-none transition placeholder:font-normal placeholder:text-[#9c968a] focus:border-cm-green focus:bg-white focus:shadow-[0_0_0_3px_rgba(35,99,71,0.11)]';
  const labelClass = 'grid gap-1.5 text-[12px] font-bold tracking-[0.01em] text-cm-ink-soft';

  const isDialog = variant === 'dialog';

  return (
    <form
      onSubmit={submit}
      className={
        isDialog
          ? 'flex flex-col gap-3.5 font-sans text-cm-ink'
          : 'overflow-hidden rounded-2xl border border-cm-line bg-white font-sans text-cm-ink shadow-cm-card'
      }
    >
      {!isDialog && (
        <div className="flex items-center justify-between gap-2 border-b border-cm-line bg-cm-canvas/55 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-cm-forest text-[#fffdf8] shadow-[0_3px_8px_rgba(21,62,45,0.2)]">
              <Plus size={16} strokeWidth={2.4} />
            </span>
            <div>
              <h2 className="m-0 font-display text-[17px] font-bold leading-tight text-cm-ink">
                Add product
              </h2>
              <p className="m-0 text-[11.5px] text-cm-muted">Appears on the customer menu</p>
            </div>
          </div>
          {savedFlag && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#ddf2e5] px-2.5 py-0.5 text-[11px] font-bold text-[#186237]">
              <Check size={12} strokeWidth={2.8} /> Added
            </span>
          )}
        </div>
      )}

      <div className={isDialog ? 'flex flex-col gap-3.5' : 'flex flex-col gap-3.5 p-5'}>
        {/* Live card preview */}
        <div className="flex items-center gap-3 rounded-xl border border-dashed border-cm-line-strong bg-cm-canvas/60 p-2.5">
          <div
            className={`grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl ${
              hasValidImage ? 'bg-cm-surface-warm' : toneClass
            }`}
          >
            {hasValidImage ? (
              <img
                src={trimmedUrl}
                alt=""
                onError={() => setBrokenImageUrl(trimmedUrl)}
                className="h-full w-full object-cover"
              />
            ) : trimmedUrl && brokenImageUrl === trimmedUrl ? (
              <ImageOff size={18} className="text-[#9b2e26]" />
            ) : (
              <Icon size={20} strokeWidth={1.8} />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <Sparkles size={11} className="shrink-0 text-cm-muted" />
              <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-cm-muted">
                Menu preview
              </span>
            </div>
            <p className="m-0 truncate text-[13.5px] font-bold text-cm-ink">
              {form.name.trim() || 'Item name'}
            </p>
            <p className="m-0 truncate text-[11.5px] font-semibold tabular-nums text-cm-forest">
              {form.price !== '' ? `৳${Number(form.price || 0).toLocaleString('en-BD')}` : '৳0'}
              <span className="font-medium text-cm-muted">
                {' '}· {form.category.trim() || 'Category'}
              </span>
            </p>
          </div>
        </div>

        <label className={labelClass}>
          <span>Item name <span className="text-[#b5473e]">*</span></span>
          <input
            name="name"
            value={form.name}
            onChange={updateField}
            placeholder="e.g. Malai Tea"
            className={inputClass}
            required
          />
        </label>

        <label className={labelClass}>
          <span>Description <span className="font-medium text-cm-muted">(optional)</span></span>
          <textarea
            name="description"
            rows={2}
            value={form.description}
            onChange={updateField}
            placeholder="Short note shown under the item name"
            className={`${inputClass} min-h-[62px] resize-y leading-snug`}
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className={labelClass}>
            <span>Price <span className="text-[#b5473e]">*</span></span>
            <div className="relative flex items-center">
              <span className="pointer-events-none absolute left-3 text-sm font-bold text-cm-muted">
                ৳
              </span>
              <input
                name="price"
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={updateField}
                placeholder="0"
                className={`${inputClass} pl-7 tabular-nums`}
                required
              />
            </div>
          </label>

          <label className={labelClass}>
            <span>Category <span className="text-[#b5473e]">*</span></span>
            <input
              name="category"
              list={datalistId}
              value={form.category}
              onChange={updateField}
              placeholder="e.g. Tea"
              className={inputClass}
              required
            />
            <datalist id={datalistId}>
              {categories.map((cat) => (
                <option value={cat} key={cat} />
              ))}
            </datalist>
          </label>
        </div>

        <label className={labelClass}>
          <span>Customer menu sequence <span className="font-medium text-cm-muted">(lower numbers appear first)</span></span>
          <input
            name="menuOrder"
            type="number"
            min="0"
            step="1"
            value={form.menuOrder}
            onChange={updateField}
            placeholder="Assigned automatically for new items"
            className={`${inputClass} tabular-nums`}
          />
        </label>

        <label className={labelClass}>
          <span>Owner</span>
          <select
            name="owner"
            value={owner}
            onChange={updateField}
            className={inputClass}
          >
            {owners.map(({ _id, name }) => (
              <option value={_id} key={_id}>{name}</option>
            ))}
          </select>
        </label>

        <label className={labelClass}>
          <span>Image URL <span className="font-medium text-cm-muted">(optional)</span></span>
          <input
            name="imageUrl"
            value={form.imageUrl}
            onChange={(event) => {
              setBrokenImageUrl('');
              updateField(event);
            }}
            placeholder="https://…"
            className={inputClass}
          />
          {trimmedUrl && brokenImageUrl === trimmedUrl && (
            <span className="text-[11px] font-semibold text-[#9b2e26]">
              Could not preview this image URL — check the link.
            </span>
          )}
        </label>

        <div className="mt-1 flex items-center gap-2.5">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-cm-line-strong bg-white px-4 text-[13.5px] font-bold text-cm-ink transition hover:bg-cm-surface-warm"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border-0 bg-gradient-to-br from-cm-forest to-cm-green px-4 text-[13.5px] font-bold text-[#fffdf8] shadow-[0_4px_14px_rgba(21,62,45,0.2)] transition enabled:hover:brightness-105"
          >
            {saving ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Saving…
              </>
            ) : product ? (
              <>
                <Save size={15} />
                Save changes
              </>
            ) : (
              <>
                <Plus size={16} strokeWidth={2.5} />
                Add to menu
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
