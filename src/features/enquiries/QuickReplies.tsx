import { useEffect, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { Plus, Settings2, X, Zap } from 'lucide-react';
import { db } from '../../lib/firebase';

const MAX = 20;
const STARTERS = [
  "Thanks for your message. Please bring the device in and we'll check it for free.",
  'Yes, we can fix that. It usually takes about 1 hour.',
  "We're open today until 6pm. Ask for the technician when you arrive.",
];

function useQuickReplies(uid: string) {
  const [list, setList] = useState<string[] | null>(null);
  useEffect(() => {
    if (!db) return;
    return onSnapshot(
      doc(db, 'providers', uid, 'private', 'settings'),
      (snap) => setList(snap.exists() ? ((snap.get('quickReplies') as string[]) ?? []) : []),
      () => setList([]),
    );
  }, [uid]);
  const save = async (next: string[]) => {
    if (!db) return;
    await setDoc(doc(db, 'providers', uid, 'private', 'settings'), { quickReplies: next.slice(0, MAX), updatedAt: serverTimestamp() });
  };
  return { list, save };
}

/** One-tap answers a shop sends often. Tapping one puts it in the reply box to edit or send. */
export function QuickReplies({ uid, onPick }: { uid: string; onPick: (text: string) => void }) {
  const { list, save } = useQuickReplies(uid);
  const [managing, setManaging] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState(false);
  if (list === null) return null;

  const run = (next: string[]) => {
    setError(false);
    save(next).catch(() => setError(true));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">
          <Zap className="h-3.5 w-3.5" aria-hidden="true" /> Quick replies
        </span>
        <button type="button" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-blue" onClick={() => setManaging((m) => !m)}>
          <Settings2 className="h-3.5 w-3.5" aria-hidden="true" /> {managing ? 'Done' : 'Edit'}
        </button>
      </div>

      {list.length === 0 && !managing ? (
        <p className="text-sm text-ink-muted">
          Save answers you type often.{' '}
          <button type="button" className="font-semibold text-brand-blue underline" onClick={() => run(STARTERS)}>
            Add 3 examples
          </button>{' '}
          or{' '}
          <button type="button" className="font-semibold text-brand-blue underline" onClick={() => setManaging(true)}>
            write your own
          </button>
          .
        </p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {list.map((text, i) => (
            <li key={i} className="flex max-w-full items-center">
              <button
                type="button"
                className="max-w-full truncate rounded-full bg-brand-blue-50 px-3 py-1.5 text-left text-sm font-medium text-brand-navy hover:bg-brand-blue hover:text-white"
                title={text}
                onClick={() => onPick(text)}
              >
                {text}
              </button>
              {managing && (
                <button type="button" className="ml-1 rounded-full p-1 text-red-700" aria-label={`Delete quick reply: ${text}`} onClick={() => run(list.filter((_, j) => j !== i))}>
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {managing && list.length < MAX && (
        <div className="flex gap-2">
          <input
            className="input py-2 text-sm"
            value={draft}
            maxLength={500}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="e.g. We're at Sarit Centre, 2nd floor, shop 14"
            aria-label="New quick reply"
          />
          <button
            type="button"
            className="btn-primary shrink-0 px-3 py-2 text-sm"
            disabled={!draft.trim()}
            onClick={() => {
              run([...list, draft.trim()]);
              setDraft('');
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Save
          </button>
        </div>
      )}
      {error && <p className="text-sm text-red-700">That didn't save. Try again.</p>}
    </div>
  );
}
