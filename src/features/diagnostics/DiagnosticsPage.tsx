import { Route, Routes } from 'react-router-dom';
import { MessageCircleQuestionMark } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { LOCALES } from '../../../shared/diagnostics';
import { useLocale } from './useLocale';
import { NewDiagnosis } from './NewDiagnosis';
import { History } from './History';
import { SessionView } from './SessionView';

/**
 * Ask about a gadget (brief 2.1, journey A, widened from faults to any question):
 * pick a way in or just ask → AI answer → fundi, marketplace or selling as the next step.
 * Problems also get "did this solve it?" for Successful Assistance Outcomes.
 */
export function DiagnosticsPage() {
  const { locale, setLocale, t } = useLocale();

  return (
    <div className="space-y-5" lang={locale === 'sw-KE' ? 'sw' : 'en'}>
      <PageHeader icon={MessageCircleQuestionMark} title={t.title} subtitle={t.subtitle}>
        <div role="group" aria-label={t.languageLabel} className="inline-flex rounded-xl bg-white/10 p-1 text-sm font-semibold">
          {LOCALES.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLocale(l)}
              aria-pressed={locale === l}
              className={`rounded-lg px-3 py-1.5 transition ${locale === l ? 'bg-white text-brand-navy' : 'text-white/80 hover:text-white'}`}
            >
              {l === 'en-KE' ? 'English' : 'Kiswahili'}
            </button>
          ))}
        </div>
      </PageHeader>

      <Routes>
        <Route
          index
          element={
            <>
              <NewDiagnosis locale={locale} t={t} />
              <History t={t} />
            </>
          }
        />
        <Route path=":sessionId" element={<SessionView t={t} />} />
      </Routes>
    </div>
  );
}
