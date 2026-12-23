import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { MessageCircleQuestionMark } from 'lucide-react';
import { isShareId, SHARED_ANSWER_REF, type SharedAnswer } from '../../../shared/sharedAnswers';
import { gadgetName } from '../../../shared/gadgets';
import { PageHeader } from '../../components/ui/PageHeader';
import { Spinner } from '../../components/ui/Spinner';
import { db } from '../../lib/firebase';
import { captureRef } from '../../lib/signupSource';
import { AnswerView } from './ResultView';
import { AskDoors } from './AskDoors';
import { STRINGS } from './i18n';
import { useLocale } from './useLocale';

/** techmtaani.online/a/<id>: an answer someone shared, and an invitation to ask your own. */
export function SharedAnswerPage() {
  const { shareId = '' } = useParams();
  const { t: mine } = useLocale();
  const [answer, setAnswer] = useState<SharedAnswer | null | 'failed' | undefined>(undefined);

  useEffect(() => {
    let live = true;
    setAnswer(undefined);
    if (!db || !isShareId(shareId)) {
      setAnswer(null);
      return;
    }
    getDoc(doc(db, 'sharedAnswers', shareId)).then(
      (snap) => {
        if (!live) return;
        setAnswer(snap.exists() ? (snap.data() as SharedAnswer) : null);
        // Counts the visit, and the questions this visitor goes on to ask.
        if (snap.exists()) captureRef(`?ref=${SHARED_ANSWER_REF}`);
      },
      (err) => {
        console.error('Could not load shared answer', err);
        if (live) setAnswer('failed');
      },
    );
    return () => {
      live = false;
    };
  }, [shareId]);

  if (answer === undefined) return <Spinner />;

  if (answer === null || answer === 'failed') {
    return (
      <div className="space-y-6">
        <div className="card space-y-3">
          <p>{answer === null ? mine.sharedGone : mine.errors.offline}</p>
          <Link to="/diagnostics" className="btn-primary">
            {mine.sharedCta}
          </Link>
        </div>
      </div>
    );
  }

  // The answer is written in one language, so the page around it follows.
  const t = STRINGS[answer.locale];
  const { categoryId } = answer.device;
  const name = gadgetName(answer.device) || (categoryId && categoryId !== 'other' ? t.devices[categoryId] : '');

  return (
    <div className="space-y-5" lang={answer.locale === 'sw-KE' ? 'sw' : 'en'}>
      <PageHeader icon={MessageCircleQuestionMark} title={name || t.sharedTitle} subtitle={t.sharedSubtitle}>
        <Link to="/diagnostics" className="btn-accent">
          {t.sharedCta}
        </Link>
      </PageHeader>

      <AnswerView result={answer.result} t={t} />
      <p className="rounded-xl bg-surface p-3 text-sm text-ink-muted">{answer.result.disclaimer}</p>

      <section className="space-y-4 pt-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">{t.sharedInviteTitle}</h2>
          <p className="mt-1 text-ink-muted">{t.sharedInviteBody}</p>
        </div>
        <AskDoors t={t} />
      </section>
    </div>
  );
}
