import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Camera, ImagePlus, Lock, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Spinner } from '../../components/ui/Spinner';
import { PRODUCT_CATEGORIES } from '../../../shared/catalog';
import { useAuth } from '../auth/AuthProvider';
import { useListings, type Listing } from './data';
import { removePhoto, uploadPhoto } from './photos';
import { CategoryIcon, priceText } from './ui';

const categoryOrder = new Map<string, number>(PRODUCT_CATEGORIES.map((c, i) => [c.id, i]));

/** Admin page for adding and removing product photos (testing phase and beyond). */
export function PhotosPage() {
  const { hasRole, loading: authLoading, user } = useAuth();
  const { data, loading } = useListings();
  const [params] = useSearchParams();
  const focus = params.get('product');
  const [missingOnly, setMissingOnly] = useState(false);
  // Local copy of each listing's photos, so uploads show at once without a reload.
  const [photos, setPhotos] = useState<Record<string, string[]>>({});

  useEffect(() => {
    setPhotos(Object.fromEntries(data.map((l) => [l.id, l.imageUrls ?? []])));
  }, [data]);

  const shown = useMemo(
    () =>
      [...data]
        .filter((l) => !missingOnly || (photos[l.id]?.length ?? 0) === 0)
        .sort(
          (a, b) =>
            Number(b.id === focus) - Number(a.id === focus) ||
            (categoryOrder.get(a.categoryId) ?? 99) - (categoryOrder.get(b.categoryId) ?? 99) ||
            a.title.localeCompare(b.title),
        ),
    [data, missingOnly, photos, focus],
  );

  if (authLoading || loading) return <Spinner label="Loading products" />;

  if (!hasRole('admin'))
    return (
      <div className="space-y-4">
        <BackLink />
        <div className="card flex items-start gap-3">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-brand-blue" aria-hidden="true" />
          <p>
            Only TechMtaani admins can manage product photos.{' '}
            {!user || user.isAnonymous ? (
              <Link to="/sign-in" className="font-semibold text-brand-blue">
                Sign in
              </Link>
            ) : (
              'Ask an admin to give your account access.'
            )}
          </p>
        </div>
      </div>
    );

  const withPhotos = data.filter((l) => (photos[l.id]?.length ?? 0) > 0).length;

  return (
    <div className="space-y-5">
      <BackLink />
      <PageHeader icon={Camera} title="Product photos" subtitle={`${withPhotos} of ${data.length} products have photos. The first photo is the one shoppers see first.`} />

      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" className="h-4 w-4 accent-brand-blue" checked={missingOnly} onChange={(e) => setMissingOnly(e.target.checked)} />
        Show only products without photos
      </label>

      <ul className="space-y-3">
        {shown.map((l) => (
          <li key={l.id}>
            <PhotoRow
              listing={l}
              urls={photos[l.id] ?? []}
              highlight={l.id === focus}
              onChange={(urls) => setPhotos((p) => ({ ...p, [l.id]: urls }))}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function PhotoRow({ listing: l, urls, highlight, onChange }: { listing: Listing; urls: string[]; highlight: boolean; onChange: (urls: string[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setError(null);
    let current = urls;
    const list = [...files].slice(0, Math.max(0, 10 - current.length));
    for (const [i, file] of list.entries()) {
      setBusy(`Uploading ${i + 1} of ${list.length}…`);
      try {
        const url = await uploadPhoto(l.id, file);
        current = [...current, url];
        onChange(current);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Upload failed.');
        break;
      }
    }
    setBusy(null);
    if (input.current) input.current.value = '';
  };

  const remove = async (url: string) => {
    setError(null);
    setBusy('Removing…');
    try {
      await removePhoto(l.id, url);
      onChange(urls.filter((u) => u !== url));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove the photo.');
    }
    setBusy(null);
  };

  return (
    <article className={`card space-y-3 ${highlight ? 'ring-2 ring-brand-blue' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-blue-50 text-brand-blue">
            <CategoryIcon id={l.categoryId} className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <Link to={`/marketplace/${l.id}`} className="block truncate font-semibold hover:text-brand-blue">
              {l.title}
            </Link>
            <p className="text-sm text-ink-muted">
              {priceText(l.price)} · {urls.length} photo{urls.length === 1 ? '' : 's'}
            </p>
          </div>
        </div>
        <button type="button" className="btn-primary shrink-0 px-3 py-2 text-sm" disabled={Boolean(busy) || urls.length >= 10} onClick={() => input.current?.click()}>
          <ImagePlus className="h-4 w-4" aria-hidden="true" /> Add photos
        </button>
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => void add(e.target.files)} />
      </div>

      {urls.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {urls.map((url, i) => (
            <div key={url} className="relative shrink-0">
              <img src={url} alt={`${l.title}, photo ${i + 1}`} className="h-24 w-24 rounded-xl bg-white object-contain ring-1 ring-brand-navy/10" />
              {i === 0 && <span className="absolute left-1 top-1 rounded-md bg-brand-navy/80 px-1.5 text-[10px] font-semibold text-white">Cover</span>}
              <button
                type="button"
                onClick={() => void remove(url)}
                disabled={Boolean(busy)}
                aria-label={`Remove photo ${i + 1}`}
                className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-white/90 text-red-600 shadow ring-1 ring-red-100 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}

      {busy && <p className="text-sm text-ink-muted" role="status">{busy}</p>}
      {error && <p className="text-sm font-semibold text-red-600" role="alert">{error}</p>}
    </article>
  );
}

function BackLink() {
  return (
    <Link to="/marketplace" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-blue">
      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Marketplace
    </Link>
  );
}
