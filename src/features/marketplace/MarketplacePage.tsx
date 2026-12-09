import { useMemo, useState } from 'react';
import { Link, Route, Routes, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Camera, MapPin, Search, ShoppingBag, Store } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Spinner } from '../../components/ui/Spinner';
import { PRODUCT_CATEGORIES, TECHMALL_SELLER_ID } from '../../../shared/catalog';
import { listingPhotos, sizedPhoto, useListing, useListings, useSeller, type Listing } from './data';
import { AvailabilityBadge, CategoryIcon, conditionText, priceText } from './ui';
import { useAuth } from '../auth/AuthProvider';
import { PhotosPage } from './PhotosPage';
import { ContactButtons, SellerHeading, SellerPage } from './SellerPage';
import { useCountShopView } from '../../lib/shopViews';
import { EnquiryForm } from '../enquiries/EnquiryForm';

export function MarketplacePage() {
  return (
    <Routes>
      <Route index element={<Catalog />} />
      <Route path="photos" element={<PhotosPage />} />
      <Route path="seller/:sellerId" element={<SellerPage />} />
      <Route path=":id" element={<ListingDetail />} />
    </Routes>
  );
}

const categoryOrder = new Map<string, number>(PRODUCT_CATEGORIES.map((c, i) => [c.id, i]));

function Catalog() {
  const { data, loading, error } = useListings();
  const [params, setParams] = useSearchParams();
  const category = params.get('category') ?? '';
  const [text, setText] = useState('');
  const { hasRole } = useAuth();

  const shown = useMemo(() => {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    return data
      .filter((l) => !category || l.categoryId === category)
      .filter((l) => {
        const hay = `${l.title} ${l.brand} ${l.model} ${l.categoryId}`.toLowerCase();
        return words.every((w) => hay.includes(w));
      })
      .sort((a, b) => (categoryOrder.get(a.categoryId) ?? 99) - (categoryOrder.get(b.categoryId) ?? 99) || (a.price.amount ?? 0) - (b.price.amount ?? 0));
  }, [data, category, text]);

  const pick = (id: string) => setParams(id ? { category: id } : {}, { replace: true });

  return (
    <div className="space-y-5">
      <PageHeader icon={ShoppingBag} title="Marketplace" subtitle="Phones, laptops, TVs and more from TechMtaani and local gadget shops.">
        <label className="relative block">
          <span className="sr-only">Search products</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
          <input className="input pl-10" placeholder="Search e.g. Samsung, PS5, router" value={text} onChange={(e) => setText(e.target.value)} />
        </label>
      </PageHeader>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Categories">
        <Chip active={!category} onClick={() => pick('')}>
          All
        </Chip>
        {PRODUCT_CATEGORIES.map((c) => (
          <Chip key={c.id} active={category === c.id} onClick={() => pick(c.id)}>
            <CategoryIcon id={c.id} className="h-4 w-4" /> {c.name}
          </Chip>
        ))}
      </div>

      {hasRole('admin') && (
        <Link to="photos" className="btn-ghost w-full sm:w-auto">
          <Camera className="h-4 w-4" aria-hidden="true" /> Manage product photos
        </Link>
      )}

      {loading ? (
        <ProductGridSkeleton label="Loading products" />
      ) : error ? (
        <p className="card text-ink-muted">We couldn't load products right now. Please refresh the page.</p>
      ) : shown.length === 0 ? (
        <p className="card text-ink-muted">No products match yet. Try another word or category.</p>
      ) : (
        <>
          <p className="text-sm text-ink-muted">{shown.length} products · prices in Kenya shillings</p>
          <ul className={productGridClass}>
            {shown.map((l) => (
              <li key={l.id}>
                <ProductCard listing={l} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition ${
        active ? 'bg-brand-navy text-white' : 'bg-surface-raised text-brand-navy ring-1 ring-brand-navy/10 hover:ring-brand-blue'
      }`}
    >
      {children}
    </button>
  );
}

export function ProductCard({ listing: l, to }: { listing: Listing; to?: string }) {
  const specs = Object.values(l.specs ?? {}).slice(0, 3);
  const photos = listingPhotos(l);
  const cover = photos.urls[0];
  return (
    <Link
      to={to ?? l.id}
      className="tap group flex h-full flex-col overflow-hidden rounded-2xl bg-surface-raised shadow-sm ring-1 ring-brand-navy/5 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-brand-blue/40"
    >
      <span className="relative block aspect-[4/3] overflow-hidden bg-white">
        {cover ? (
          <img
            src={sizedPhoto(cover, 600)}
            alt=""
            loading="lazy"
            decoding="async"
            width={600}
            height={450}
            className={`h-full w-full transition duration-300 group-hover:scale-105 ${photos.stock ? 'object-cover' : 'object-contain p-2'}`}
          />
        ) : (
          <span className="grid h-full w-full place-items-center bg-brand-blue-50 text-brand-blue transition group-hover:bg-brand-blue group-hover:text-white">
            <CategoryIcon id={l.categoryId} className="h-12 w-12" />
          </span>
        )}
        {l.condition !== 'new' && (
          <span className="absolute left-2 top-2 rounded-full bg-brand-yellow px-2 py-0.5 text-xs font-semibold text-brand-navy shadow-sm">
            {conditionText[l.condition]}
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col p-3 sm:p-4">
        <span className="truncate text-xs text-ink-muted">{l.brand}</span>
        <span className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug sm:text-base">{l.title}</span>
        {specs.length > 0 && <span className="mt-1 hidden truncate text-xs text-ink-muted sm:block">{specs.join(' · ')}</span>}
        <span className="mt-auto pt-2">
          <span className="block text-base font-bold text-brand-blue sm:text-lg">{priceText(l.price)}</span>
          <span className="mt-1 flex flex-wrap items-center gap-1.5">
            <AvailabilityBadge value={l.availability} />
          </span>
          {l.ownerUid !== TECHMALL_SELLER_ID && l.location?.area && (
            <span className="mt-1.5 flex items-center gap-1 text-xs text-ink-muted">
              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" /> <span className="truncate">{l.location.area}</span>
            </span>
          )}
        </span>
      </span>
    </Link>
  );
}

/** The product grid: two big photos side by side on phones, more on wider screens. */
export const productGridClass = 'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4';

/** Shimmer placeholders in the shape of the product grid. */
export function ProductGridSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" className={productGridClass}>
      <span className="sr-only">{label}…</span>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="overflow-hidden rounded-2xl bg-surface-raised ring-1 ring-brand-navy/5" aria-hidden="true">
          <div className="skeleton aspect-[4/3] w-full rounded-none" />
          <div className="space-y-2 p-3">
            <div className="skeleton h-3 w-1/3" />
            <div className="skeleton h-4 w-4/5" />
            <div className="skeleton h-4 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ListingDetail() {
  const { id } = useParams();
  const { data: l, loading } = useListing(id);
  const { hasRole } = useAuth();
  const [shownImage, setShownImage] = useState(0);
  if (loading) return <Spinner label="Loading product" />;
  if (!l)
    return (
      <div className="space-y-4">
        <BackLink />
        <p className="card text-ink-muted">This product is no longer available.</p>
      </div>
    );

  const photos = listingPhotos(l);
  return (
    <div className="space-y-4">
      <BackLink />
      <article className="card space-y-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8 lg:space-y-0">
        {photos.urls.length > 0 && (
          <div className="-mx-5 -mt-5 space-y-2 lg:sticky lg:top-20 lg:m-0">
            <div className="relative overflow-hidden rounded-t-2xl bg-white lg:rounded-2xl lg:ring-1 lg:ring-brand-navy/5">
              <img
                src={photos.urls[Math.min(shownImage, photos.urls.length - 1)]}
                alt={photos.stock ? `Sample photo for ${l.title}` : l.title}
                decoding="async"
                width={900}
                height={675}
                className={`aspect-[4/3] w-full ${photos.stock ? 'object-cover' : 'object-contain p-3'}`}
              />
              {photos.stock && (
                <span className="absolute bottom-2 left-2 rounded-lg bg-brand-navy/75 px-2 py-1 text-xs font-semibold text-white">
                  Sample photo. The actual product may look different.
                </span>
              )}
            </div>
            {photos.urls.length > 1 && (
              <div className="flex gap-2 overflow-x-auto px-5 pb-1 lg:px-0">
                {photos.urls.map((url, i) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => setShownImage(i)}
                    aria-label={`Photo ${i + 1}`}
                    aria-pressed={i === shownImage}
                    className={`press shrink-0 rounded-xl ring-2 ${i === shownImage ? 'ring-brand-blue' : 'ring-transparent'}`}
                  >
                    <img src={url} alt="" loading="lazy" className="h-20 w-20 rounded-xl bg-white object-contain" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <div className={`space-y-5 ${photos.urls.length === 0 ? 'lg:col-span-2' : ''}`}>
          <div className="flex gap-4">
            {photos.urls.length === 0 && (
              <span className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-brand-blue-50 text-brand-blue">
                <CategoryIcon id={l.categoryId} className="h-10 w-10" />
              </span>
            )}
            <div>
              <p className="text-sm text-ink-muted">
                {l.brand} · {conditionText[l.condition]}
              </p>
              <h1 className="text-2xl font-bold leading-tight">{l.title}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="text-2xl font-bold text-brand-blue">{priceText(l.price)}</span>
                <AvailabilityBadge value={l.availability} />
              </div>
            </div>
          </div>

          <p>{l.description}</p>

          {Object.keys(l.specs ?? {}).length > 0 && (
            <dl className="grid gap-x-6 gap-y-2 rounded-2xl bg-surface p-4 sm:grid-cols-2">
              {Object.entries(l.specs).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 border-b border-brand-navy/5 pb-2 text-sm">
                  <dt className="capitalize text-ink-muted">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          )}

          {l.ownerUid === TECHMALL_SELLER_ID && (
            <p className="flex items-center gap-2 text-sm text-ink-muted">
              <Store className="h-4 w-4 text-brand-blue" aria-hidden="true" /> Sold by TechMtaani. Prices are a guide and may change.
            </p>
          )}

          {hasRole('admin') && l.ownerUid === TECHMALL_SELLER_ID && (
            <Link to={`/marketplace/photos?product=${l.id}`} className="btn-ghost">
              <Camera className="h-4 w-4" aria-hidden="true" /> Manage photos
            </Link>
          )}
        </div>
      </article>
      {l.ownerUid === TECHMALL_SELLER_ID ? <AskTechMtaani listing={l} /> : <SoldBy listing={l} />}
    </div>
  );
}

/** Questions about TechMtaani's own products go to the TechMtaani team (admins). */
function AskTechMtaani({ listing: l }: { listing: Listing }) {
  const { hasRole } = useAuth();
  if (hasRole('admin'))
    return (
      <p className="card text-sm">
        Customer questions about this product arrive in{' '}
        <Link to="/enquiries?tab=store" className="font-semibold text-brand-blue underline">
          the TechMtaani store inbox
        </Link>
        .
      </p>
    );
  return (
    <section className="card space-y-3" aria-labelledby="ask-techmtaani">
      <h2 id="ask-techmtaani" className="font-semibold">
        Ask TechMtaani about this product
      </h2>
      <EnquiryForm
        recipientUid={TECHMALL_SELLER_ID}
        recipientName="TechMtaani"
        target={{ type: 'listing', id: l.id }}
        subject={`About: ${l.title}`.slice(0, 140)}
        title="Send us a question"
        initialMessage={`Hello, is the ${l.title} still available?`}
        placeholder="e.g. Is it still available? Can you deliver to Kisumu?"
      />
    </section>
  );
}

/** Who sells a local shop's product, and the ways to ask about it. */
function SoldBy({ listing: l }: { listing: Listing }) {
  const seller = useSeller(l.ownerUid);
  const { user } = useAuth();
  useCountShopView(seller ? (seller.ownerUid ?? seller.id) : null, seller?.seed);
  if (seller === undefined) return <Spinner label="Loading the shop" />;
  if (seller === null) return <p className="card text-sm text-ink-muted">This shop isn't taking enquiries right now. Check back later.</p>;
  const isMine = user?.uid === seller.id;
  const price = priceText(l.price);
  return (
    <section className="card space-y-3" aria-labelledby="sold-by">
      <h2 id="sold-by" className="text-sm font-semibold text-ink-muted">
        Sold by
      </h2>
      <SellerHeading seller={seller} />
      <Link to={`/marketplace/seller/${seller.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-blue">
        See the shop and all its products <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
      {isMine ? (
        <p className="rounded-xl bg-brand-yellow/30 p-3 text-sm">
          This is your product.{' '}
          <Link to="/business?tab=products" className="font-semibold text-brand-blue underline">
            Edit it in your Business Hub
          </Link>
        </p>
      ) : seller.seed ? null : (
        <>
          <ContactButtons seller={seller} text={`Hello ${seller.displayName}, I saw "${l.title}" (${price}) on TechMtaani. Is it still available?`} />
          <EnquiryForm
            recipientUid={seller.ownerUid ?? seller.id}
            recipientName={seller.displayName}
            target={{ type: 'listing', id: l.id }}
            subject={`About: ${l.title}`.slice(0, 140)}
            title="Or ask about this product"
            initialMessage={`Hello, is the ${l.title} still available?`}
            placeholder="e.g. Is it still available? Can you deliver?"
          />
        </>
      )}
    </section>
  );
}

function BackLink() {
  return (
    <Link to="/marketplace" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-blue">
      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All products
    </Link>
  );
}
