import { Link } from 'react-router-dom';
import { INTENTS, type Intent } from '../../../shared/diagnostics';
import type { Strings } from './i18n';

/** Stock photos (credits in docs/photos.md). Decorative: the title next to each says what it is. */
const PHOTOS: Record<Intent, string> = {
  problem: '/photos/cracked-phone.webp',
  health: '/photos/man-checking-phone.webp',
  meaning: '/photos/surprised-by-phone.webp',
  buying: '/photos/phone-shop.webp',
};

/** The four ways in, as big photos on the homepage. */
export function AskDoors({ t }: { t: Strings }) {
  return (
    <nav aria-label={t.doorsLabel} className="grid grid-cols-2 gap-x-3 gap-y-5 md:grid-cols-4 md:gap-x-5">
      {INTENTS.map((intent) => (
        <Link key={intent} to={`/diagnostics?ask=${intent}`} className="tap group block rounded-2xl">
          <img src={PHOTOS[intent]} alt="" width={640} height={480} className="aspect-[4/3] w-full rounded-2xl object-cover" />
          <span className="mt-2.5 block px-0.5 text-lg font-bold leading-tight group-hover:text-brand-blue">{t.intents[intent].title}</span>
          <span className="mt-0.5 block px-0.5 text-sm leading-snug text-ink-muted">{t.intents[intent].hint}</span>
        </Link>
      ))}
    </nav>
  );
}

/** The same four, small, for switching on the question page where the form matters most. */
export function AskSwitcher({ t, active }: { t: Strings; active: Intent | null }) {
  return (
    <nav aria-label={t.doorsLabel} className="grid grid-cols-2 gap-2 md:grid-cols-4">
      {INTENTS.map((intent) => {
        const on = active === intent;
        return (
          <Link
            key={intent}
            to={`/diagnostics?ask=${intent}`}
            aria-current={on ? 'page' : undefined}
            className={`tap flex items-center gap-2.5 rounded-2xl p-2 ${on ? 'bg-brand-blue text-white' : 'bg-surface-raised hover:text-brand-blue'}`}
          >
            <img src={PHOTOS[intent]} alt="" width={640} height={480} className="h-12 w-12 shrink-0 rounded-xl object-cover" />
            <span className="text-sm font-bold leading-tight">{t.intents[intent].title}</span>
          </Link>
        );
      })}
    </nav>
  );
}
