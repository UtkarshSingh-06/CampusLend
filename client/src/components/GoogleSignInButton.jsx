import { useEffect, useRef, useState } from 'react';
import api, { getErrorMessage } from '../api/client.js';

const GIS_SRC = 'https://accounts.google.com/gsi/client';

function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  const existing = document.querySelector(`script[src="${GIS_SRC}"]`);
  if (existing) {
    return new Promise((resolve, reject) => {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Google sign-in failed to load')), {
        once: true,
      });
    });
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GIS_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Google sign-in failed to load'));
    document.head.appendChild(script);
  });
}

export default function GoogleSignInButton({ onCredential, disabled }) {
  const buttonRef = useRef(null);
  const [status, setStatus] = useState({ loading: true, enabled: false, clientId: null });
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    api
      .get('/auth/providers')
      .then(({ data }) => {
        if (!cancelled) {
          setStatus({
            loading: false,
            enabled: Boolean(data.data?.google?.enabled),
            clientId: data.data?.google?.clientId || null,
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setStatus({ loading: false, enabled: false, clientId: null });
          setError(getErrorMessage(err));
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!status.enabled || !status.clientId || !buttonRef.current) return undefined;
    let cancelled = false;

    loadGoogleScript()
      .then(() => {
        if (cancelled || !buttonRef.current || !window.google?.accounts?.id) return;
        window.google.accounts.id.initialize({
          client_id: status.clientId,
          callback: (response) => {
            if (response?.credential) onCredential(response.credential);
          },
        });
        buttonRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(buttonRef.current, {
          theme: 'outline',
          size: 'large',
          width: 320,
          text: 'continue_with',
          shape: 'rectangular',
        });
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });

    return () => {
      cancelled = true;
    };
  }, [status.enabled, status.clientId, onCredential]);

  if (status.loading) {
    return <p className="muted auth-divider">Checking Google sign-in…</p>;
  }

  return (
    <div className="google-signin">
      <div className="auth-divider">
        <span>or</span>
      </div>
      {status.enabled ? (
        <div
          ref={buttonRef}
          className={`google-signin__button${disabled ? ' is-disabled' : ''}`}
          aria-disabled={disabled}
        />
      ) : (
        <p className="muted">
          Google sign-in is ready in the app, but this server has no Google client ID yet.
        </p>
      )}
      {error ? <p className="field-error">{error}</p> : null}
    </div>
  );
}
