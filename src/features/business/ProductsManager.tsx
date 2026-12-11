import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Eye, EyeOff, ImagePlus, Package, Pencil, Plus, Trash2 } from 'lucide-react';
import { PRODUCT_CATEGORIES, PRODUCT_CATEGORY_NAMES, formatKes, type Availability, type Condition, type ProductCategoryId } from '../../../shared/catalog';
import { Spinner } from '../../components/ui/Spinner';
import { DeleteButton } from '../nearby/ServicesManager';
import type { MyBusiness } from '../nearby/myShop';
import { removePhoto, uploadPhoto } from '../marketplace/photos';
import { AvailabilityBadge } from '../marketplace/ui';
import { addProduct, deleteProduct, setProductFields, updateProduct, useMyProducts, type MyProduct, type ProductInput } from './products';

const MAX_PHOTOS = 10;
const CONDITIONS: { id: Condition; label: string }[] = [
  { id: 'new', label: 'New' },
  { id: 'refurbished', label: 'Refurbished' },
  { id: 'used', label: 'Used / ex-UK' },
];
const AVAILABILITY: { id: Availability; label: string }[] = [
  { id: 'in_stock', label: 'In stock' },
  { id: 'limited', label: 'Few left' },
  { id: 'on_order', label: 'On order' },
  { id: 'out_of_stock', label: 'Out of stock' },
];

/** A gadget seller's products: add, edit, photos, stock level, show/hide and delete. */
export function ProductsManager({ uid, business, startNew = false }: { uid: string; business: MyBusiness; startNew?: boolean }) {
  const products = useMyProducts(uid);
  // Right after sign-up the add-product form is already open, so the first listing is one step away.
  const [editing, setEditing] = useState<MyProduct | 'new' | null>(startNew ? 'new' : null);
  const [error, setError] = useState(false);

  const run = async (action: () => Promise<unknown>) => {
    setError(false);
    try {
      await action();
    } catch (err) {
      console.error('product', err);
      setError(true);
    }
  };

  if (products === undefined) return <Spinner label="Loading your products" />;
  const choices = business.productCategoryIds.length ? business.productCategoryIds : PRODUCT_CATEGORIES.map((c) => c.id);
  // The editor follows the live copy, so new photos show as soon as they upload.
  const live = editing && editing !== 'new' ? (products.find((p) => p.id === editing.id) ?? editing) : editing;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-muted">Shown products appear on the Marketplace with your name, location and contact buttons.</p>
        {editing === null && (
          <button type="button" className="btn-primary py-2" onClick={() => setEditing('new')}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Add a product
          </button>
        )}
      </div>

      {live !== null && (
        <ProductForm
          key={live === 'new' ? 'new' : live.id}
          initial={live === 'new' ? undefined : live}
          choices={choices}
          onCancel={() => setEditing(null)}
          onSave={async (input) => {
            if (live === 'new') {
              const id = await addProduct(uid, input, business);
              // Stay open so the seller can add photos straight away.
              setEditing({ ...input, id, imageUrls: [] });
            } else {
              await updateProduct(live.id, input, business);
              setEditing(null);
            }
          }}
        />
      )}

      {products.length === 0 && editing === null ? (
        <p className="card text-ink-muted">No products yet. Add what you sell with a price, for example "Samsung Galaxy A15, 128GB, KES 18,500".</p>
      ) : (
        <ul className="space-y-2">
          {products.map((p) => {
            const shown = p.status === 'active';
            return (
              <li key={p.id} className="card flex flex-wrap items-center gap-3 p-4">
                {p.imageUrls[0] ? (
                  <img src={p.imageUrls[0]} alt="" className="h-14 w-14 shrink-0 rounded-xl bg-white object-contain ring-1 ring-brand-navy/10" />
                ) : (
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-brand-blue-50 text-brand-blue">
                    <Package className="h-6 w-6" aria-hidden="true" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {p.title}
                    <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-semibold ${shown ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                      {shown ? 'Shown' : 'Hidden'}
                    </span>
                    {p.moderation && p.moderation !== 'ok' && (
                      <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">Removed by TechMtaani</span>
                    )}
                  </p>
                  <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                    <span>{p.price != null ? formatKes(p.price) : 'Price on request'}</span>
                    <AvailabilityBadge value={p.availability} />
                    {p.imageUrls.length === 0 && <span className="text-xs text-amber-700">No photo yet</span>}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  <label className="sr-only" htmlFor={`stock-${p.id}`}>
                    Stock for {p.title}
                  </label>
                  <select
                    id={`stock-${p.id}`}
                    className="input w-auto py-2 text-sm"
                    value={p.availability}
                    onChange={(e) => run(() => setProductFields(p.id, { availability: e.target.value as Availability }))}
                  >
                    {AVAILABILITY.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="btn-ghost px-3 py-2 text-sm" onClick={() => run(() => setProductFields(p.id, { status: shown ? 'paused' : 'active' }))}>
                    {shown ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                    {shown ? 'Hide' : 'Show'}
                  </button>
                  <button type="button" className="btn-ghost px-3 py-2 text-sm" onClick={() => setEditing(p)} aria-label={`Edit ${p.title}`}>
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <DeleteButton
                    title={p.title}
                    onConfirm={() =>
                      run(async () => {
                        // Remove the photo files too, then the product.
                        await Promise.all(p.imageUrls.map((u) => removePhoto(p.id, u).catch(() => undefined)));
                        await deleteProduct(p.id);
                        if (editing !== null && editing !== 'new' && editing.id === p.id) setEditing(null);
                      })
                    }
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-sm font-medium text-red-700">
          That didn't save. Check your connection and try again.
        </p>
      )}
    </div>
  );
}

function ProductForm({
  initial,
  choices,
  onSave,
  onCancel,
}: {
  initial?: MyProduct;
  choices: ProductCategoryId[];
  onSave: (p: ProductInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [categoryId, setCategoryId] = useState<ProductCategoryId>(initial?.categoryId ?? choices[0]);
  const [brand, setBrand] = useState(initial?.brand ?? '');
  const [model, setModel] = useState(initial?.model ?? '');
  const [condition, setCondition] = useState<Condition>(initial?.condition ?? 'new');
  const [price, setPrice] = useState(initial?.price != null ? String(initial.price) : '');
  const [availability, setAvailability] = useState<Availability>(initial?.availability ?? 'in_stock');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [show, setShow] = useState(initial ? initial.status === 'active' : true);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const amount = price.trim() ? Number(price.replace(/[^\d.]/g, '')) : null;
    if (!title.trim()) return setProblem('Give the product a name, e.g. Samsung Galaxy A15 128GB.');
    if (amount != null && (!Number.isFinite(amount) || amount < 0)) return setProblem('Enter the price as a number, e.g. 18500.');
    setBusy(true);
    setProblem(null);
    try {
      await onSave({ title, categoryId, brand, model, condition, price: amount, availability, description, status: show ? 'active' : 'paused' });
    } catch (err) {
      console.error('save product', err);
      setProblem("We couldn't save. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card space-y-4 ring-2 ring-brand-blue/30">
      <form onSubmit={submit} className="space-y-3" noValidate>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold">{initial ? 'Edit product' : 'New product'}</h3>
          {initial && initial.status === 'active' && (
            <Link to={`/marketplace/${initial.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-blue">
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> See it on the Marketplace
            </Link>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1 sm:col-span-2">
            <span className="text-sm font-semibold">Product name</span>
            <input className="input" value={title} maxLength={140} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Samsung Galaxy A15, 128GB, Blue" />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-semibold">Category</span>
            <select className="input" value={categoryId} onChange={(e) => setCategoryId(e.target.value as ProductCategoryId)}>
              {choices.map((c) => (
                <option key={c} value={c}>
                  {PRODUCT_CATEGORY_NAMES[c]}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-semibold">Price in KES (leave empty for "price on request")</span>
            <input className="input" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="18500" />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-semibold">Brand (optional)</span>
            <input className="input" value={brand} maxLength={60} onChange={(e) => setBrand(e.target.value)} placeholder="e.g. Samsung" />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-semibold">Model (optional)</span>
            <input className="input" value={model} maxLength={80} onChange={(e) => setModel(e.target.value)} placeholder="e.g. Galaxy A15" />
          </label>
        </div>
        <fieldset className="space-y-1">
          <legend className="text-sm font-semibold">Condition</legend>
          <Choices options={CONDITIONS} value={condition} onChange={setCondition} />
        </fieldset>
        <fieldset className="space-y-1">
          <legend className="text-sm font-semibold">Stock</legend>
          <Choices options={AVAILABILITY} value={availability} onChange={setAvailability} />
        </fieldset>
        <label className="block space-y-1">
          <span className="text-sm font-semibold">Details (optional)</span>
          <textarea
            className="input min-h-20"
            value={description}
            maxLength={8000}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Storage, colour, warranty, what's in the box…"
          />
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" className="h-4 w-4 accent-brand-blue" checked={show} onChange={(e) => setShow(e.target.checked)} />
          Show this product on the Marketplace
        </label>
        {problem && (
          <p role="alert" className="text-sm font-medium text-red-700">
            {problem}
          </p>
        )}
        <div className="flex gap-2">
          <button type="submit" className="btn-primary py-2" disabled={busy}>
            {busy ? 'Saving…' : initial ? 'Save product' : 'Save and add photos'}
          </button>
          <button type="button" className="btn-ghost py-2" onClick={onCancel}>
            {initial ? 'Done' : 'Cancel'}
          </button>
        </div>
      </form>
      {initial && <ProductPhotos id={initial.id} photos={initial.imageUrls} />}
    </div>
  );
}

function Choices<T extends string>({ options, value, onChange }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`rounded-full px-3.5 py-2 text-sm font-semibold transition ${value === o.id ? 'bg-brand-navy text-white' : 'bg-surface text-brand-navy ring-1 ring-brand-navy/15'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function ProductPhotos({ id, photos }: { id: string; photos: string[] }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const act = async (key: string, action: () => Promise<unknown>) => {
    setBusy(key);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="space-y-2 border-t border-brand-navy/10 pt-3" aria-label="Product photos">
      <p className="font-semibold">Photos</p>
      <p className="text-sm text-ink-muted">Clear photos sell faster. The first one is the cover. They save straight away.</p>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {photos.map((url) => (
          <li key={url} className="relative aspect-square overflow-hidden rounded-xl bg-white ring-1 ring-brand-navy/10">
            <img src={url} alt="" className="h-full w-full object-contain" />
            <button
              type="button"
              className="absolute right-1 top-1 rounded-lg bg-white/90 p-1.5 text-red-700 shadow"
              disabled={busy !== null}
              onClick={() => act(url, () => removePhoto(id, url))}
              aria-label="Remove photo"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </li>
        ))}
        {photos.length < MAX_PHOTOS && (
          <li>
            <button
              type="button"
              className="grid aspect-square w-full place-items-center rounded-xl border-2 border-dashed border-brand-navy/20 text-sm font-semibold text-brand-blue"
              disabled={busy !== null}
              onClick={() => input.current?.click()}
            >
              <span className="flex flex-col items-center gap-1">
                <ImagePlus className="h-5 w-5" aria-hidden="true" />
                {busy === 'upload' ? 'Uploading…' : 'Add photo'}
              </span>
            </button>
          </li>
        )}
      </ul>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) act('upload', () => uploadPhoto(id, file));
        }}
      />
      {error && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
