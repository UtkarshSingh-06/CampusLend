export default function ErrorBanner({ title = 'Something went wrong', message, hint }) {
  if (!message) return null;
  return (
    <div className="alert alert-error" role="alert">
      <strong>{title}</strong>
      <p>{message}</p>
      {hint ? <p className="field-hint">{hint}</p> : null}
    </div>
  );
}