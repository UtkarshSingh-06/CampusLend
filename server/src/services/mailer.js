const testOutbox = [];

export function getTestOutbox() {
  return testOutbox;
}

export function clearTestOutbox() {
  testOutbox.length = 0;
}

/**
 * Transactional mail boundary.
 * Production delivery stays blocked until EMAIL_PROVIDER credentials exist.
 * Development logs the message body so local verification links are usable.
 */
export async function sendMail({ to, subject, text }) {
  if (!to || !subject || !text) {
    throw new Error('Mail payload is incomplete');
  }

  if (process.env.NODE_ENV === 'test') {
    testOutbox.push({ to, subject, text, sentAt: new Date() });
    return { accepted: true, transport: 'test' };
  }

  const provider = process.env.EMAIL_PROVIDER || 'console';
  if (provider === 'console') {
    if (process.env.NODE_ENV === 'production') {
      const err = new Error('Email provider is not configured');
      err.code = 'EMAIL_PROVIDER_UNCONFIGURED';
      throw err;
    }
    console.log(`[mail] to=${to} subject=${subject}\n${text}`);
    return { accepted: true, transport: 'console' };
  }

  const err = new Error(`Unsupported email provider: ${provider}`);
  err.code = 'EMAIL_PROVIDER_UNSUPPORTED';
  throw err;
}

export async function sendPasswordResetEmail(email, token) {
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  const resetUrl = `${clientUrl}/reset-password?token=${encodeURIComponent(token)}`;
  return sendMail({
    to: email,
    subject: 'Reset your CampusLend password',
    text: `Reset your CampusLend password by opening this link:\n${resetUrl}\nThis link expires in 1 hour.`,
  });
}

export async function sendVerificationEmail(email, token) {
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  const verifyUrl = `${clientUrl}/verify-email?token=${encodeURIComponent(token)}`;
  return sendMail({
    to: email,
    subject: 'Verify your CampusLend email',
    text: `Verify your CampusLend account by opening this link:\n${verifyUrl}\nThis link expires in 24 hours.`,
  });
}
