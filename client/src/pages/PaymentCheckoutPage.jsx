import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import PageHeader from '../components/PageHeader.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import FormField from '../components/FormField.jsx';
import { ItemGridSkeleton } from '../components/Skeleton.jsx';

export default function PaymentCheckoutPage() {
  const { id } = useParams();
  const toast = useToast();
  const navigate = useNavigate();
  const [payment, setPayment] = useState(null);
  const [cardNumber, setCardNumber] = useState('4242424242424242');
  const [cvc, setCvc] = useState('123');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .get(`/payments/${id}`)
      .then(({ data }) => setPayment(data.data))
      .catch((err) => setError(getErrorMessage(err)));
  }, [id]);

  const pay = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const { data } = await api.post(`/payments/${id}/confirm`, { cardNumber, cvc });
      setPayment(data.data);
      toast.success('Payment received.');
      navigate('/loans');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (!payment && !error) return <ItemGridSkeleton count={1} />;

  return (
    <section className="panel auth-narrow">
      <PageHeader
        title="Pay for this loan"
        subtitle="The deposit is refunded after a confirmed return. The rental fee is not."
      />
      <ErrorBanner message={error} />
      {payment ? (
        <>
          <p>
            Amount due: <strong>${(payment.amountCents / 100).toFixed(2)}</strong>
          </p>
          <p className="muted">
            Deposit ${(payment.depositCents / 100).toFixed(2)} · Fee $
            {(payment.rentalFeeCents / 100).toFixed(2)} · {payment.status}
          </p>
          {payment.provider === 'stripe' && payment.checkoutUrl ? (
            <a className="btn" href={payment.checkoutUrl}>
              Continue to Stripe
            </a>
          ) : payment.status === 'paid' ? (
            <p>This payment is already complete.</p>
          ) : (
            <form onSubmit={pay}>
              <p className="muted">
                Local checkout uses Stripe-style test cards. Success: 4242 4242 4242 4242. Decline:
                4000 0000 0000 0002.
              </p>
              <FormField id="cardNumber" label="Card number" required>
                <input
                  id="cardNumber"
                  inputMode="numeric"
                  autoComplete="cc-number"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                />
              </FormField>
              <FormField id="cvc" label="CVC" required>
                <input
                  id="cvc"
                  inputMode="numeric"
                  autoComplete="cc-csc"
                  value={cvc}
                  onChange={(e) => setCvc(e.target.value)}
                />
              </FormField>
              <button type="submit" className="btn" disabled={submitting}>
                {submitting ? 'Processing…' : 'Pay now'}
              </button>
            </form>
          )}
        </>
      ) : null}
      <p className="muted" style={{ marginTop: '1rem' }}>
        <Link to="/loans">Back to requests</Link>
      </p>
    </section>
  );
}
