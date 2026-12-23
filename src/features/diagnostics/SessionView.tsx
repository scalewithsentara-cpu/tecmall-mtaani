import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, RotateCcw, Trash2 } from 'lucide-react';
import { Spinner } from '../../components/ui/Spinner';
import { useAuth } from '../auth/AuthProvider';
import { deleteSession, DiagnoseError, requestDiagnosis, watchSession, type Session } from './data';
import { ResultView } from './ResultView';
import { OutcomePanel } from './OutcomePanel';
import type { Strings } from './i18n';

/** A session is retried automatically only if it was just created (not on every revisit). */
const AUTO_START_MS = 10 * 60 * 1000;

export function SessionView({ t }: { t: Strings }) {
  const { sessionId = '' } = useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const justCreated = Boolean((useLocation().state as { justCreated?: boolean } | null)?.justCreated);

  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (!user) return;
    return watchSession(sessionId, setSession, () => setSession(null));
  }, [sessionId, user]);

  const start = useCallback(async () => {
    setRequesting(true);
    setError(null);
    try {
      await requestDiagnosis(sessionId);
    } catch (err) {
      const code = err instanceof DiagnoseError ? err.code : 'unknown';
      if (code !== 'in_progress') setError(t.errors[code]);
    } finally {
      setRequesting(false);
    }
  }, [sessionId, t]);

  useEffect(() => {
    if (!session || started.current || session.status !== 'submitted') return;
    const age = Date.now() - (session.createdAt?.toMillis() ?? Date.now());
    if (justCreated || age < AUTO_START_MS) {
      started.current = true;
      void start();
    }
  }, [session, justCreated, start]);

  if (loading || (user && session === undefined)) return <Spinner />;
  if (!user || session === null) {
    return (
      <div className="card space-y-3">
        <p>{t.notFound}</p>
        <Link to="/diagnostics" className="btn-ghost">
          {t.newDiagnosis}
        </Link>
      </div>
    );
  }
  if (!session) return <Spinner />;

  const waiting = session.status === 'analysing' || (session.status === 'submitted' && requesting);

  return (
    <div className="space-y-4">
      <Link to="/diagnostics" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-blue">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {t.newDiagnosis}
      </Link>

      <div className="card">
        <p className="text-sm text-ink-muted">
          {[session.device?.categoryId && t.devices[session.device.categoryId], session.device?.brand, session.device?.model]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <p className="mt-1 whitespace-pre-line">{session.problem}</p>
      </div>

      {waiting && (
        <div role="status" className="card flex flex-col items-center gap-3 py-10 text-center">
          <span className="h-8 w-8 animate-spin rounded-full border-4 border-brand-blue/20 border-t-brand-blue" aria-hidden="true" />
          <p className="font-semibold">{t.analysing}</p>
          <p className="text-sm text-ink-muted">{t.analysingHint}</p>
        </div>
      )}

      {!waiting && (session.status === 'failed' || session.status === 'submitted') && (
        <div className="card space-y-3">
          <p role="alert" className="font-medium text-red-700">
            {error ?? t.errors.ai_failed}
          </p>
          <button type="button" className="btn-primary" onClick={start} disabled={requesting}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> {t.retry}
          </button>
        </div>
      )}

      {session.status === 'completed' && session.result && (
        <>
          <ResultView session={session} t={t} />
          {session.result.inScope && <OutcomePanel session={session} t={t} />}
        </>
      )}

      <button
        type="button"
        onClick={async () => {
          if (!confirmDelete) {
            setConfirmDelete(true);
            return;
          }
          setDeleteFailed(false);
          try {
            await deleteSession(session);
            navigate('/diagnostics', { replace: true });
          } catch (err) {
            console.error('Could not delete question', err);
            setDeleteFailed(true);
          }
        }}
        className="inline-flex items-center gap-2 text-sm font-medium text-ink-muted hover:text-red-700"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" /> {confirmDelete ? t.deleteConfirm : t.deleteSession}
      </button>
      {deleteFailed && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {t.errors.unknown}
        </p>
      )}
    </div>
  );
}
