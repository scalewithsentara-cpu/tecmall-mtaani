import { useState, type FormEvent, type ReactNode } from "react";
import {
  House,
  MonitorSmartphone,
  ShoppingBag,
  Store,
  Truck,
  Wrench,
} from "lucide-react";
import {
  DEVICE_BRANDS,
  PRODUCT_CATEGORIES,
  SERVICE_CATEGORIES,
  SERVICE_CATEGORY_NAMES,
  type ServiceMode,
} from "../../../shared/catalog";
import { normalizePhone, formatPhone } from "../../../shared/contact";
import { LocationPicker } from "./LocationPicker";
import {
  DAY_KEYS,
  DAY_NAMES,
  type DayKey,
  type Offer,
  type ShopProfile,
} from "./myShop";

const MODES: {
  id: ServiceMode;
  label: string;
  hint: string;
  icon: typeof Store;
}[] = [
  {
    id: "walk_in",
    label: "Walk-in shop",
    hint: "Customers come to you",
    icon: Store,
  },
  {
    id: "home_visit",
    label: "Home and office visits",
    hint: "You go to the customer",
    icon: House,
  },
  {
    id: "remote",
    label: "Remote help",
    hint: "Phone, WhatsApp or online",
    icon: MonitorSmartphone,
  },
];

const OFFERS: { id: Offer; label: string; hint: string; icon: typeof Store }[] =
  [
    {
      id: "repairs",
      label: "We repair devices",
      hint: "Shown on Nearby Services. Customers find you for repairs and support.",
      icon: Wrench,
    },
    {
      id: "sales",
      label: "We sell gadgets",
      hint: "Shown on the Marketplace. For gadget shops and sales agents who sell phones, laptops and more.",
      icon: ShoppingBag,
    },
  ];

type Errors = Partial<
  Record<
    | "offers"
    | "displayName"
    | "categories"
    | "modes"
    | "products"
    | "area"
    | "city"
    | "pin"
    | "phone"
    | "whatsapp",
    string
  >
>;

function validate(
  p: ShopProfile,
  sameWhatsapp: boolean,
): { errors: Errors; clean: ShopProfile } {
  const errors: Errors = {};
  const repairs = p.offers.includes("repairs");
  const sales = p.offers.includes("sales");
  if (!repairs && !sales)
    errors.offers = "Pick what your business does. You can pick both.";
  if (!p.displayName.trim()) errors.displayName = "Enter your business name.";
  if (repairs && p.serviceCategoryIds.length === 0)
    errors.categories = "Pick at least one kind of repair.";
  if (repairs && p.serviceModes.length === 0)
    errors.modes = "Pick at least one way you serve customers.";
  if (sales && p.productCategoryIds.length === 0)
    errors.products = "Pick at least one kind of product you sell.";
  if (!p.area.trim()) errors.area = "Enter the area, e.g. Westlands.";
  if (!p.city.trim()) errors.city = "Enter the town or city.";
  // Repairs need a pin for Nearby Services. Sellers and sales agents can skip it.
  if (repairs && (p.lat == null || p.lng == null))
    errors.pin =
      "Place your business on the map so nearby customers can find you.";
  const phone = normalizePhone(p.phone);
  if (!phone)
    errors.phone =
      "Enter a phone number customers can call, e.g. 0712 345 678.";
  const whatsapp = sameWhatsapp
    ? phone
    : p.whatsapp.trim()
      ? normalizePhone(p.whatsapp)
      : "";
  if (!sameWhatsapp && p.whatsapp.trim() && !whatsapp)
    errors.whatsapp = "This WhatsApp number does not look right.";
  return {
    errors,
    clean: { ...p, phone: phone ?? "", whatsapp: whatsapp ?? "" },
  };
}

export function ProfileForm({
  initial,
  isNew,
  onSave,
}: {
  initial: ShopProfile;
  isNew: boolean;
  onSave: (p: ShopProfile) => Promise<void>;
}) {
  const [p, setP] = useState<ShopProfile>({
    ...initial,
    phone: initial.phone ? formatPhone(initial.phone) : "",
    whatsapp: initial.whatsapp ? formatPhone(initial.whatsapp) : "",
  });
  const [sameWhatsapp, setSameWhatsapp] = useState(
    !initial.whatsapp || initial.whatsapp === initial.phone,
  );
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [saved, setSaved] = useState(false);

  const set = <K extends keyof ShopProfile>(key: K, value: ShopProfile[K]) => {
    setSaved(false);
    setP((prev) => ({ ...prev, [key]: value }));
  };
  const repairs = p.offers.includes("repairs");
  const sales = p.offers.includes("sales");
  const toggle = <T,>(list: T[], item: T) =>
    list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

  async function submit(e: FormEvent) {
    e.preventDefault();
    const { errors: next, clean } = validate(p, sameWhatsapp);
    setErrors(next);
    if (Object.keys(next).length) {
      document
        .querySelector("[data-field-error]")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setBusy(true);
    setSaveError(false);
    try {
      await onSave(clean);
      setSaved(true);
    } catch (err) {
      console.error("save business", err);
      setSaveError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <Section title="What does your business do?">
        <p className="text-sm text-ink-muted">
          Pick one or both. You can change this later.
        </p>
        <div
          className="grid gap-2 sm:grid-cols-2"
          role="group"
          aria-label="What does your business do?"
        >
          {OFFERS.map(({ id, label, hint, icon: Icon }) => {
            const on = p.offers.includes(id);
            return (
              <button
                key={id}
                type="button"
                aria-pressed={on}
                onClick={() => set("offers", toggle(p.offers, id))}
                className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${on ? "border-brand-blue bg-brand-blue-50" : "border-brand-navy/15 bg-surface-raised"}`}
              >
                <Icon
                  className={`mt-0.5 h-6 w-6 shrink-0 ${on ? "text-brand-blue" : "text-ink-muted"}`}
                  aria-hidden="true"
                />
                <span>
                  <span className="block font-semibold">{label}</span>
                  <span className="block text-sm text-ink-muted">{hint}</span>
                </span>
              </button>
            );
          })}
        </div>
        <FieldError text={errors.offers} />
      </Section>

      <Section title="Your business">
        <Field label="Business name" error={errors.displayName}>
          <input
            className="input"
            value={p.displayName}
            maxLength={80}
            onChange={(e) => set("displayName", e.target.value)}
            placeholder="e.g. Baraka Phones and Repairs"
          />
        </Field>
        <Field label="One line about you (optional)">
          <input
            className="input"
            value={p.headline}
            maxLength={120}
            onChange={(e) => set("headline", e.target.value)}
            placeholder={
              sales && !repairs
                ? "e.g. New and ex-UK laptops with 6 months warranty"
                : "e.g. Same-day phone screen and battery repairs"
            }
          />
        </Field>
        <Field label="More about your business (optional)">
          <textarea
            className="input min-h-24"
            value={p.bio}
            maxLength={2000}
            onChange={(e) => set("bio", e.target.value)}
            placeholder="Experience, brands you specialise in, warranty, payment options like M-Pesa…"
          />
        </Field>
      </Section>

      {repairs && (
        <Section title="What do you fix?">
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Services"
          >
            {SERVICE_CATEGORIES.map((id) => (
              <ToggleChip
                key={id}
                on={p.serviceCategoryIds.includes(id)}
                onClick={() =>
                  set("serviceCategoryIds", toggle(p.serviceCategoryIds, id))
                }
              >
                {SERVICE_CATEGORY_NAMES[id]}
              </ToggleChip>
            ))}
          </div>
          <FieldError text={errors.categories} />
        </Section>
      )}

      {sales && (
        <Section title="What do you sell?">
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Products"
          >
            {PRODUCT_CATEGORIES.map(({ id, name }) => (
              <ToggleChip
                key={id}
                on={p.productCategoryIds.includes(id)}
                onClick={() =>
                  set("productCategoryIds", toggle(p.productCategoryIds, id))
                }
              >
                {name}
              </ToggleChip>
            ))}
          </div>
          <FieldError text={errors.products} />
          <label className="flex items-start gap-3 pt-1">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 accent-brand-blue"
              checked={p.delivery}
              onChange={(e) => set("delivery", e.target.checked)}
            />
            <span>
              <span className="flex items-center gap-1.5 font-semibold">
                <Truck className="h-4 w-4 text-brand-blue" aria-hidden="true" />{" "}
                We deliver
              </span>
              <span className="block text-sm text-ink-muted">
                Customers can order without coming to your shop.
              </span>
            </span>
          </label>
        </Section>
      )}

      <Section
        title={
          repairs && sales
            ? "Brands you work on or sell (optional)"
            : sales
              ? "Brands you sell (optional)"
              : "Brands you work on (optional)"
        }
      >
        <p className="text-sm text-ink-muted">
          Customers searching for a brand will find you. Leave empty if you
          cover all brands.
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Brands">
          {DEVICE_BRANDS.map((b) => (
            <ToggleChip
              key={b}
              on={p.brands.includes(b)}
              onClick={() => set("brands", toggle(p.brands, b))}
            >
              {b}
            </ToggleChip>
          ))}
        </div>
      </Section>

      {repairs && (
        <Section title="How do you serve customers?">
          <div className="grid gap-2 sm:grid-cols-3">
            {MODES.map(({ id, label, hint, icon: Icon }) => {
              const on = p.serviceModes.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    set("serviceModes", toggle(p.serviceModes, id))
                  }
                  className={`flex items-start gap-3 rounded-2xl border p-3 text-left transition ${on ? "border-brand-blue bg-brand-blue-50" : "border-brand-navy/15 bg-surface-raised"}`}
                >
                  <Icon
                    className={`mt-0.5 h-5 w-5 shrink-0 ${on ? "text-brand-blue" : "text-ink-muted"}`}
                    aria-hidden="true"
                  />
                  <span>
                    <span className="block font-semibold">{label}</span>
                    <span className="block text-xs text-ink-muted">{hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <FieldError text={errors.modes} />
          {p.serviceModes.includes("home_visit") && (
            <Field label="How far do you travel for visits? (km)">
              <input
                className="input max-w-40"
                type="number"
                inputMode="numeric"
                min={1}
                max={200}
                value={p.serviceRadiusKm ?? ""}
                onChange={(e) =>
                  set(
                    "serviceRadiusKm",
                    e.target.value
                      ? Math.min(200, Math.max(1, Number(e.target.value)))
                      : null,
                  )
                }
                placeholder="10"
              />
            </Field>
          )}
        </Section>
      )}

      <Section title="Where are you?">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Area or estate" error={errors.area}>
            <input
              className="input"
              value={p.area}
              maxLength={80}
              onChange={(e) => set("area", e.target.value)}
              placeholder="e.g. Westlands"
            />
          </Field>
          <Field label="Town or city" error={errors.city}>
            <input
              className="input"
              value={p.city}
              maxLength={80}
              onChange={(e) => set("city", e.target.value)}
              placeholder="e.g. Nairobi"
            />
          </Field>
        </div>
        <Field label="Building, street or landmark (optional)">
          <input
            className="input"
            value={p.address}
            maxLength={200}
            onChange={(e) => set("address", e.target.value)}
            placeholder="e.g. Sarit Centre, 2nd floor, shop 14"
          />
        </Field>
        <LocationPicker
          lat={p.lat}
          lng={p.lng}
          onChange={(lat, lng) => {
            setSaved(false);
            setP((prev) => ({ ...prev, lat, lng }));
          }}
        />
        {!repairs && (
          <p className="text-sm text-ink-muted">
            The map pin is optional for sellers. It helps buyers nearby find you.
          </p>
        )}
        <FieldError text={errors.pin} />
      </Section>

      <Section title="How customers reach you">
        <Field label="Phone number for calls" error={errors.phone}>
          <input
            className="input"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={p.phone}
            onChange={(e) => set("phone", e.target.value)}
            placeholder="0712 345 678"
          />
        </Field>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            className="h-4 w-4 accent-brand-blue"
            checked={sameWhatsapp}
            onChange={(e) => setSameWhatsapp(e.target.checked)}
          />
          My WhatsApp is on this same number
        </label>
        {!sameWhatsapp && (
          <Field
            label="WhatsApp number (leave empty if you don't use WhatsApp)"
            error={errors.whatsapp}
          >
            <input
              className="input"
              type="tel"
              inputMode="tel"
              value={p.whatsapp}
              onChange={(e) => set("whatsapp", e.target.value)}
              placeholder="0712 345 678"
            />
          </Field>
        )}
        <p className="text-xs text-ink-muted">
          These numbers are shown publicly on your business page. Customers can
          also send you messages here on TechMtaani.
        </p>
      </Section>

      {/* New sellers skip opening hours to reach their first product faster; they can add them later. */}
      {(repairs || !isNew) && (
        <Section title="Opening hours">
          <HoursEditor hours={p.hours} onChange={(h) => set("hours", h)} />
        </Section>
      )}

      <Section title="Show my business">
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4 accent-brand-blue"
            checked={p.published}
            onChange={(e) => set("published", e.target.checked)}
          />
          <span>
            <span className="block font-semibold">
              {repairs && sales
                ? "List my business on Nearby Services and the Marketplace"
                : sales
                  ? "List my business on the Marketplace"
                  : "List my business on Nearby Services"}
            </span>
            <span className="block text-sm text-ink-muted">
              Untick to hide your business for a while. You can switch it back
              on any time.
            </span>
          </span>
        </label>
      </Section>

      <div className="sticky bottom-20 z-10 flex flex-wrap items-center gap-3 rounded-2xl bg-surface/95 py-2 backdrop-blur lg:bottom-2">
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? "Saving…" : isNew ? "Create my business" : "Save changes"}
        </button>
        {saved && (
          <span className="text-sm font-medium text-emerald-700">Saved.</span>
        )}
        {saveError && (
          <span role="alert" className="text-sm font-medium text-red-700">
            We couldn't save. Check your connection and try again.
          </span>
        )}
      </div>
    </form>
  );
}

function HoursEditor({
  hours,
  onChange,
}: {
  hours: Partial<Record<DayKey, string>>;
  onChange: (h: Partial<Record<DayKey, string>>) => void;
}) {
  const setDay = (day: DayKey, value: string | null) => {
    const next = { ...hours };
    if (value) next[day] = value;
    else delete next[day];
    onChange(next);
  };
  return (
    <ul className="divide-y divide-brand-navy/5">
      {DAY_KEYS.map((day) => {
        const value = hours[day];
        const [from, to] = (value ?? "08:00-18:00").split("-");
        return (
          <li key={day} className="flex flex-wrap items-center gap-3 py-2">
            <label className="flex w-36 items-center gap-2 font-medium">
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand-blue"
                checked={Boolean(value)}
                onChange={(e) =>
                  setDay(day, e.target.checked ? "08:00-18:00" : null)
                }
              />
              {DAY_NAMES[day]}
            </label>
            {value ? (
              <span className="flex items-center gap-2 text-sm">
                <input
                  aria-label={`${DAY_NAMES[day]} opens`}
                  type="time"
                  className="input w-32 px-3 py-2"
                  value={from}
                  onChange={(e) => setDay(day, `${e.target.value}-${to}`)}
                />
                to
                <input
                  aria-label={`${DAY_NAMES[day]} closes`}
                  type="time"
                  className="input w-32 px-3 py-2"
                  value={to}
                  onChange={(e) => setDay(day, `${from}-${e.target.value}`)}
                />
              </span>
            ) : (
              <span className="text-sm text-ink-muted">Closed</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card space-y-3">
      <h2 className="font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-semibold">{label}</span>
      {children}
      <FieldError text={error} />
    </label>
  );
}

function FieldError({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <span data-field-error className="block text-sm font-medium text-red-700">
      {text}
    </span>
  );
}

export function ToggleChip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`rounded-full px-3.5 py-2 text-sm font-semibold transition ${on ? "bg-brand-navy text-white" : "bg-surface-raised text-brand-navy ring-1 ring-brand-navy/15 hover:ring-brand-blue"}`}
    >
      {children}
    </button>
  );
}
