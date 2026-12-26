import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import PageHeader from '../components/PageHeader.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';

export default function VerifyEmailPage() {
  const { user, isAuthenticated, refreshUser } = useAuth();
  const toast = useToast();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [status, setStatus] = useState(token ? 'working' : 'idle');
  const [error, setError] = useState('');
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    const verify = async () => {
      setStatus('working');
      setError('');
      try {
        await api.post('/auth/verify-email', { token });
        if (cancelled) return;
        if (isAuthenticated) {
          await refreshUser();
        }
        setStatus('verified');
        toast.success('Email verified.');
      } catch (err) {
        if (cancelled) return;
        setStatus('error');
        setError(getErrorMessage(err));
      }
    };
    verify();
    return () => {
      cancelled = true;
    };
  }, [token, isAuthenticated, refreshUser, toast]);

  const resend = async () => {
    setResending(true);
    setError('');
    try {
      const { data } = await api.post('/auth/resend-verification');
      if (data.data?.alreadyVerified) {
        await refreshUser();
        setStatus('verified');
        toast.success('Your email is already verified.');
      } else {
        toast.success('Verification email sent. Check the API console in development.');
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setResending(false);
    }
  };

  const verified = status === 'verified' || user?.emailVerified;

  return (
    <section className="panel auth-narrow">
      <PageHeader
        title="Verify your email"
        subtitle="Confirm this address before listing items or requesting loans."
      />
      <ErrorBanner message={error} />
      {status === 'working' ? <p>Verifying your email…</p> : null}
      {verified ? (
        <p>
          Your email is verified. <Link to="/dashboard">Go to dashboard</Link>
        </p>
      ) : null}
      {!verified && !token ? (
        <p className="muted">
          Open the verification link from your email. In local development the API prints that
          link to the server console.
        </p>
      ) : null}
      {!verified && isAuthenticated ? (
        <button type="button" className="btn" disabled={resending} onClick={resend}>
          {resending ? 'Sending…' : 'Resend verification email'}
        </button>
      ) : null}
      {!verified && !isAuthenticated ? (
        <p className="muted">
          <Link to="/login">Log in</Link> to resend a verification email.
        </p>
      ) : null}
    </section>
  );
}
