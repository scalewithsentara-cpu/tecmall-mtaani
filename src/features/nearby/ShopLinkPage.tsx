import { useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { Spinner } from '../../components/ui/Spinner';
import { db } from '../../lib/firebase';
import { NotFoundPage } from '../home/NotFoundPage';
import { SellerPage } from '../marketplace/SellerPage';
import { ShopPage } from './ShopPage';
import { useShopLinkOwner } from './shopLinks';

/**
 * techmtaani.online/<name>: a business's readable link. Opens its repair page when it
 * repairs (that page links to its products), otherwise its Marketplace shop page.
 */
export function ShopLinkPage() {
  const { slug = '' } = useParams();
  const lower = slug.toLowerCase();
  const owner = useShopLinkOwner(lower);
  const repairs = useShowsRepairs(owner ?? undefined);

  if (slug !== lower) return <Navigate to={`/${lower}`} replace />;
  if (owner === undefined) return <Spinner label="Loading shop" />;
  if (owner === null) return <NotFoundPage />;
  if (repairs === undefined) return <Spinner label="Loading shop" />;
  return repairs ? <ShopPage providerId={owner} /> : <SellerPage sellerId={owner} />;
}

/** Whether the owner's repair profile is open to the public. undefined while checking. */
function useShowsRepairs(uid: string | undefined): boolean | undefined {
  const [state, setState] = useState<{ uid: string; shows: boolean } | undefined>(undefined);
  useEffect(() => {
    if (!uid || !db) return;
    let live = true;
    getDoc(doc(db, 'providers', uid))
      .then((s) => s.exists() && s.get('published') === true && s.get('moderation.status') === 'ok')
      .catch(() => false) // hidden profiles are not readable by the public
      .then((shows) => live && setState({ uid, shows }));
    return () => {
      live = false;
    };
  }, [uid]);
  return state && state.uid === uid ? state.shows : undefined;
}
