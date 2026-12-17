import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import ItemArt from '../components/ItemArt.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import FormField from '../components/FormField.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import { ItemGridSkeleton } from '../components/Skeleton.jsx';
import PageHeader from '../components/PageHeader.jsx';

export default function ItemDetailPage() {
  const { id } = useParams();
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();
  const [item, setItem] = useState(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const { data } = await api.get(`/items/${id}`);
        setItem(data.data);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  const requestBorrow = async () => {
    setSubmitting(true);
    try {
      await api.post('/loans', { itemId: id, message });
      toast.success('Request sent. Track it under Requests.');
    } catch (err) {
      const msg = getErrorMessage(err);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <ItemGridSkeleton count={1} />;
  if (error || !item) {
    return (
      <section>
        <ErrorBanner
          title="Item unavailable"
          message={error || 'This item could not be found.'}
          hint="Return to Discover and pick another listing."
        />
        <Link to="/items" className="btn alt">
          Back to Discover
        </Link>
      </section>
    );
  }

  const isOwner =
    user && item.owner?._id && String(item.owner._id) === String(user._id);
  const status =
    item.availabilityStatus ||
    (item.isListed ? (item.isAvailable ? 'available' : 'on_loan') : 'unlisted');
  const canRequest = isAuthenticated && !isOwner && item.isListed && item.isAvailable;

  return (
    <article>
      <PageHeader title={item.title} />
      <div className="detail-layout">
        <ItemArt category={item.category} title={item.title} imageUrl={item.imageUrl} />
        <div>
          <p className="muted">
            {item.category} · {item.condition} · Owner: {item.owner?.name}
          </p>
          <StatusBadge status={status} animateKey={status} />
          <p className="item-description" style={{ marginTop: '1rem' }}>
            {item.description}
          </p>

          {canRequest ? (
            <div className="panel" style={{ marginTop: '1.5rem' }}>
              <h2>Request this item</h2>
              <FormField
                id="msg"
                label="Message to owner"
                hint="Optional — when you need it or how you'll pick it up."
              >
                <textarea
                  id="msg"
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </FormField>
              <button
                type="button"
                className="btn"
                disabled={submitting}
                onClick={requestBorrow}
              >
                {submitting ? 'Sending…' : 'Request item'}
              </button>
            </div>
          ) : null}
          {!isAuthenticated ? (
            <p className="muted">
              <Link to="/login">Log in</Link> to request this item.
            </p>
          ) : null}
          {isOwner ? (
            <div className="alert alert-info" style={{ marginTop: '1rem' }}>
              <p style={{ margin: '0 0 0.75rem' }}>
                This is your listing. Approve or reject incoming requests on{' '}
                <Link to="/loans">Requests</Link>.
              </p>
              <Link to={`/items/${item._id}/edit`} className="btn alt small">
                Edit listing
              </Link>
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}