export const PASSWORD_POLICY_MESSAGE =
  'Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character.';

export const PASSWORD_HINT =
  'Use 8+ characters with uppercase, lowercase, a number, and a special character.';

export function getPasswordChecks(password = '') {
  const value = String(password || '');
  return {
    length: value.length >= 8,
    lowercase: /[a-z]/.test(value),
    uppercase: /[A-Z]/.test(value),
    number: /[0-9]/.test(value),
    special: /[^A-Za-z0-9]/.test(value),
  };
}

export function validatePassword(password = '') {
  const value = String(password || '');
  if (!value) {
    return { valid: false, message: 'Password is required', checks: getPasswordChecks(value) };
  }
  const checks = getPasswordChecks(value);
  const valid = Object.values(checks).every(Boolean);
  return {
    valid,
    message: valid ? '' : PASSWORD_POLICY_MESSAGE,
    checks,
  };
}

export function getPasswordStrength(password = '') {
  const checks = getPasswordChecks(password);
  const score = Object.values(checks).filter(Boolean).length;
  if (!password) return { label: '', width: '0%', color: 'bg-gray-200', score: 0 };
  if (score <= 2) return { label: 'Weak', width: '33%', color: 'bg-red-400', score };
  if (score <= 4) return { label: 'Medium', width: '66%', color: 'bg-yellow-400', score };
  return { label: 'Strong password', width: '100%', color: 'bg-success', score };
}
