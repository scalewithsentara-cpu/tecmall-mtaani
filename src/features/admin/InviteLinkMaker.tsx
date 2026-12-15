import { useState } from 'react';
import { Copy, Link2, MessageCircle } from 'lucide-react';
import { PRODUCT_CATEGORIES, SERVICE_CATEGORIES, SERVICE_CATEGORY_NAMES, type ProductCategoryId } from '../../../shared/catalog';
import type { ServiceCategoryId } from '../../../shared/diagnostics';
import { inviteLink, type ShopInvite } from '../../../shared/shopInvite';
import { whatsappLink } from '../../../shared/contact';

const EMPTY: ShopInvite = {
  name: '', phone: '', whatsapp: '', area: '', city: '', repairs: false, sales: true, serviceCategoryIds: [], productCategoryIds: [],
};

/**
 * Makes a pre-filled sign-up link for a shop that showed interest. The shop's details
 * travel inside the link only: nothing is saved until the owner signs up and saves.
 */
export function InviteLinkMaker() {
  const [inv, setInv] = useState<ShopInvite>(EMPTY);
  const [copied, setCopied] = useState(false);
  const set = <K extends keyof ShopInvite>(k: K, v: ShopInvite[K]) => {
    setCopied(false);
    setInv((p) => ({ ...p, [k]: v }));
  };
  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  const origin = typeof location !== 'undefined' && location.hostname !== 'localhost' ? location.origin : 'https://techmtaani.online';
  const link = inviteLink(inv, 'whatsapp', origin);
  const message = link
    ? `Hi ${inv.name}! It's Jesse from TechMtaani. As promised, I've set up your free TechMtaani shop page with your details already filled in. Just open this link, sign in, check the details and tap save, then add photos of your stock:\n${link}`
    : '';

  return (
    <details className="card">
      <summary className="cursor-pointer font-semibold text-brand-navy">
        <Link2 className="mr-1.5 inline h-4 w-4 text-brand-blue" aria-hidden="true" />
        Pre-filled invite link for an interested shop
      </summary>
      <div className="mt-3 space-y-3">
        <p className="text-sm text-ink-muted">
          Type what you know about the shop. The link opens their sign-up form already filled in, so they only check it, sign in and add photos.
          Nothing is saved or shown to customers until the owner saves it.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <Field label="Business name" value={inv.name} onChange={(v) => set('name', v)} />
          <Field label="Phone" value={inv.phone} onChange={(v) => set('phone', v)} placeholder="0712 345 678" />
          <Field label="WhatsApp, if different" value={inv.whatsapp} onChange={(v) => set('whatsapp', v)} />
          <Field label="Area" value={inv.area} onChange={(v) => set('area', v)} placeholder="Ruiru Town, next to KCB" />
          <Field label="Town or city" value={inv.city} onChange={(v) => set('city', v)} placeholder="Ruiru" />
        </div>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={inv.sales} onChange={(e) => set('sales', e.target.checked)} /> Sells gadgets
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={inv.repairs} onChange={(e) => set('repairs', e.target.checked)} /> Does repairs
          </label>
        </div>
        {inv.sales && (
          <Chips
            label="What they sell"
            options={PRODUCT_CATEGORIES.map((c) => ({ id: c.id, name: c.name }))}
            value={inv.productCategoryIds}
            onToggle={(id) => set('productCategoryIds', toggle(inv.productCategoryIds, id as ProductCategoryId))}
          />
        )}
        {inv.repairs && (
          <Chips
            label="What they repair"
            options={SERVICE_CATEGORIES.map((id) => ({ id, name: SERVICE_CATEGORY_NAMES[id] }))}
            value={inv.serviceCategoryIds}
            onToggle={(id) => set('serviceCategoryIds', toggle(inv.serviceCategoryIds, id as ServiceCategoryId))}
          />
        )}
        {link ? (
          <div className="space-y-2 rounded-xl bg-brand-blue-50 p-3">
            <p className="break-all font-mono text-xs">{link}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-blue px-3 py-1.5 text-sm font-semibold text-white"
                onClick={() => navigator.clipboard?.writeText(message).then(() => setCopied(true))}
              >
                <Copy className="h-4 w-4" aria-hidden="true" /> {copied ? 'Copied' : 'Copy message with link'}
              </button>
              {(inv.whatsapp || inv.phone) && (
                <a
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white"
                  href={whatsappLink(inv.whatsapp || inv.phone, message)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" /> Send on WhatsApp
                </a>
              )}
              <a className="inline-flex items-center rounded-lg px-3 py-1.5 text-sm font-semibold text-brand-blue ring-1 ring-brand-blue/30" href={link} target="_blank" rel="noreferrer">
                Preview what they see
              </a>
            </div>
          </div>
        ) : (
          <p className="text-sm text-ink-muted">Enter the business name to make the link.</p>
        )}
      </div>
    </details>
  );
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="block text-sm">
      <span className="font-semibold">{label}</span>
      <input className="input mt-1" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function Chips({ label, options, value, onToggle }: { label: string; options: { id: string; name: string }[]; value: string[]; onToggle: (id: string) => void }) {
  return (
    <div>
      <p className="text-sm font-semibold">{label}</p>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={value.includes(o.id)}
            onClick={() => onToggle(o.id)}
            className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${value.includes(o.id) ? 'bg-brand-navy text-white ring-brand-navy' : 'bg-surface-raised text-brand-navy ring-brand-navy/15'}`}
          >
            {o.name}
          </button>
        ))}
      </div>
    </div>
  );
}
