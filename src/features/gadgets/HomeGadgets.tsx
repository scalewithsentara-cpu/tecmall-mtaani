import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { BatteryMeter } from './Battery';
import { useMyGadgets } from './data';
import { GadgetCard } from './GadgetsPage';
import { GADGET_STRINGS } from './i18n';

/** Homepage: the person's gadgets, or an invitation to save the first one. English, like the homepage. */
export function HomeGadgets() {
  const { user, loading } = useAuth();
  const gadgets = useMyGadgets(user?.uid);
  const t = GADGET_STRINGS['en-KE'];
  // Waits for the answer, so people with gadgets never see the invitation flash past.
  if (loading || (user && !gadgets)) return null;

  if (gadgets?.length) {
    return (
      <section aria-labelledby="home-gadgets">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 id="home-gadgets" className="text-xl font-bold tracking-tight">
            {t.title}
          </h2>
          <Link to="/gadgets" className="font-semibold text-brand-blue">
            See all
          </Link>
        </div>
        <ul className="grid gap-3 md:grid-cols-2">
          {gadgets.slice(0, 2).map((g) => (
            <li key={g.id}>
              <GadgetCard gadget={g} locale="en-KE" t={t} />
            </li>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <Link to="/gadgets" className="tap flex flex-wrap items-center gap-x-8 gap-y-5 rounded-3xl bg-surface-raised p-6 sm:flex-nowrap sm:px-10 sm:py-8">
      <BatteryMeter percent={84} large />
      <span className="min-w-0 flex-1 basis-60">
        <span className="block text-2xl font-bold leading-tight tracking-tight">{t.homeTitle}</span>
        <span className="mt-1 block text-ink-muted">{t.homeBody}</span>
      </span>
      <span className="btn-primary">{t.homeCta}</span>
    </Link>
  );
}
