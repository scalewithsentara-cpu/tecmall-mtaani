import { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, orderBy, query, Timestamp, where } from 'firebase/firestore';
import { Spinner } from '../../components/ui/Spinner';
import { db } from '../../lib/firebase';
import { askStats, rangeStart, toAskRow, type AskRow } from '../../../shared/askStats';
import { STRINGS } from '../diagnostics/i18n';
import { when } from '../enquiries/EnquiriesPage';
import type { AdminUserRow } from './data';

/**
 * Admin > Ask usage: how many questions people ask the AI, what kind, about which gadgets
 * and what happened next. Counted from the saved questions themselves, so it covers the
 * time before this page existed. Questions people deleted from their history are gone.
 */
const RANGES = [7, 30, 90] as const;
type Range = (typeof RANGES)[number];
/** Keeps one look at this page well inside Firestore's free daily reads. */
const MAX_ROWS = 1000;
const t = STRINGS['en-KE'];

async function loadRows(days: Range): Promise<AskRow[]> {
  if (!db) throw new Error('Firebase is not configured');
  const since = Timestamp.fromMillis(rangeStart(days, Date.now()));
  const snap = await getDocs(query(collection(db, 'diagnosticSessions'), where('createdAt', '>=', since), orderBy('createdAt', 'desc'), limit(MAX_ROWS)));
  return snap.docs.map((d) => toAskRow(d.id, d.data(), (d.get('createdAt') as Timestamp).toMillis()));
}

export function AskUsage({ users }: { users: AdminUserRow[] | undefined }) {
  const [range, setRange] = useState<Range>(30);
  const [loaded, setLoaded] = useState<{ range: Range; rows: AskRow[] | 'error' }>();
  const [withAdmins, setWithAdmins] = useState(false);

  useEffect(() => {
    let live = true;
    loadRows(range)
      .then((rows) => live && setLoaded({ range, rows }))
      .catch((err) => {
        console.error('ask usage', err);
        if (live) setLoaded({ range, rows: 'error' });
      });
    return () => {
      live = false;
    };
  }, [range]);

  const all = loaded?.range === range ? loaded.rows : undefined;
  const byUid = useMemo(() => new Map(users?.map((u) => [u.uid, u]) ?? []), [users]);
  const isAdmin = (r: AskRow) => Boolean(byUid.get(r.uid)?.roles.includes('admin'));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Period">
        {RANGES.map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={range === d}
            onClick={() => setRange(d)}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold transition ${range === d ? 'bg-brand-blue text-white' : 'bg-surface-raised text-brand-navy ring-1 ring-brand-navy/10 hover:ring-brand-blue/40'}`}
          >
            Last {d} days
          </button>
        ))}
      </div>
      {all === undefined ? (
        <Spinner label="Counting questions" />
      ) : all === 'error' ? (
        <p className="card text-red-700">Couldn't load the numbers. Refresh the page to try again.</p>
      ) : (
        <Numbers
          rows={withAdmins ? all : all.filter((r) => !isAdmin(r))}
          range={range}
          byUid={users && byUid}
          capped={all.length === MAX_ROWS}
          adminCount={all.filter(isAdmin).length}
          withAdmins={withAdmins}
          setWithAdmins={setWithAdmins}
        />
      )}
    </div>
  );
}

function Numbers({
  rows,
  range,
  byUid,
  capped,
  adminCount,
  withAdmins,
  setWithAdmins,
}: {
  rows: AskRow[];
  range: Range;
  byUid: Map<string, AdminUserRow> | undefined;
  capped: boolean;
  adminCount: number;
  withAdmins: boolean;
  setWithAdmins: (v: boolean) => void;
}) {
  const s = useMemo(() => askStats(rows, range, Date.now()), [rows, range]);
  const members = byUid && new Set(rows.filter((r) => byUid.has(r.uid)).map((r) => r.uid)).size;
  const today = s.days[s.days.length - 1]!.count;

  return (
    <>
      {adminCount > 0 && (
        <label className="flex items-center gap-2 text-sm text-ink-muted">
          <input type="checkbox" checked={withAdmins} onChange={(e) => setWithAdmins(e.target.checked)} />
          Include {adminCount} asked by admins (your own tests)
        </label>
      )}
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Questions asked" value={s.questions} note={`${today} today`} />
        <Tile label="People asking" value={s.people} note={members === undefined ? undefined : `${members} with an account, ${s.people - members} guests`} />
        <Tile label="Said it helped" value={s.helpfulTotal ? `${s.helpfulYes} of ${s.helpfulTotal}` : 'None yet'} note="of those who told us" />
        <Tile label="Messaged a shop" value={s.messagedShop} note="after their answer" />
      </dl>
      {s.questions === 0 ? (
        <p className="card text-ink-muted">Nobody has asked a question in this period.</p>
      ) : (
        <>
          <PerDay days={s.days} />
          <div className="grid gap-4 md:grid-cols-2">
            <Bars title="What they wanted to know" rows={s.kinds.map((k) => ({ label: t.intents[k.id].title, count: k.count }))} />
            <Bars title="Which gadgets" rows={s.devices.map((d) => ({ label: d.id ? t.devices[d.id] : 'Not said', count: d.count }))} />
          </div>
          <Recent rows={rows} byUid={byUid} />
        </>
      )}
      <p className="text-xs text-ink-muted">
        Counts every question sent to the AI, from the home page or the question page. {s.answered} got an answer
        {s.failed > 0 && `, ${s.failed} did not`}. A guest who changes phone or clears their browser counts as a new person. Questions people deleted from their history are not counted.
        {capped && ` Only the newest ${MAX_ROWS.toLocaleString('en-KE')} are shown.`}
      </p>
    </>
  );
}

function Tile({ label, value, note }: { label: string; value: number | string; note?: string }) {
  return (
    <div className="card p-4">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd>
        <span className="block text-2xl font-bold">{typeof value === 'number' ? value.toLocaleString('en-KE') : value}</span>
        {note && <span className="block text-xs text-ink-muted">{note}</span>}
      </dd>
    </div>
  );
}

const dayLabel = (at: number) => new Date(at).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', timeZone: 'Africa/Nairobi' });
const asked = (n: number) => `${n} ${n === 1 ? 'question' : 'questions'}`;

/** One bar per day. Point at, tap or tab to a bar to read it. */
function PerDay({ days }: { days: { at: number; count: number }[] }) {
  const max = Math.max(...days.map((d) => d.count));
  const busiest = days.find((d) => d.count === max)!;
  const [picked, setPicked] = useState<number | null>(null);
  const shown = days.find((d) => d.at === picked);
  return (
    <section className="card space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="font-bold">Questions per day</h2>
        <p className="text-sm text-ink-muted" aria-live="polite">
          {shown ? `${dayLabel(shown.at)}: ${asked(shown.count)}` : `Busiest: ${dayLabel(busiest.at)}, ${asked(busiest.count)}`}
        </p>
      </div>
      <div className={`flex h-36 items-end border-b border-brand-navy/15 ${days.length > 30 ? 'gap-px' : 'gap-0.5'}`} onMouseLeave={() => setPicked(null)}>
        {days.map((d) => (
          <button
            key={d.at}
            type="button"
            aria-label={`${dayLabel(d.at)}: ${asked(d.count)}`}
            onMouseEnter={() => setPicked(d.at)}
            onFocus={() => setPicked(d.at)}
            onClick={() => setPicked(d.at)}
            className="flex h-full min-w-0 flex-1 items-end justify-center"
          >
            <span
              className={`block w-full max-w-6 rounded-t ${picked === d.at ? 'bg-brand-navy' : 'bg-brand-blue'}`}
              style={{ height: d.count ? `max(3px, ${(d.count / max) * 100}%)` : 0 }}
            />
          </button>
        ))}
      </div>
      <div className="flex justify-between text-xs text-ink-muted">
        <span>{dayLabel(days[0]!.at)}</span>
        <span>Today</span>
      </div>
    </section>
  );
}

function Bars({ title, rows }: { title: string; rows: { label: string; count: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <section className="card space-y-3">
      <h2 className="font-bold">{title}</h2>
      <ul className="space-y-2.5 text-sm">
        {rows.map((r) => (
          <li key={r.label}>
            <div className="flex justify-between gap-3">
              <span>{r.label}</span>
              <span className="font-semibold tabular-nums">{r.count}</span>
            </div>
            <div className="mt-1 h-2">
              {r.count > 0 && <div className="h-full rounded-r bg-brand-blue" style={{ width: `max(3px, ${(r.count / max) * 100}%)` }} />}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

const PAGE = 10;

/** The newest questions in people's own words, without names. */
function Recent({ rows, byUid }: { rows: AskRow[]; byUid: Map<string, AdminUserRow> | undefined }) {
  const [count, setCount] = useState(PAGE);
  return (
    <section className="card space-y-3">
      <div>
        <h2 className="font-bold">Latest questions</h2>
        <p className="text-sm text-ink-muted">In people's own words, without names. Only admins see this.</p>
      </div>
      <ul className="divide-y divide-brand-navy/10">
        {rows.slice(0, count).map((r) => (
          <li key={r.id} className="py-3 first:pt-0 last:pb-0">
            <p className="line-clamp-3 whitespace-pre-line break-words">{r.question}</p>
            <p className="mt-1 text-xs text-ink-muted">
              {[
                when(new Date(r.at)),
                t.intents[r.kind].title,
                r.deviceName || (r.device && t.devices[r.device]),
                byUid && (byUid.has(r.uid) ? 'Has an account' : 'Guest'),
                r.failed && 'No answer',
                r.helpful !== null && (r.helpful ? 'Said it helped' : 'Said it did not help'),
                r.messagedShop && 'Messaged a shop',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </li>
        ))}
      </ul>
      {rows.length > count && (
        <button type="button" className="btn-ghost py-2" onClick={() => setCount((c) => c + PAGE)}>
          Show more
        </button>
      )}
    </section>
  );
}
