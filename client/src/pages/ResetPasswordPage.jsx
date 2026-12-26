import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import FormField from '../components/FormField.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { validatePassword } from '../utils/validation.js';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const passwordError = validatePassword(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await api.post('/auth/reset-password', { token: params.get('token'), password });
      navigate('/login', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="panel auth-narrow">
      <PageHeader title="Reset password" subtitle="Choose a new password for your account." />
      <ErrorBanner message={error} />
      <form onSubmit={handleSubmit} noValidate>
        <FormField id="password" label="New password" required>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </FormField>
        <button type="submit" className="btn" disabled={submitting}>
          {submitting ? 'Saving…' : 'Update password'}
        </button>
      </form>
      <p className="muted" style={{ marginTop: '1rem' }}>
        <Link to="/login">Back to log in</Link>
      </p>
    </section>
  );
}
