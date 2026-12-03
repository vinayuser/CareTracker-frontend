import { useEffect, useMemo, useRef } from 'react';

const LENGTH = 6;

/**
 * Six separate digit boxes for authenticator / OTP codes.
 * Supports paste, backspace, and arrow-key navigation.
 */
export default function OtpCodeInput({
  value = '',
  onChange,
  disabled = false,
  autoFocus = false,
  id = 'otp',
  'aria-label': ariaLabel = 'Authenticator code',
}) {
  const digits = useMemo(() => {
    const cleaned = String(value || '').replace(/\D/g, '').slice(0, LENGTH);
    return Array.from({ length: LENGTH }, (_, i) => cleaned[i] || '');
  }, [value]);

  const refs = useRef([]);

  useEffect(() => {
    if (!autoFocus) return;
    const firstEmpty = digits.findIndex((d) => !d);
    const index = firstEmpty === -1 ? LENGTH - 1 : firstEmpty;
    refs.current[index]?.focus();
  }, [autoFocus]); // eslint-disable-line react-hooks/exhaustive-deps -- only on mount/autofocus

  const emit = (nextDigits) => {
    onChange?.(nextDigits.join(''));
  };

  const focusAt = (index) => {
    const clamped = Math.max(0, Math.min(LENGTH - 1, index));
    refs.current[clamped]?.focus();
    refs.current[clamped]?.select?.();
  };

  const handleChange = (index, raw) => {
    const nextChar = String(raw || '').replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[index] = nextChar;
    emit(next);
    if (nextChar && index < LENGTH - 1) focusAt(index + 1);
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      const next = [...digits];
      if (next[index]) {
        next[index] = '';
        emit(next);
      } else if (index > 0) {
        next[index - 1] = '';
        emit(next);
        focusAt(index - 1);
      }
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      focusAt(index - 1);
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      focusAt(index + 1);
      return;
    }
    if (e.key === 'Delete') {
      e.preventDefault();
      const next = [...digits];
      next[index] = '';
      emit(next);
    }
  };

  const handlePaste = (index, e) => {
    e.preventDefault();
    const pasted = String(e.clipboardData?.getData('text') || '').replace(/\D/g, '');
    if (!pasted) return;
    const next = [...digits];
    for (let i = 0; i < pasted.length && index + i < LENGTH; i += 1) {
      next[index + i] = pasted[i];
    }
    emit(next);
    focusAt(Math.min(LENGTH - 1, index + pasted.length));
  };

  return (
    <div className="flex items-center justify-between gap-2 sm:gap-2.5" role="group" aria-label={ariaLabel}>
      {digits.map((digit, index) => (
        <input
          key={`${id}-${index}`}
          ref={(el) => { refs.current[index] = el; }}
          id={index === 0 ? id : `${id}-${index}`}
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          disabled={disabled}
          value={digit}
          onChange={(e) => handleChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={(e) => handlePaste(index, e)}
          onFocus={(e) => e.target.select()}
          aria-label={`Digit ${index + 1} of ${LENGTH}`}
          className="h-12 w-10 rounded-lg border border-gray-200 bg-white text-center text-lg font-semibold text-gray-900 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:bg-gray-50 sm:h-12 sm:w-11"
        />
      ))}
    </div>
  );
}
