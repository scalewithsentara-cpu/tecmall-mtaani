import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Spinner } from '../../components/ui/Spinner';
import { useAuth } from '../auth/AuthProvider';
import { useShopName } from '../enquiries/data';
import { RecommendShop, ReviewForm } from './Reviews';

/**
 * /nearby/review/:jobId?s=<shop>&k=<key>: the link a shop sends after a job, so the
 * customer can review it. Walk-in customers need no account: they get a guest sign-in,
 * and the key from the link proves they were the shop's customer.
 */
export function ReviewPage() {
  const { jobId } = useParams();
  const [params] = useSearchParams();
  const shopUid = params.get('s') ?? '';
  const key = params.get('k') ?? undefined;
  const shopName = useShopName(shopUid);
  const { user, loading, signInAnonymously } = useAuth();
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState<number | null>(null);

  useEffect(() => {
    if (!loading && !user && key) signInAnonymously().catch(() => setFailed(true));
  }, [loading, user, key, signInAnonymously]);

  if (!jobId || !shopUid)
    return <p className="card">This review link is incomplete. Ask the shop to send it again.</p>;
  if (failed) return <p className="card">We couldn't open the review form. Check your connection and try again.</p>;
  if (!loading && !user && !key)
    return (
      <p className="card">
        <Link to="/sign-in" className="font-semibold text-brand-blue underline">Sign in</Link> to review {shopName || 'this shop'}.
      </p>
    );
  if (loading || !user || !shopName) return <Spinner label="Opening the review form" />;

  return (
    <div className="space-y-4">
      <Link to={`/nearby/shop/${shopUid}`} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-blue">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {shopName}
      </Link>
      <h1 className="text-2xl font-bold">Review {shopName}</h1>
      {done !== null ? (
        <>
        <p className="flex items-start gap-2 rounded-2xl bg-emerald-50 p-4 text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>
            <strong>Thank you!</strong> Your review helps others find a good shop.{' '}
            <Link to={`/nearby/shop/${shopUid}`} className="font-semibold underline">See it on their page</Link>
          </span>
        </p>
        {done >= 4 && <RecommendShop shopUid={shopUid} shopName={shopName} />}
        </>
      ) : (
        <ReviewForm shopUid={shopUid} shopName={shopName} via={{ type: 'job', id: jobId, key }} onSaved={(rating) => setDone(rating)} />
      )}
    </div>
  );
}
