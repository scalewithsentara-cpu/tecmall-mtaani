import { useEffect, useState } from 'react';
import { Copy, MessageCircle } from 'lucide-react';
import { Spinner } from '../../components/ui/Spinner';
import { GROUP_LANDINGS, groupLink, groupRef, type GroupLanding } from '../../../shared/invites';
import { loadRefTotals, type RefTotals } from '../../lib/refStats';
import type { AdminUserRow } from './data';

const DAY = 86_400_000;

/**
 * Admin > Group links: make a ?ref= link for a boda stage, driver group, church or estate
 * group, and see what each link brought in over the last 30 days (refStats, plus sign-ups
 * from signupSources). Built-in links: answer (a shared answer), recommend (after a review).
 */
export function GroupLinks({ users }: { users: AdminUserRow[] | undefined }) {
  return (
    <div className="space-y-4">
      <GroupLinkMaker />
      <GroupNumbers users={users} />
    </div>
  );
}

function chairpersonMessage(link: string): string {
  return (
    'Habari! Mimi ni Jesse kutoka TechMtaani. Simu ikiharibika, kazi na pesa zinapotea. ' +
    'Kwa members wa group yenu, TechMtaani ni bure kabisa:\n' +
    '1. Check ya bure ya simu kwa AI (eleza shida, upate jibu kwa dakika moja)\n' +
    '2. Mafundi waliothibitishwa karibu nawe\n' +
    `Fungua hapa: ${link}\n\nJesse from TechMtaani, 0735114714`
  );
}

function GroupLinkMaker() {
  const [name, setName] = useState('');
  const [landing, setLanding] = useState<GroupLanding>('check');
  const [copied, setCopied] = useState<'link' | 'message' | null>(null);
  const origin = typeof location !== 'undefined' && location.hostname !== 'localhost' ? location.origin : 'https://techmtaani.online';
  const ref = groupRef(name);
  const link = ref ? groupLink(ref, landing, origin) : null;
  const copy = (what: 'link' | 'message', text: string) => navigator.clipboard?.writeText(text).then(() => setCopied(what));

  return (
    <section className="card space-y-3">
      <h2 className="font-bold">Make a link for a group</h2>
      <p className="text-sm text-ink-muted">
        Give each boda stage, driver group, church or estate group its own link. Everyone who opens it is counted below, with the AI checks and
        enquiries they go on to make in the next 60 days.
      </p>
      <label className="block text-sm">
        <span className="font-semibold">Group name</span>
        <input
          className="input mt-1"
          value={name}
          placeholder="Ruiru Town stage"
          onChange={(e) => {
            setCopied(null);
            setName(e.target.value);
          }}
        />
      </label>
      <div className="flex flex-wrap gap-2 text-sm" role="group" aria-label="Link opens">
        <span className="self-center font-semibold">Opens:</span>
        {(Object.keys(GROUP_LANDINGS) as GroupLanding[]).map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={landing === id}
            onClick={() => {
              setCopied(null);
              setLanding(id);
            }}
            className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${landing === id ? 'bg-brand-navy text-white ring-brand-navy' : 'bg-surface-raised text-brand-navy ring-brand-navy/15'}`}
          >
            {GROUP_LANDINGS[id].label}
          </button>
        ))}
      </div>
      {link ? (
        <div className="space-y-2 rounded-xl bg-brand-blue-50 p-3">
          <p className="break-all font-mono text-sm">{link}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="inline-flex items-center gap-1.5 rounded-lg bg-brand-blue px-3 py-1.5 text-sm font-semibold text-white" onClick={() => copy('link', link)}>
              <Copy className="h-4 w-4" aria-hidden="true" /> {copied === 'link' ? 'Copied' : 'Copy link'}
            </button>
            <button type="button" className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-brand-blue ring-1 ring-brand-blue/30" onClick={() => copy('message', chairpersonMessage(link))}>
              <Copy className="h-4 w-4" aria-hidden="true" /> {copied === 'message' ? 'Copied' : 'Copy message for the group'}
            </button>
            <a
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white"
              href={`https://wa.me/?text=${encodeURIComponent(chairpersonMessage(link))}`}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" /> Send on WhatsApp
            </a>
          </div>
        </div>
      ) : (
        <p className="text-sm text-ink-muted">Type the group's name to make its link.</p>
      )}
    </section>
  );
}

const LABELS: Record<string, string> = {
  answer: 'Opened an answer someone shared',
  share: 'Shared from an AI check result (before shared answers)',
  recommend: 'Recommended by a happy customer',
  email: 'Shop email invites',
  whatsapp: 'Shop WhatsApp invites',
  bnak: 'BNAK link',
};

function GroupNumbers({ users }: { users: AdminUserRow[] | undefined }) {
  const [rows, setRows] = useState<RefTotals[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    loadRefTotals(30)
      .then((r) => live && setRows(r))
      .catch((err) => {
        console.error('ref stats', err);
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, []);

  const since = Date.now() - 30 * DAY;
  const signups = new Map<string, number>();
  for (const u of users ?? []) {
    const ref = u.source?.customer;
    if (ref && u.createdAt && Date.parse(u.createdAt) >= since) signups.set(ref, (signups.get(ref) ?? 0) + 1);
  }
  const all = [...(rows ?? [])];
  for (const [ref] of signups) if (!all.some((r) => r.ref === ref)) all.push({ ref, visits: 0, checks: 0, enquiries: 0, lastDay: 0 });

  return (
    <section className="card space-y-3">
      <h2 className="font-bold">What each link brought in (last 30 days)</h2>
      {failed ? (
        <p className="text-sm text-red-700">Couldn't load the numbers. Refresh to try again.</p>
      ) : !rows ? (
        <Spinner label="Loading link numbers" />
      ) : all.length === 0 ? (
        <p className="text-sm text-ink-muted">No visits through a link yet. Make a link above and share it with a group.</p>
      ) : (
        <div className="-mx-4 overflow-x-auto px-4">
          <table className="w-full min-w-[28rem] text-left text-sm">
            <thead className="text-xs uppercase text-ink-muted">
              <tr>
                <th className="py-2 pr-3 font-semibold">Link</th>
                <th className="py-2 pr-3 text-right font-semibold">Visits</th>
                <th className="py-2 pr-3 text-right font-semibold">AI checks</th>
                <th className="py-2 pr-3 text-right font-semibold">Enquiries</th>
                <th className="py-2 text-right font-semibold">Sign-ups</th>
              </tr>
            </thead>
            <tbody>
              {all.map((r) => (
                <tr key={r.ref} className="border-t border-brand-navy/10">
                  <td className="py-2 pr-3">
                    <span className="font-mono">{r.ref}</span>
                    {LABELS[r.ref] && <span className="block text-xs text-ink-muted">{LABELS[r.ref]}</span>}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">{r.visits}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{r.checks}</td>
                  <td className="py-2 pr-3 text-right font-semibold tabular-nums">{r.enquiries}</td>
                  <td className="py-2 text-right tabular-nums">{signups.get(r.ref) ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-ink-muted">
        Counted once per phone, link and day. AI checks and enquiries count for the last link a phone opened, for 60 days.
      </p>
    </section>
  );
}
