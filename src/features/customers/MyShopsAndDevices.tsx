import { Link } from 'react-router-dom';
import { Bookmark, ChevronRight, ShieldCheck, Smartphone } from 'lucide-react';
import { shortDate } from '../../../shared/followUps';
import { setRemindersOff, useMyJobs, useMySavedShops, type Job } from './data';

/** Account page: the shops a customer saved, and the devices shops recorded for them. */
export function MyShopsAndDevices({ uid }: { uid: string }) {
  const saved = useMySavedShops(uid);
  const jobs = useMyJobs(uid);
  return (
    <>
      <section className="space-y-2" aria-labelledby="my-shops">
        <h2 id="my-shops" className="flex items-center gap-2 font-bold">
          <Bookmark className="h-5 w-5 text-brand-blue" aria-hidden="true" /> My shops
        </h2>
        {saved && saved.length > 0 ? (
          <ul className="grid gap-2 sm:grid-cols-2">
            {saved.map((s) => (
              <li key={s.id}>
                <Link to={s.shopPath} className="card tap flex items-center gap-3 p-4 hover:ring-brand-blue/40">
                  <span className="flex-1 font-semibold">{s.shopName}</span>
                  <ChevronRight className="h-5 w-5 text-ink-muted" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="card text-sm text-ink-muted">
            Tap <strong>Save this shop</strong> on a shop's page to keep it here, so you can go straight back next time.
          </p>
        )}
      </section>
      {jobs && jobs.length > 0 && (
        <section id="devices" className="space-y-2" aria-labelledby="my-devices">
          <h2 id="my-devices" className="flex items-center gap-2 font-bold">
            <Smartphone className="h-5 w-5 text-brand-blue" aria-hidden="true" /> My devices
          </h2>
          <ul className="space-y-2">
            {jobs.map((j) => (
              <DeviceRow key={j.id} job={j} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function DeviceRow({ job: j }: { job: Job }) {
  const ends = j.warrantyEndsAt?.toMillis();
  const covered = ends != null && ends > Date.now();
  return (
    <li className="card space-y-2 p-4">
      <p>
        <span className="font-semibold">{j.device}</span>{' '}
        <span className="text-sm text-ink-muted">
          {j.kind === 'sale' ? 'bought from' : 'repaired by'} {j.shopName}, {j.createdAt?.toDate().toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' })}
        </span>
      </p>
      {j.work && <p className="text-sm">{j.work}</p>}
      {ends != null && (
        <p className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${covered ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> {covered ? `Warranty until ${shortDate(ends)}` : `Warranty ended ${shortDate(ends)}`}
        </p>
      )}
      {j.checkAt && <p className="text-xs text-ink-muted">Next check: {shortDate(j.checkAt.toMillis())}{j.checkNote ? ` (${j.checkNote})` : ''}</p>}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <Link to={`/nearby/review/${j.id}?s=${encodeURIComponent(j.shopUid)}`} className="font-semibold text-brand-blue underline">
          Review {j.shopName}
        </Link>
        <label className="flex items-center gap-1.5 text-ink-muted">
          <input type="checkbox" className="h-4 w-4 accent-brand-blue" checked={!j.remindersOff} onChange={(e) => setRemindersOff(j, !e.target.checked).catch(() => undefined)} />
          Remind me about this device
        </label>
      </div>
    </li>
  );
}
