import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Camera, ImagePlus, Info, X } from 'lucide-react';
import {
  DEVICE_CATEGORIES,
  MAX_ATTACHMENTS,
  MAX_PROBLEM_LENGTH,
  MIN_PROBLEM_LENGTH,
  type DeviceCategoryId,
  type Locale,
} from '../../../shared/diagnostics';
import { auth } from '../../lib/firebase';
import { useAuth } from '../auth/AuthProvider';
import { ensureUserProfile } from '../auth/userProfile';
import { createSession, DiagnoseError, type Session } from './data';
import { prepareImage } from './images';
import type { Strings } from './i18n';

type Prefill = { device?: Session['device']; problem?: string };

type Photo = { blob: Blob; url: string };

const PHOTO_TILE =
  'grid h-24 w-24 place-items-center rounded-xl border-2 border-dashed border-brand-navy/20 text-ink-muted transition hover:border-brand-blue hover:text-brand-blue';

function clean(value: string, max: number): string | null {
  const v = value.trim().slice(0, max);
  return v || null;
}

export function NewDiagnosis({ locale, t }: { locale: Locale; t: Strings }) {
  const { user, configured, signInAnonymously } = useAuth();
  const navigate = useNavigate();
  const prefill = (useLocation().state as { prefill?: Prefill } | null)?.prefill;

  const [category, setCategory] = useState<DeviceCategoryId>(prefill?.device?.categoryId ?? 'phone');
  const [brand, setBrand] = useState(prefill?.device?.brand ?? '');
  const [model, setModel] = useState(prefill?.device?.model ?? '');
  const [problem, setProblem] = useState(prefill?.problem ? prefill.problem + '\n\n' : '');
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);

  const photosRef = useRef(photos);
  photosRef.current = photos;
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  const isGuest = !user || user.isAnonymous;

  async function addFiles(files: FileList | null, input: HTMLInputElement | null) {
    if (!files) return;
    setError(null);
    const room = MAX_ATTACHMENTS - photos.length;
    const next: Photo[] = [];
    for (const file of Array.from(files).slice(0, room)) {
      try {
        const blob = await prepareImage(file);
        next.push({ blob, url: URL.createObjectURL(blob) });
      } catch {
        setError(t.errors.bad_attachments);
      }
    }
    setPhotos((prev) => [...prev, ...next].slice(0, MAX_ATTACHMENTS));
    if (input) input.value = '';
  }

  function removePhoto(i: number) {
    setPhotos((prev) => {
      URL.revokeObjectURL(prev[i].url);
      return prev.filter((_, j) => j !== i);
    });
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const text = problem.trim();
    if (text.length < MIN_PROBLEM_LENGTH) {
      setError(t.problemTooShort);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // Guests get an anonymous account so the session has an owner the rules can check.
      if (!auth?.currentUser) await signInAnonymously();
      const current = auth?.currentUser;
      if (!current) throw new DiagnoseError('unauthenticated');
      await ensureUserProfile(current);

      const id = await createSession(current, {
        device: { categoryId: category, brand: clean(brand, 60), model: clean(model, 80), description: null },
        problem: text.slice(0, MAX_PROBLEM_LENGTH),
        locale,
        images: photos.map((p) => p.blob),
      });
      navigate(`/diagnostics/${id}`, { state: { justCreated: true } });
    } catch (err) {
      console.error('Could not start diagnosis', err);
      const code = err instanceof DiagnoseError ? err.code : 'unknown';
      setError(t.errors[code]);
      setBusy(false);
    }
  }

  if (!configured) {
    return <div className="card text-ink-muted">{t.errors.not_configured}</div>;
  }

  return (
    <form onSubmit={onSubmit} className="card space-y-5" noValidate>
      <fieldset>
        <legend className="font-semibold">{t.deviceQuestion}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {DEVICE_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              aria-pressed={category === c}
              className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                category === c ? 'border-brand-blue bg-brand-blue text-white' : 'border-brand-navy/15 bg-surface hover:border-brand-blue'
              }`}
            >
              {t.devices[c]}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-semibold">{t.brand}</span>
          <input className="input mt-1" value={brand} onChange={(e) => setBrand(e.target.value)} placeholder={t.brandPlaceholder} maxLength={60} />
        </label>
        <label className="block">
          <span className="text-sm font-semibold">{t.model}</span>
          <input className="input mt-1" value={model} onChange={(e) => setModel(e.target.value)} placeholder={t.modelPlaceholder} maxLength={80} />
        </label>
      </div>

      <label className="block">
        <span className="font-semibold">{t.problem}</span>
        <textarea
          className="input mt-1 min-h-32"
          value={problem}
          onChange={(e) => setProblem(e.target.value)}
          placeholder={t.problemPlaceholder}
          maxLength={MAX_PROBLEM_LENGTH}
          required
        />
      </label>

      <div>
        <p className="font-semibold">{t.photos}</p>
        <p className="text-sm text-ink-muted">{t.photosHint}</p>
        <div className="mt-2 flex flex-wrap gap-3">
          {photos.map((p, i) => (
            <div key={p.url} className="relative">
              <img src={p.url} alt="" className="h-24 w-24 rounded-xl object-cover ring-1 ring-brand-navy/10" />
              <button
                type="button"
                onClick={() => removePhoto(i)}
                aria-label={t.removePhoto}
                className="absolute -right-2 -top-2 grid h-7 w-7 place-items-center rounded-full bg-brand-navy text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
          {photos.length < MAX_ATTACHMENTS && (
            <>
              <button type="button" onClick={() => cameraInput.current?.click()} className={PHOTO_TILE}>
                <span className="flex flex-col items-center gap-1 text-xs font-medium">
                  <Camera className="h-6 w-6" aria-hidden="true" />
                  {t.takePhoto}
                </span>
              </button>
              <button type="button" onClick={() => fileInput.current?.click()} className={PHOTO_TILE}>
                <span className="flex flex-col items-center gap-1 text-xs font-medium">
                  <ImagePlus className="h-6 w-6" aria-hidden="true" />
                  {t.addPhoto}
                </span>
              </button>
            </>
          )}
          {/* Opens the back camera on phones; on computers it is a normal file picker. */}
          <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={(e) => addFiles(e.target.files, e.target)} />
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
            multiple
            hidden
            onChange={(e) => addFiles(e.target.files, e.target)}
          />
        </div>
      </div>

      {isGuest && (
        <p className="flex gap-2 rounded-xl bg-brand-blue-50 p-3 text-sm text-brand-navy">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-blue" aria-hidden="true" />
          <span>
            {t.guestNote}{' '}
            <Link to="/sign-in" state={{ from: '/diagnostics' }} className="font-semibold text-brand-blue underline">
              {t.createAccount}
            </Link>
          </span>
        </p>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">
          {error}
        </p>
      )}

      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={busy}>
        {busy ? t.submitting : t.submit}
        {!busy && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
      </button>
    </form>
  );
}
