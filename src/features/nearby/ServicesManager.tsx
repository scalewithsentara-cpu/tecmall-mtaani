import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { SERVICE_CATEGORIES, SERVICE_CATEGORY_NAMES, formatKes } from '../../../shared/catalog';
import type { ServiceCategoryId } from '../../../shared/diagnostics';
import { Spinner } from '../../components/ui/Spinner';
import {
  addService,
  deleteService,
  setServiceStatus,
  updateService,
  useMyServices,
  type MyService,
  type ServiceInput,
} from './myShop';

/** A shop's price list: add, edit, show/hide (publish/unpublish) and delete services. */
export function ServicesManager({ uid, shopName, city, categories }: { uid: string; shopName: string; city: string; categories: ServiceCategoryId[] }) {
  const services = useMyServices(uid);
  const [editing, setEditing] = useState<MyService | 'new' | null>(null);
  const [error, setError] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setError(false);
    try {
      await action();
    } catch (err) {
      console.error('service', err);
      setError(true);
    }
  };

  if (services === undefined) return <Spinner label="Loading your services" />;

  const choices = categories.length ? categories : [...SERVICE_CATEGORIES];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-muted">Customers see your shown services and prices on your shop page and in search.</p>
        {editing === null && (
          <button type="button" className="btn-primary py-2" onClick={() => setEditing('new')}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Add a service
          </button>
        )}
      </div>

      {editing !== null && (
        <ServiceForm
          initial={editing === 'new' ? undefined : editing}
          choices={choices}
          onCancel={() => setEditing(null)}
          onSave={async (input) => {
            if (editing === 'new') await addService(uid, input, shopName, city);
            else await updateService(editing.id, input, shopName, city);
            setEditing(null);
          }}
        />
      )}

      {services.length === 0 && editing === null ? (
        <p className="card text-ink-muted">No services yet. Add what you fix and a starting price, for example "Phone screen replacement, from KES 2,500".</p>
      ) : (
        <ul className="space-y-2">
          {services.map((s) => {
            const shown = s.status === 'active';
            return (
              <li key={s.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {s.title}
                    <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-semibold ${shown ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                      {shown ? 'Shown' : 'Hidden'}
                    </span>
                    {s.moderation && s.moderation !== 'ok' && (
                      <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">Removed by TechMtaani</span>
                    )}
                  </p>
                  <p className="text-sm text-ink-muted">
                    {SERVICE_CATEGORY_NAMES[s.categoryId] ?? s.categoryId}
                    {s.priceFrom != null && ` · from ${formatKes(s.priceFrom)}`}
                    {s.turnaround && ` · ${s.turnaround}`}
                  </p>
                </div>
                <div className="flex gap-1">
                  <button type="button" className="btn-ghost px-3 py-2 text-sm" onClick={() => run(() => setServiceStatus(s.id, shown ? 'paused' : 'active'))}>
                    {shown ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                    {shown ? 'Hide' : 'Show'}
                  </button>
                  <button type="button" className="btn-ghost px-3 py-2 text-sm" onClick={() => setEditing(s)} aria-label={`Edit ${s.title}`}>
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <DeleteButton title={s.title} onConfirm={() => run(() => deleteService(s.id))} />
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

export function DeleteButton({ title, onConfirm }: { title: string; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false);
  if (asking)
    return (
      <span className="flex items-center gap-1">
        <button type="button" className="rounded-xl bg-red-600 px-3 py-2 text-sm font-semibold text-white" onClick={onConfirm}>
          Delete
        </button>
        <button type="button" className="btn-ghost px-3 py-2 text-sm" onClick={() => setAsking(false)}>
          Keep
        </button>
      </span>
    );
  return (
    <button type="button" className="btn-ghost px-3 py-2 text-sm" onClick={() => setAsking(true)} aria-label={`Delete ${title}`}>
      <Trash2 className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

function ServiceForm({
  initial,
  choices,
  onSave,
  onCancel,
}: {
  initial?: MyService;
  choices: ServiceCategoryId[];
  onSave: (s: ServiceInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [categoryId, setCategoryId] = useState<ServiceCategoryId>(initial?.categoryId ?? choices[0]);
  const [price, setPrice] = useState(initial?.priceFrom != null ? String(initial.priceFrom) : '');
  const [priceNote, setPriceNote] = useState(initial?.priceNote ?? '');
  const [turnaround, setTurnaround] = useState(initial?.turnaround ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [show, setShow] = useState(initial ? initial.status === 'active' : true);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const amount = price.trim() ? Number(price.replace(/[^\d.]/g, '')) : null;
    if (!title.trim()) return setProblem('Give the service a name.');
    if (amount != null && (!Number.isFinite(amount) || amount < 0)) return setProblem('Enter the starting price as a number, e.g. 2500.');
    setBusy(true);
    setProblem(null);
    try {
      await onSave({ title, categoryId, priceFrom: amount, priceNote, turnaround, description, status: show ? 'active' : 'paused' });
    } catch (err) {
      console.error('save service', err);
      setProblem("We couldn't save. Check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-3 ring-2 ring-brand-blue/30" noValidate>
      <h3 className="font-bold">{initial ? 'Edit service' : 'New service'}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className="text-sm font-semibold">Service name</span>
          <input className="input" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. iPhone screen replacement" />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-semibold">Type</span>
          <select className="input" value={categoryId} onChange={(e) => setCategoryId(e.target.value as ServiceCategoryId)}>
            {choices.map((c) => (
              <option key={c} value={c}>
                {SERVICE_CATEGORY_NAMES[c]}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-semibold">Starting price in KES (optional)</span>
          <input className="input" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="2500" />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-semibold">How long it takes (optional)</span>
          <input className="input" value={turnaround} maxLength={60} onChange={(e) => setTurnaround(e.target.value)} placeholder="e.g. Same day, 1-2 hours" />
        </label>
      </div>
      <label className="block space-y-1">
        <span className="text-sm font-semibold">Price note (optional)</span>
        <input className="input" value={priceNote} maxLength={140} onChange={(e) => setPriceNote(e.target.value)} placeholder="e.g. Final price depends on the model and parts" />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-semibold">Details (optional)</span>
        <textarea className="input min-h-20" value={description} maxLength={4000} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" className="h-4 w-4 accent-brand-blue" checked={show} onChange={(e) => setShow(e.target.checked)} />
        Show this service to customers
      </label>
      {problem && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {problem}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" className="btn-primary py-2" disabled={busy}>
          {busy ? 'Saving…' : 'Save service'}
        </button>
        <button type="button" className="btn-ghost py-2" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
