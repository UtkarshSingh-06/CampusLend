import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import PageHeader from '../components/PageHeader.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import EmptyState from '../components/EmptyState.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { ItemGridSkeleton } from '../components/Skeleton.jsx';
import FormField from '../components/FormField.jsx';

export default function LoansPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [loans, setLoans] = useState([]);
  const [role, setRole] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reviewLoanId, setReviewLoanId] = useState(null);
  const [rating, setRating] = useState(5);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/loans', { params: { role } });
      setLoans(data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [role]);

  const act = async (loanId, action, successMessage) => {
    try {
      await api.post(`/loans/${loanId}/${action}`);
      toast.success(successMessage);
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const submitReview = async () => {
    if (!reviewLoanId) return;
    try {
      await api.post('/reviews', { loanId: reviewLoanId, rating: Number(rating) });
      toast.success('Review submitted.');
      setReviewLoanId(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <section>
      <PageHeader title="Requests" subtitle="Manage borrowing and lending in one place." />
      <div className="filters">
        <FormField id="role" label="Show">
          <select id="role" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="all">All activity</option>
            <option value="lending">Lending</option>
            <option value="borrowing">Borrowing</option>
          </select>
        </FormField>
      </div>
      <ErrorBanner message={error} />
      {loading ? (
        <ItemGridSkeleton count={2} />
      ) : loans.length === 0 ? (
        <EmptyState
          title="No requests yet"
          description="Discover an item and send a request, or list something to lend."
          actionLabel="Discover items"
          actionTo="/items"
        />
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {loans.map((loan) => {
            const isOwner = loan.owner._id === user._id;
            const isBorrower = loan.borrower._id === user._id;
            return (
              <li key={loan._id} className="panel loan-card">
                <div className="loan-card__head">
                  <strong>{loan.item?.title}</strong>
                  <StatusBadge status={loan.status} animateKey={`${loan._id}-${loan.status}`} />
                </div>
                <p className="muted">
                  Borrower: {loan.borrower.name} · Owner: {loan.owner.name}
                </p>
                {loan.pickupDeadline ? (
                  <p className="muted">Pickup by {new Date(loan.pickupDeadline).toLocaleString()}</p>
                ) : null}
                {loan.dueDate ? (
                  <p className="muted">Due {new Date(loan.dueDate).toLocaleString()}</p>
                ) : null}
                {loan.amountDueCents ? (
                  <p className="muted">
                    Payment: {(loan.amountDueCents / 100).toFixed(2)} USD · {loan.paymentStatus}
                  </p>
                ) : null}
                <div className="loan-actions">
                  {isOwner && loan.status === 'requested' ? (
                    <>
                      <button
                        type="button"
                        className="btn small"
                        onClick={() => act(loan._id, 'approve', 'Request approved.')}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="btn danger small"
                        onClick={() => act(loan._id, 'reject', 'Request rejected.')}
                      >
                        Reject
                      </button>
                    </>
                  ) : null}
                  {isBorrower && loan.status === 'approved' && loan.paymentStatus === 'unpaid' ? (
                    <button
                      type="button"
                      className="btn small"
                      onClick={async () => {
                        try {
                          const { data } = await api.post(`/payments/loans/${loan._id}/checkout`);
                          window.location.assign(
                            data.data.checkoutUrl || `/payments/${data.data._id}`,
                          );
                        } catch (err) {
                          toast.error(getErrorMessage(err));
                        }
                      }}
                    >
                      Pay deposit
                    </button>
                  ) : null}
                  {isOwner && loan.status === 'approved' ? (
                    <button
                      type="button"
                      className="btn small"
                      disabled={loan.paymentStatus === 'unpaid'}
                      onClick={() => act(loan._id, 'borrowed', 'Marked as borrowed.')}
                    >
                      Mark as borrowed
                    </button>
                  ) : null}
                  {isOwner && loan.status === 'borrowed' ? (
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => act(loan._id, 'returned', 'Marked as returned.')}
                    >
                      Mark as returned
                    </button>
                  ) : null}
                  {isBorrower && ['requested', 'approved'].includes(loan.status) ? (
                    <button
                      type="button"
                      className="btn alt small"
                      onClick={() => act(loan._id, 'cancel', 'Request cancelled.')}
                    >
                      Cancel
                    </button>
                  ) : null}
                  {loan.status === 'returned' ? (
                    <button
                      type="button"
                      className="btn alt small"
                      onClick={() => setReviewLoanId(loan._id)}
                    >
                      Leave review
                    </button>
                  ) : null}
                  {isBorrower && loan.status === 'borrowed' ? (
                    <button
                      type="button"
                      className="btn alt small"
                      onClick={() => {
                        const dueDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
                        api
                          .post(`/loans/${loan._id}/extension`, { dueDate })
                          .then(() => {
                            toast.success('Extension requested.');
                            return load();
                          })
                          .catch((err) => toast.error(getErrorMessage(err)));
                      }}
                    >
                      Request extension
                    </button>
                  ) : null}
                  {isOwner && loan.extensionStatus === 'requested' ? (
                    <>
                      <button
                        type="button"
                        className="btn small"
                        onClick={() => act(loan._id, 'extension/approve', 'Extension approved.')}
                      >
                        Approve extension
                      </button>
                      <button
                        type="button"
                        className="btn alt small"
                        onClick={() => act(loan._id, 'extension/reject', 'Extension rejected.')}
                      >
                        Reject extension
                      </button>
                    </>
                  ) : null}
                  {['approved', 'borrowed', 'returned'].includes(loan.status) ? (
                    <button
                      type="button"
                      className="btn alt small"
                      onClick={() => {
                        api
                          .post(`/loans/${loan._id}/disputes`, { reason: 'Issue reported from loan page' })
                          .then(() => toast.success('Dispute opened.'))
                          .catch((err) => toast.error(getErrorMessage(err)));
                      }}
                    >
                      Open dispute
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {reviewLoanId ? (
        <div className="panel" style={{ marginTop: '1rem' }}>
          <h2>Leave a review</h2>
          <FormField id="rating" label="Rating (1–5)">
            <select id="rating" value={rating} onChange={(e) => setRating(e.target.value)}>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} stars
                </option>
              ))}
            </select>
          </FormField>
          <div className="loan-actions">
            <button type="button" className="btn small" onClick={submitReview}>
              Submit review
            </button>
            <button
              type="button"
              className="btn alt small"
              onClick={() => setReviewLoanId(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}