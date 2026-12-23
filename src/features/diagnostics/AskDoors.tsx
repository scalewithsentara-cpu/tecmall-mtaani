import { Link } from 'react-router-dom';
import { HeartPulse, MessageCircleQuestionMark, SearchCheck, Wrench, type LucideIcon } from 'lucide-react';
import { INTENTS, type Intent } from '../../../shared/diagnostics';
import type { Strings } from './i18n';

export const INTENT_ICONS: Record<Intent, LucideIcon> = {
  problem: Wrench,
  health: HeartPulse,
  meaning: MessageCircleQuestionMark,
  buying: SearchCheck,
};

/** The four ways in: something's wrong, check its health, what does this mean, before I buy. */
export function AskDoors({ t, active = null }: { t: Strings; active?: Intent | null }) {
  return (
    <nav aria-label={t.doorsLabel} className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {INTENTS.map((intent) => {
        const Icon = INTENT_ICONS[intent];
        const on = active === intent;
        return (
          <Link
            key={intent}
            to={`/diagnostics?ask=${intent}`}
            aria-current={on ? 'page' : undefined}
            className={`tap flex flex-col gap-3 rounded-2xl border p-4 ${
              on ? 'border-brand-blue bg-brand-blue text-white' : 'border-brand-navy/10 bg-surface-raised hover:border-brand-blue/40'
            }`}
          >
            <Icon className={`h-6 w-6 ${on ? 'text-white' : 'text-brand-blue'}`} aria-hidden="true" />
            <span>
              <span className="block font-bold leading-snug">{t.intents[intent].title}</span>
              <span className={`mt-0.5 block text-sm leading-snug ${on ? 'text-white/85' : 'text-ink-muted'}`}>{t.intents[intent].hint}</span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
