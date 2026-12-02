import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bookmark, BookmarkCheck } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { setShopSaved, useIsSaved } from './data';

/** "Save this shop": it then shows under My shops in the customer's account. */
export function SaveShopButton({ shopUid, shopName, path }: { shopUid: string; shopName: string; path: string }) {
  const { user } = useAuth();
  const location = useLocation();
  const saved = useIsSaved(shopUid, user?.uid);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  if (user?.uid === shopUid) return null;

  const style = 'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ring-1 transition';
  if (!user || user.isAnonymous)
    return (
      <Link to="/sign-in" state={{ from: location.pathname }} className={`${style} text-brand-blue ring-brand-blue/30 hover:bg-brand-blue-50`}>
        <Bookmark className="h-4 w-4" aria-hidden="true" /> Save this shop
      </Link>
    );

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        aria-pressed={saved === true}
        disabled={busy || saved === undefined}
        className={`${style} ${saved ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/30' : 'text-brand-blue ring-brand-blue/30 hover:bg-brand-blue-50'}`}
        onClick={async () => {
          setBusy(true);
          setError(false);
          try {
            await setShopSaved(user.uid, { uid: shopUid, name: shopName, path }, !saved);
          } catch (err) {
            console.error('save shop', err);
            setError(true);
          } finally {
            setBusy(false);
          }
        }}
      >
        {saved ? <BookmarkCheck className="h-4 w-4" aria-hidden="true" /> : <Bookmark className="h-4 w-4" aria-hidden="true" />}
        {saved ? 'Saved to My shops' : 'Save this shop'}
      </button>
      {error && <span className="text-xs text-red-700">That didn't save.</span>}
    </span>
  );
}
