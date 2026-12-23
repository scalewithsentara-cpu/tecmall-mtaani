import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, HeartPulse } from 'lucide-react';
import type { Locale } from '../../../shared/diagnostics';
import { gadgetName } from '../../../shared/gadgets';
import { auth } from '../../lib/firebase';
import type { Session } from '../diagnostics/data';
import { checkFromSession, recordCheck, saveGadget, useMyGadgets } from './data';
import { GADGET_STRINGS } from './i18n';

const same = (a: string | null | undefined, b: string | null | undefined) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();

/** Under an answer: keep this gadget in My Gadgets, or add the check to one already there. */
export function SaveGadget({ session: s, locale }: { session: Session; locale: Locale }) {
  const t = GADGET_STRINGS[locale];
  const gadgets = useMyGadgets(s.uid);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const { categoryId, brand, model } = s.device;
  const intent = s.result?.intent;
  // Someone who is still deciding whether to buy does not own it yet.
  if (!gadgets || !categoryId || !(brand || model) || intent === 'buying') return null;

  const check = checkFromSession(s);
  const known =
    gadgets.find((g) => g.id === s.gadgetId || g.checks.some((c) => c.sessionId === s.id)) ??
    gadgets.find((g) => g.categoryId === categoryId && same(g.brand, brand) && same(g.model, model));
  const inHistory = known && (!check || known.checks.some((c) => c.sessionId === s.id));

  if (known && inHistory) {
    return (
      <section className="card flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 font-semibold">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" /> {t.saved}
        </p>
        <Link to={`/gadgets/${known.id}`} className="btn-ghost">
          {t.open.replace('{name}', gadgetName(known))}
        </Link>
      </section>
    );
  }

  async function save() {
    setBusy(true);
    setFailed(false);
    try {
      if (known) await recordCheck(known.id, check!);
      else await saveGadget(auth!.currentUser!, { categoryId: categoryId!, brand, model, name: null }, locale, check);
    } catch (err) {
      console.error('Could not save gadget', err);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl bg-brand-yellow p-5 text-brand-navy">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <HeartPulse className="h-5 w-5" aria-hidden="true" /> {t.promptTitle}
      </h2>
      <p className="mt-1">{t.promptBody}</p>
      <button type="button" className="btn-primary mt-4" onClick={save} disabled={busy}>
        {busy ? t.saving : known ? t.promptAdd.replace('{name}', gadgetName(known)) : t.promptSave.replace('{name}', gadgetName({ brand, model }))}
      </button>
      {failed && (
        <p role="alert" className="mt-3 text-sm font-medium text-red-700">
          {t.saveFailed}
        </p>
      )}
    </section>
  );
}
