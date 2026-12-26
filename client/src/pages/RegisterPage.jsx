import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import GoogleSignInButton from '../components/GoogleSignInButton.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import FormField from '../components/FormField.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { validateEmail, validateName, validatePassword } from '../utils/validation.js';

export default function RegisterPage() {
  const { register, loginWithGoogle } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleGoogle = useCallback(
    async (credential) => {
      setError('');
      setSubmitting(true);
      try {
        await loginWithGoogle(credential);
        toast.success('Signed in with Google.');
        navigate('/dashboard', { replace: true });
      } catch (err) {
        setError(getErrorMessage(err));
        toast.error('Could not continue with Google.');
      } finally {
        setSubmitting(false);
      }
    },
    [loginWithGoogle, navigate, toast],
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    const next = {
      name: validateName(form.name),
      email: validateEmail(form.email),
      password: validatePassword(form.password),
    };
    setFieldErrors(next);
    if (next.name || next.email || next.password) return;

    setError('');
    setSubmitting(true);
    try {
      await register(form.name, form.email, form.password);
      toast.success('Account created. Check your email to verify your account.');
      navigate('/verify-email', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      toast.error('Registration failed. Try a different email.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="panel auth-narrow">
      <PageHeader title="Create account" subtitle="Join your campus lending community." />
      <ErrorBanner message={error} hint={error ? 'If this email is taken, log in instead.' : null} />
      <GoogleSignInButton onCredential={handleGoogle} disabled={submitting} />
      <form onSubmit={handleSubmit} noValidate>
        <FormField id="name" label="Name" error={fieldErrors.name} required>
          <input
            id="name"
            value={form.name}
            aria-invalid={Boolean(fieldErrors.name)}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </FormField>
        <FormField id="email" label="Email" error={fieldErrors.email} required>
          <input
            id="email"
            type="email"
            value={form.email}
            aria-invalid={Boolean(fieldErrors.email)}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </FormField>
        <FormField
          id="password"
          label="Password"
          error={fieldErrors.password}
          hint="8 to 72 characters, including a letter and a number."
          required
        >
          <input
            id="password"
            type="password"
            value={form.password}
            aria-invalid={Boolean(fieldErrors.password)}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        </FormField>
        <button type="submit" className="btn" disabled={submitting}>
          {submitting ? 'Creating…' : 'Sign up'}
        </button>
      </form>
      <p className="muted" style={{ marginTop: '1rem' }}>
        Already registered? <Link to="/login">Log in</Link>
      </p>
    </section>
  );
}