import { BNAK, BNAK_PUBLIC } from '../../../shared/partners';

/** Homepage strip: BNAK as TechMtaani's founding association partner. */
export function BnakPartnerStrip() {
  if (!BNAK_PUBLIC) return null;
  return (
    <section aria-label="Our partner" className="rounded-2xl border border-brand-navy/10 bg-white p-4">
      <p className="text-xs font-semibold text-ink-muted">Founding association partner</p>
      <div className="mt-2 flex items-center gap-4">
        <a href={BNAK.website} target="_blank" rel="noopener noreferrer" className="tap shrink-0">
          <img src="/partners/bnak-logo.png" alt={`${BNAK.name} (${BNAK.short})`} width={158} height={48} className="h-12 w-auto" />
        </a>
        <p className="min-w-0 text-sm text-ink-muted">Small businesses across Kenya, now on TechMtaani.</p>
      </div>
    </section>
  );
}

/** "BNAK Member" tag on a member shop's page. */
export function BnakMemberPill() {
  if (!BNAK_PUBLIC) return null;
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#0c6bad]/30 bg-white py-0.5 pl-0.5 pr-2.5 text-xs font-semibold text-[#0c6bad]"
      title={`Member of the ${BNAK.name}`}
    >
      <img src="/partners/bnak-mark.png" alt="" width={20} height={20} className="h-5 w-5 rounded-full" /> {BNAK.short} Member
    </span>
  );
}
