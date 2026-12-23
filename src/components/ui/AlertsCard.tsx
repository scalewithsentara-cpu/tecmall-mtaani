import { useState } from 'react';
import { BellOff, BellRing } from 'lucide-react';
import { disableAlerts, enableAlerts, useAlertState } from '../../lib/push';

/** "Get an alert on this phone" switch, for shops (new enquiries), customers (replies) and My Gadgets (check-ups). */
export function AlertsCard({ who }: { who: 'shop' | 'customer' | 'gadget' }) {
  const [state, setState] = useAlertState();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (state === 'loading' || state === 'unsupported') return null;

  const what = { shop: 'a new enquiry or message arrives', customer: 'the shop replies', gadget: 'a check-up is due' }[who];
  const toggle = async () => {
    setBusy(true);
    setError(null);
    try {
      setState(state === 'on' ? await disableAlerts() : await enableAlerts());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Alerts could not be set up.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`flex flex-wrap items-center gap-3 rounded-2xl p-4 ${state === 'on' ? 'bg-emerald-50 text-emerald-900' : 'bg-brand-yellow/30 text-brand-navy'}`}>
      {state === 'on' ? <BellRing className="h-5 w-5 shrink-0" aria-hidden="true" /> : <BellOff className="h-5 w-5 shrink-0" aria-hidden="true" />}
      <p className="min-w-0 flex-1 text-sm">
        {state === 'on' && <>Alerts are on for this device. You'll get a notification when {what}.</>}
        {state === 'off' && <>Get a notification on this phone or computer when {what}. Free.</>}
        {state === 'denied' && <>Notifications are blocked for TechMtaani in this browser. Allow them in your browser's site settings to get alerts.</>}
        {state === 'ios-install' && <>On iPhone, alerts work after you add TechMtaani to your Home Screen: tap Share, then "Add to Home Screen", and open it from there.</>}
      </p>
      {(state === 'on' || state === 'off') && (
        <button type="button" className={state === 'on' ? 'text-sm font-semibold underline' : 'btn-primary py-2 text-sm'} disabled={busy} onClick={toggle}>
          {busy ? 'Please wait…' : state === 'on' ? 'Turn off' : 'Turn on alerts'}
        </button>
      )}
      {error && <p className="w-full text-sm font-medium text-red-700">{error}</p>}
    </div>
  );
}
