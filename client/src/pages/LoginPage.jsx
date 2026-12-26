import { useCallback, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import FormField from '../components/FormField.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { validateEmail, validateLoginPassword } from '../utils/validation.js';
import GoogleSignInButton from '../components/GoogleSignInButton.jsx';

export default function LoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const finishLogin = useCallback(
    (user) => {
      toast.success('Welcome back.');
      const dest = location.state?.from || '/dashboard';
      navigate(user?.emailVerified === false ? '/verify-email' : dest, { replace: true });
    },
    [location.state, navigate, toast],
  );

  const handleGoogle = useCallback(
    async (credential) => {
      setError('');
      setSubmitting(true);
      try {
        const user = await loginWithGoogle(credential);
        finishLogin(user);
      } catch (err) {
        const msg = getErrorMessage(err);
        setError(msg);
        toast.error('Could not log in with Google.');
      } finally {
        setSubmitting(false);
      }
    },
    [finishLogin, loginWithGoogle, toast],
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    const next = { email: validateEmail(email), password: validateLoginPassword(password) };
    setFieldErrors(next);
    if (next.email || next.password) return;

    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      finishLogin(user);
    } catch (err) {
      const msg = getErrorMessage(err);
      setError(msg);
      toast.error('Could not log in. Check your email and password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="panel auth-narrow">
      <PageHeader title="Log in" subtitle="Access your listings, requests, and dashboard." />
      <ErrorBanner
        message={error}
        hint={error ? 'Use Forgot password if you cannot remember your credentials.' : null}
      />
      <GoogleSignInButton onCredential={handleGoogle} disabled={submitting} />
      <form onSubmit={handleSubmit} noValidate>
        <FormField id="email" label="Email" error={fieldErrors.email} required>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'email-error' : undefined}
            onChange={(e) => setEmail(e.target.value)}
          />
        </FormField>
        <FormField id="password" label="Password" error={fieldErrors.password} required>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            aria-invalid={Boolean(fieldErrors.password)}
            onChange={(e) => setPassword(e.target.value)}
          />
        </FormField>
        <button type="submit" className="btn" disabled={submitting}>
          {submitting ? 'Logging in…' : 'Log in'}
        </button>
      </form>
      <p className="muted" style={{ marginTop: '1rem' }}>
        No account? <Link to="/register">Sign up</Link>
        {' · '}
        <Link to="/forgot-password">Forgot password</Link>
      </p>
    </section>
  );
}