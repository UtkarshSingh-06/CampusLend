import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import FormField from '../components/FormField.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { validateEmail, validatePassword } from '../utils/validation.js';

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const next = { email: validateEmail(email), password: validatePassword(password) };
    setFieldErrors(next);
    if (next.email || next.password) return;

    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      toast.success('Welcome back.');
      const dest = location.state?.from || '/dashboard';
      navigate(dest, { replace: true });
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
        hint={error ? 'Reset your password offline if you forgot it, then try again.' : null}
      />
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
      </p>
    </section>
  );
}