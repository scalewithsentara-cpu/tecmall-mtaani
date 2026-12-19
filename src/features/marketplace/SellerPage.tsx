import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, MapPin, MessageCircle, Phone, Store, Truck, Wrench } from 'lucide-react';
import { Spinner } from '../../components/ui/Spinner';
import { PRODUCT_CATEGORY_NAMES, type ProductCategoryId } from '../../../shared/catalog';
import { formatPhone, telLink, whatsappLink } from '../../../shared/contact';
import { useAuth } from '../auth/AuthProvider';
import { countShop, useCountShopView } from '../../lib/shopViews';
import { EnquiryForm } from '../enquiries/EnquiryForm';
import { RatingSummary, ShopReviews } from '../customers/Reviews';
import { SaveShopButton } from '../customers/SaveShopButton';
import { Hours } from '../nearby/ShopPage';
import { BnakMemberPill } from '../partners/Bnak';
import { showBnakBadge } from '../../../shared/partners';
import { useSeller, useSellerListings, type Listing, type Seller } from './data';
import { ProductCard, ProductGridSkeleton, productGridClass } from './MarketplacePage';

/** A gadget seller's public page: who they are, how to reach them, and what they sell. */
export function SellerPage({ sellerId: fixedId }: { sellerId?: string } = {}) {
  const params = useParams();
  const sellerId = fixedId ?? params.sellerId;
  const { user } = useAuth();
  const seller = useSeller(sellerId);
  const products = useSellerListings(seller ? seller.id : undefined);
  useCountShopView(seller ? (seller.ownerUid ?? seller.id) : null, seller?.seed);

  if (seller === undefined) return <Spinner label="Loading shop" />;
  if (seller === null)
    return (
      <div className="card space-y-3">
        <p className="font-semibold">This shop isn't available right now.</p>
        <Link to="/marketplace" className="btn-ghost">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to the Marketplace
        </Link>
      </div>
    );

  const isMine = user?.uid === seller.id;
  return (
    <div className="space-y-4">
      <Link to="/marketplace" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-blue">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All products
      </Link>

      <header className="card space-y-3">
        <SellerHeading seller={seller} large />
        {!seller.seed && (
          <div className="flex flex-wrap items-center gap-3">
            <RatingSummary shopUid={seller.ownerUid ?? seller.id} />
            <SaveShopButton shopUid={seller.ownerUid ?? seller.id} shopName={seller.displayName} path={`/marketplace/seller/${seller.id}`} />
          </div>
        )}
        {seller.bio && <p className="whitespace-pre-line">{seller.bio}</p>}
        {seller.photoUrls && seller.photoUrls.length > 0 && (
          <ul className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" aria-label="Shop photos">
            {seller.photoUrls.map((u) => (
              <li key={u} className="shrink-0">
                <a href={u} target="_blank" rel="noreferrer">
                  <img src={u} alt="" loading="lazy" className="h-28 w-36 rounded-xl object-cover ring-1 ring-brand-navy/10" />
                </a>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap gap-1.5">
          {(seller.productCategoryIds ?? []).map((c) => (
            <span key={c} className="rounded-full bg-brand-blue-50 px-2.5 py-1 text-xs font-semibold text-brand-blue">
              {PRODUCT_CATEGORY_NAMES[c as ProductCategoryId] ?? c}
            </span>
          ))}
        </div>
        {seller.brands && seller.brands.length > 0 && (
          <p className="text-sm">
            <span className="font-semibold">Brands:</span> {seller.brands.join(', ')}
          </p>
        )}
        {seller.offers?.includes('repairs') && (
          <Link to={`/nearby/shop/${seller.id}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-blue">
            <Wrench className="h-4 w-4" aria-hidden="true" /> Also does repairs: see services and prices
          </Link>
        )}
        {isMine && (
          <p className="rounded-xl bg-brand-yellow/30 p-3 text-sm">
            This is how customers see your shop.{' '}
            <Link to="/business?tab=products" className="font-semibold text-brand-blue underline">
              Manage your products
            </Link>
          </p>
        )}
      </header>

      {!isMine && !seller.seed && (
        <section className="card space-y-3" aria-labelledby="contact">
          <h2 id="contact" className="font-bold">
            Contact {seller.displayName}
          </h2>
          <ContactButtons seller={seller} text={`Hello ${seller.displayName}, I found your shop on TechMtaani.`} />
          <EnquiryForm
            recipientUid={seller.ownerUid ?? seller.id}
            recipientName={seller.displayName}
            target={{ type: 'seller', id: seller.id }}
            subject="Enquiry"
            placeholder="e.g. Do you have the Samsung A15 in blue? Can you deliver to Kasarani?"
          />
        </section>
      )}

      <section aria-labelledby="products" className="space-y-2">
        <h2 id="products" className="font-bold">
          Products
        </h2>
        {products === undefined ? (
          <ProductGridSkeleton label="Loading products" />
        ) : products.length === 0 ? (
          <p className="card text-ink-muted">No products listed yet. Send an enquiry to ask what they have.</p>
        ) : (
          <ul className={productGridClass}>
            {products.map((l: Listing) => (
              <li key={l.id}>
                <ProductCard listing={l} to={`/marketplace/${l.id}`} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {!seller.seed && <ShopReviews shopUid={seller.ownerUid ?? seller.id} />}
      <Hours shop={{ hours: seller.hours }} />
    </div>
  );
}

export function SellerHeading({ seller, large = false }: { seller: Seller; large?: boolean }) {
  const where = [seller.location?.address, seller.location?.area, seller.location?.city].filter(Boolean).join(', ');
  return (
    <div className="flex items-start gap-3">
      {seller.photoURL ? (
        <img src={seller.photoURL} alt="" className={`${large ? 'h-14 w-14' : 'h-11 w-11'} shrink-0 rounded-2xl object-cover ring-1 ring-brand-navy/10`} />
      ) : (
        <span className={`grid ${large ? 'h-14 w-14' : 'h-11 w-11'} shrink-0 place-items-center rounded-2xl bg-brand-blue-50 text-brand-blue`}>
          <Store className="h-6 w-6" aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {large ? <h1 className="text-2xl font-bold">{seller.displayName}</h1> : <p className="font-bold">{seller.displayName}</p>}
          {seller.verification?.status === 'verified' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
              <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Verified
            </span>
          )}
          {showBnakBadge(seller) && <BnakMemberPill />}
        </div>
        {seller.headline && <p className="text-ink-muted">{seller.headline}</p>}
        {where && (
          <p className="mt-1 flex items-start gap-1.5 text-sm text-ink-muted">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-blue" aria-hidden="true" /> {where}
          </p>
        )}
        {seller.delivery && (
          <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-muted">
            <Truck className="h-4 w-4 shrink-0 text-brand-blue" aria-hidden="true" /> Delivers
          </p>
        )}
      </div>
    </div>
  );
}

export function ContactButtons({ seller, text }: { seller: Seller; text: string }) {
  const phone = seller.contact?.phone;
  const whatsapp = seller.contact?.whatsapp;
  const { user } = useAuth();
  if (!phone && !whatsapp) return null;
  const shopUid = seller.ownerUid ?? seller.id;
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {phone && (
        <a href={telLink(phone)} className="btn-primary" onClick={() => countShop(shopUid, 'calls', user?.uid)}>
          <Phone className="h-4 w-4" aria-hidden="true" /> Call {formatPhone(phone)}
        </a>
      )}
      {whatsapp && (
        <a
          href={whatsappLink(whatsapp, text)}
          onClick={() => countShop(shopUid, 'whatsapp', user?.uid)}
          target="_blank"
          rel="noreferrer"
          className="btn-ghost border-emerald-600/30 text-emerald-700 hover:border-emerald-600 hover:text-emerald-800"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp
        </a>
      )}
    </div>
  );
}
