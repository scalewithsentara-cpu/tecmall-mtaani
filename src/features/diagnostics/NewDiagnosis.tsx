import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Camera, ImagePlus, Info, X } from 'lucide-react';
import {
  DEVICE_CATEGORIES,
  MAX_ATTACHMENTS,
  MAX_PROBLEM_LENGTH,
  MIN_PROBLEM_LENGTH,
  toIntent,
  type DeviceCategoryId,
  type Locale,
} from '../../../shared/diagnostics';
import { auth } from '../../lib/firebase';
import { useAuth } from '../auth/AuthProvider';
import { ensureUserProfile } from '../auth/userProfile';
import { parseBattery } from '../../../shared/gadgets';
import { createSession, DiagnoseError, type Session } from './data';
import { prepareImage } from './images';
import type { Strings } from './i18n';
import { AskSwitcher } from './AskDoors';
import { composeQuestion, guidedQuestions, type Answers, type GuidedQuestion } from './questions';

type Prefill = { device?: Session['device']; problem?: string; gadgetId?: string };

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
  const location = useLocation();
  // Kept from the first render: switching to another way in must not lose it.
  const [prefill] = useState(() => (location.state as { prefill?: Prefill } | null)?.prefill);
  const [params] = useSearchParams();
  const intent = toIntent(params.get('ask'));
  const [firstIntent] = useState(intent);
  // "Ask again with more detail" already holds the tapped answers as text.
  const askingAgain = Boolean(prefill?.device && prefill.problem) && intent === firstIntent;

  const [category, setCategory] = useState<DeviceCategoryId | null>(prefill?.device?.categoryId ?? null);
  const [brand, setBrand] = useState(prefill?.device?.brand ?? '');
  const [model, setModel] = useState(prefill?.device?.model ?? '');
  const [problem, setProblem] = useState(prefill?.problem ? prefill.problem + '\n\n' : '');
  const [answers, setAnswers] = useState<Answers>({});
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);

  const photosRef = useRef(photos);
  photosRef.current = photos;
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  // A message about one way in, or in the other language, does not fit the next.
  useEffect(() => setError(null), [intent, locale]);

  // The tap-to-answer questions differ by device, so those start from a phone.
  const device = category ?? (intent === 'health' || intent === 'buying' ? 'phone' : null);
  const questions = device && !askingAgain ? guidedQuestions(locale, intent, device) : [];
  const guided = questions.length > 0;
  const copy = intent ? t.intents[intent] : null;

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
    let text = problem.trim();
    if (guided) {
      const answered = questions.some((q) => answers[q.id]?.some((a) => a.trim()));
      if (!answered && !text && !model.trim() && photos.length === 0) {
        setError(t.tapAnswer);
        return;
      }
      text = composeQuestion(t.intents[intent!].title, questions, answers, text);
    } else if (intent === 'meaning' && photos.length > 0 && text.length < MIN_PROBLEM_LENGTH) {
      text = [t.photoOnlyQuestion, text].filter(Boolean).join(' ');
    } else if (text.length < MIN_PROBLEM_LENGTH) {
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

      // Changing the device means it is no longer about the saved gadget.
      const saved = prefill?.device;
      const sameGadget = saved && saved.categoryId === device && (saved.brand ?? '') === brand.trim() && (saved.model ?? '') === model.trim();
      const id = await createSession(current, {
        intent,
        gadgetId: (sameGadget && prefill?.gadgetId) || null,
        battery: questions.some((q) => q.id === 'battery') ? parseBattery(answers.battery?.[0]) : null,
        device: { categoryId: device, brand: clean(brand, 60), model: clean(model, 80), description: null },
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
    <div className="space-y-4">
      <AskSwitcher t={t} active={intent} />
      <form onSubmit={onSubmit} className="card space-y-5" noValidate>
        <fieldset>
          <legend className="font-semibold">{t.deviceQuestion}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {DEVICE_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                aria-pressed={device === c}
                className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                  device === c ? 'border-brand-blue bg-brand-blue text-white' : 'border-brand-navy/15 bg-surface hover:border-brand-blue'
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

        {questions.map((q) => (
          <GuidedField key={q.id} q={q} value={answers[q.id] ?? []} onChange={(v) => setAnswers((prev) => ({ ...prev, [q.id]: v }))} />
        ))}

        <label className="block">
          <span className="font-semibold">{copy?.question ?? t.problem}</span>
          <textarea
            className={`input mt-1 ${guided ? 'min-h-20' : 'min-h-32'}`}
            value={problem}
            onChange={(e) => setProblem(e.target.value)}
            placeholder={copy?.placeholder ?? t.problemPlaceholder}
            maxLength={MAX_PROBLEM_LENGTH}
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
              <Link to="/sign-in" state={{ from: intent ? `/diagnostics?ask=${intent}` : '/diagnostics' }} className="font-semibold text-brand-blue underline">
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
          {busy ? t.submitting : (copy?.submit ?? t.submit)}
          {!busy && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
        </button>
      </form>
    </div>
  );
}

const CHIP = 'rounded-full border px-3 py-1.5 text-sm font-medium transition';

function GuidedField({ q, value, onChange }: { q: GuidedQuestion; value: string[]; onChange: (v: string[]) => void }) {
  const hintId = q.hint ? `hint-${q.id}` : undefined;
  if (q.kind === 'text') {
    return (
      <label className="block">
        <span className="font-semibold">{q.label}</span>
        {q.hint && (
          <span id={hintId} className="block text-sm text-ink-muted">
            {q.hint}
          </span>
        )}
        <input
          className="input mt-1 sm:max-w-60"
          value={value[0] ?? ''}
          onChange={(e) => onChange([e.target.value])}
          placeholder={q.placeholder}
          maxLength={60}
          aria-describedby={hintId}
        />
      </label>
    );
  }
  function toggle(option: string) {
    const on = value.includes(option);
    if (q.kind === 'one') onChange(on ? [] : [option]);
    else onChange(on ? value.filter((v) => v !== option) : [...value, option]);
  }
  return (
    <fieldset aria-describedby={hintId}>
      <legend className="font-semibold">{q.label}</legend>
      {q.hint && (
        <p id={hintId} className="text-sm text-ink-muted">
          {q.hint}
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {q.options?.map((o) => (
          <button
            key={o}
            type="button"
            onClick={() => toggle(o)}
            aria-pressed={value.includes(o)}
            className={`${CHIP} ${value.includes(o) ? 'border-brand-blue bg-brand-blue text-white' : 'border-brand-navy/15 bg-surface hover:border-brand-blue'}`}
          >
            {o}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
