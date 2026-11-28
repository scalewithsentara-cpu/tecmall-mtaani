import { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { auth } from '../../lib/firebase';
import { preparePhoto } from '../marketplace/photos';

const MAX_PHOTOS = 6;
const messages: Record<string, string> = {
  unauthenticated: 'Please sign in again.',
  forbidden: 'Only the shop owner can change these photos.',
  no_shop: 'Save your shop details first.',
  unsupported_type: 'Use a JPG, PNG or WebP photo.',
  too_large: 'This photo is too big. Try a smaller one.',
  too_many: `You can add up to ${MAX_PHOTOS} photos. Remove one first.`,
  not_found: 'That photo no longer exists.',
};

async function call(method: 'POST' | 'DELETE', body: BodyInit, json = false) {
  const user = auth?.currentUser;
  if (!user) throw new Error(messages.unauthenticated);
  const res = await fetch('/api/provider-images', {
    method,
    headers: { authorization: `Bearer ${await user.getIdToken()}`, ...(json ? { 'content-type': 'application/json' } : {}) },
    body,
  }).catch(() => {
    throw new Error('No connection. Check your internet and try again.');
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; code?: string };
  if (!res.ok || !data.ok) throw new Error(messages[data.code ?? ''] ?? 'Something went wrong. Please try again.');
}

/** Logo and up to 6 shop photos. Uploads go straight to the server; the shop doc updates live. */
export function ShopPhotos({ logo, photos }: { logo: string | null; photos: string[] }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);

  const upload = async (kind: 'logo' | 'photo', file: File | undefined) => {
    if (!file) return;
    setBusy(kind);
    setError(null);
    try {
      const form = new FormData();
      form.append('kind', kind);
      form.append('file', await preparePhoto(file), file.name);
      await call('POST', form);
    } catch (err) {
      setError(err instanceof Error ? err.message : messages.unauthenticated);
    } finally {
      setBusy(null);
    }
  };
  const remove = async (url: string) => {
    setBusy(url);
    setError(null);
    try {
      await call('DELETE', JSON.stringify({ url }), true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="card space-y-4">
      <div>
        <h2 className="font-bold">Logo and photos</h2>
        <p className="text-sm text-ink-muted">Shops with photos of the counter, signboard and team get more trust. They save straight away.</p>
      </div>

      <div className="flex items-center gap-4">
        <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl bg-surface ring-1 ring-brand-navy/10">
          {logo ? <img src={logo} alt="Your logo" className="h-full w-full object-cover" /> : <span className="text-xs text-ink-muted">No logo</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-ghost py-2 text-sm" disabled={busy !== null} onClick={() => logoInput.current?.click()}>
            <ImagePlus className="h-4 w-4" aria-hidden="true" /> {busy === 'logo' ? 'Uploading…' : logo ? 'Change logo' : 'Add logo'}
          </button>
          {logo && (
            <button type="button" className="btn-ghost py-2 text-sm" disabled={busy !== null} onClick={() => remove(logo)} aria-label="Remove logo">
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
        <input ref={logoInput} type="file" accept="image/*" className="hidden" onChange={(e) => { upload('logo', e.target.files?.[0]); e.target.value = ''; }} />
      </div>

      <div>
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {photos.map((url) => (
            <li key={url} className="relative aspect-square overflow-hidden rounded-xl bg-surface">
              <img src={url} alt="" className="h-full w-full object-cover" />
              <button
                type="button"
                className="absolute right-1 top-1 rounded-lg bg-white/90 p-1.5 text-red-700 shadow"
                disabled={busy !== null}
                onClick={() => remove(url)}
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
                onClick={() => photoInput.current?.click()}
              >
                <span className="flex flex-col items-center gap-1">
                  <ImagePlus className="h-5 w-5" aria-hidden="true" />
                  {busy === 'photo' ? 'Uploading…' : 'Add photo'}
                </span>
              </button>
            </li>
          )}
        </ul>
        <input ref={photoInput} type="file" accept="image/*" className="hidden" onChange={(e) => { upload('photo', e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
