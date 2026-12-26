import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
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
  const navigate = useNavigate();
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

  const saveListing = async () => {
    try {
      await api.post(`/saved-items/${id}`);
      toast.success('Listing saved.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const messageOwner = async () => {
    try {
      const { data } = await api.post('/conversations', {
        participantId: item.owner._id,
        itemId: item._id,
      });
      await api.post(`/conversations/${data.data._id}/messages`, {
        body: message || 'Hi, is this item available?',
      });
      toast.success('Message sent.');
      navigate(`/messages?c=${data.data._id}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const reportListing = async () => {
    try {
      await api.post('/reports', {
        targetType: 'item',
        targetId: item._id,
        reason: 'Reported from item details',
      });
      toast.success('Report submitted.');
    } catch (err) {
      toast.error(getErrorMessage(err));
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
            {item.category} · {item.condition} · Owner:{' '}
            {item.owner?._id ? <Link to={`/users/${item.owner._id}`}>{item.owner.name}</Link> : item.owner?.name}
          </p>
          <StatusBadge status={status} animateKey={status} />
          {(item.depositAmount || item.rentalFee) ? (
            <p className="muted">
              {item.depositAmount ? `Deposit $${Number(item.depositAmount).toFixed(2)}` : 'No deposit'}
              {' · '}
              {item.rentalFee ? `Rental fee $${Number(item.rentalFee).toFixed(2)}` : 'No rental fee'}
            </p>
          ) : (
            <p className="muted">Free loan — no deposit or rental fee.</p>
          )}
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
          {isAuthenticated && !isOwner ? (
            <div className="loan-actions" style={{ marginTop: '1rem' }}>
              <button type="button" className="btn alt small" onClick={saveListing}>
                Save listing
              </button>
              <button type="button" className="btn alt small" onClick={messageOwner}>
                Message owner
              </button>
              <button type="button" className="btn alt small" onClick={reportListing}>
                Report listing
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