export function validateEmail(value) {
  if (!value.trim()) return 'Enter your email address.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Use a valid email format (name@school.edu).';
  return '';
}

export function validatePassword(value) {
  if (!value) return 'Enter your password.';
  if (value.length < 8) return 'Password must be at least 8 characters.';
  if (value.length > 72) return 'Password must be 72 characters or fewer.';
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) {
    return 'Password must include a letter and a number.';
  }
  return '';
}

export function validateLoginPassword(value) {
  if (!value) return 'Enter your password.';
  if (value.length > 72) return 'Password must be 72 characters or fewer.';
  return '';
}

export function validateName(value) {
  if (!value.trim()) return 'Enter your name.';
  if (value.trim().length < 2) return 'Name should be at least 2 characters.';
  return '';
}

/** Optional listing photo — empty means category artwork is used */
export function validateOptionalImageUrl(value) {
  if (!value || !String(value).trim()) return '';
  const trimmed = value.trim();
  if (trimmed.startsWith('/uploads/') && !trimmed.includes('..')) return '';
  try {
    const u = new URL(trimmed);
    if (!['http:', 'https:'].includes(u.protocol)) return 'URL must start with http:// or https://';
    return '';
  } catch {
    return 'This does not look like a valid URL.';
  }
}