import { useState, type FormEvent } from 'react';
import { CheckCircle2, ClipboardCheck } from 'lucide-react';
import { recordJob, type JobInput } from './data';

const WARRANTY_CHOICES: [number, string][] = [
  [0, 'No warranty'],
  [7, '7 days'],
  [14, '2 weeks'],
  [30, '1 month'],
  [90, '3 months'],
  [180, '6 months'],
  [365, '1 year'],
];

const CHECK_CHOICES: [number, string][] = [
  [0, 'No check needed'],
  [1, 'In 1 month'],
  [3, 'In 3 months'],
  [6, 'In 6 months'],
  [12, 'In 1 year'],
];

export type JobPrefill = {
  customerId?: string;
  customerName?: string;
  phone?: string;
  /** The customer already agreed to reminders on an earlier visit. */
  consent?: boolean;
  customerUid?: string | null;
  enquiryId?: string | null;
  device?: string;
};

/**
 * "Record job": the shop notes a repair or sale so the customer lands in its customer
 * list, with a warranty and a next check that drive the follow-up reminders.
 */
export function RecordJobForm({
  shopUid,
  shopName,
  offers,
  prefill,
  onDone,
  onCancel,
}: {
  shopUid: string;
  shopName: string;
  offers?: string[];
  prefill?: JobPrefill;
  onDone?: (jobId: string) => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(prefill?.customerName ?? '');
  const [phone, setPhone] = useState(prefill?.phone ?? '');
  const [consent, setConsent] = useState(prefill?.consent ?? false);
  const [kind, setKind] = useState<JobInput['kind']>(offers && !offers.includes('repairs') ? 'sale' : 'repair');
  const [device, setDevice] = useState(prefill?.device ?? '');
  const [work, setWork] = useState('');
  const [price, setPrice] = useState('');
  const [warrantyDays, setWarrantyDays] = useState(30);
  const [checkMonths, setCheckMonths] = useState(0);
  const [checkNote, setCheckNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const amount = price.trim() ? Number(price.replace(/[^\d.]/g, '')) : null;
    if (!name.trim()) return setProblem("Add the customer's name.");
    if (!device.trim()) return setProblem('Add the phone, laptop or gadget, e.g. Samsung A14.');
    if (amount != null && (!Number.isFinite(amount) || amount < 0)) return setProblem('Enter the price as a number, e.g. 2500.');
    if (phone.trim() && !consent) return setProblem('Tick the box to confirm the customer is happy to get reminders, or leave the number out.');
    setBusy(true);
    setProblem(null);
    try {
      const id = await recordJob({
        shopUid,
        shopName,
        customerId: prefill?.customerId,
        customerName: name,
        phone,
        consent,
        customerUid: prefill?.customerUid ?? null,
        enquiryId: prefill?.enquiryId ?? null,
        kind,
        device,
        work,
        price: amount,
        warrantyDays,
        checkMonths,
        checkNote,
      });
      setSaved(true);
      onDone?.(id);
    } catch (err) {
      console.error('record job', err);
      setProblem(err instanceof Error && !/permission|network|offline/i.test(err.message) ? err.message : "We couldn't save. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (saved)
    return (
      <p className="flex items-start gap-2 rounded-2xl bg-emerald-50 p-4 text-emerald-900">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <span>
          <strong>Saved to My customers.</strong> TechMtaani will remind you when it's time to follow up with {name.trim().split(/\s+/)[0]}.
        </span>
      </p>
    );

  return (
    <form onSubmit={submit} className="card space-y-3 ring-2 ring-brand-blue/30" noValidate>
      <h3 className="flex items-center gap-2 font-bold">
        <ClipboardCheck className="h-5 w-5 text-brand-blue" aria-hidden="true" /> Record a job or sale
      </h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className="text-sm font-semibold">Customer's name</span>
          <input className="input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="e.g. Amina Wanjiru" autoComplete="off" />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-semibold">Customer's phone (optional)</span>
          <input className="input" type="tel" inputMode="tel" value={phone} maxLength={20} onChange={(e) => setPhone(e.target.value)} placeholder="0712 345 678" autoComplete="off" />
        </label>
      </div>
      {phone.trim() && (
        <label className="flex items-start gap-2 rounded-xl bg-brand-blue-50 p-3 text-sm">
          <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-brand-blue" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>The customer is happy for my shop to send them reminders and offers on WhatsApp. They can say stop any time.</span>
        </label>
      )}
      <div className="flex gap-2" role="group" aria-label="Repair or sale">
        {(['repair', 'sale'] as const).map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`btn-ghost flex-1 py-2 ${kind === k ? 'border-brand-blue text-brand-blue' : ''}`}>
            {k === 'repair' ? 'Repair' : 'Sale'}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className="text-sm font-semibold">{kind === 'repair' ? 'Device' : 'Item sold'}</span>
          <input className="input" value={device} maxLength={80} onChange={(e) => setDevice(e.target.value)} placeholder={kind === 'repair' ? 'e.g. Samsung A14' : 'e.g. Tecno Spark 20'} />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-semibold">Price in KES (optional)</span>
          <input className="input" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="2500" />
        </label>
      </div>
      <label className="block space-y-1">
        <span className="text-sm font-semibold">{kind === 'repair' ? 'What you did (optional)' : 'Notes (optional)'}</span>
        <input className="input" value={work} maxLength={500} onChange={(e) => setWork(e.target.value)} placeholder={kind === 'repair' ? 'e.g. Replaced screen and battery' : 'e.g. With charger and cover'} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className="text-sm font-semibold">Warranty</span>
          <select className="input" value={warrantyDays} onChange={(e) => setWarrantyDays(Number(e.target.value))}>
            {WARRANTY_CHOICES.map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-semibold">Next check or service</span>
          <select className="input" value={checkMonths} onChange={(e) => setCheckMonths(Number(e.target.value))}>
            {CHECK_CHOICES.map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {checkMonths > 0 && (
        <label className="block space-y-1">
          <span className="text-sm font-semibold">What to check (optional)</span>
          <input className="input" value={checkNote} maxLength={120} onChange={(e) => setCheckNote(e.target.value)} placeholder="e.g. battery health, cleaning and new thermal paste" />
        </label>
      )}
      <p className="text-xs text-ink-muted">
        TechMtaani reminds you to thank the customer tomorrow, a week before the warranty ends, and when the check is due. Only your shop sees this customer.
      </p>
      {problem && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {problem}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" className="btn-primary py-2" disabled={busy}>
          {busy ? 'Saving…' : 'Save'}
        </button>
        {onCancel && (
          <button type="button" className="btn-ghost py-2" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
