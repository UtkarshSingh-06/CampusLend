export default function FormField({
  id,
  label,
  error,
  hint,
  children,
  required,
}) {
  return (
    <div className="form-field">
      <label htmlFor={id}>
        {label}
        {required ? (
          <>
            {' '}
            <span className="muted" aria-hidden="true">
              (required)
            </span>
          </>
        ) : null}
      </label>
      {children}
      {error ? (
        <p id={id ? `${id}-error` : undefined} className="field-error" role="alert">
          {error}
        </p>
      ) : null}
      {hint && !error ? <p className="field-hint">{hint}</p> : null}
    </div>
  );
}