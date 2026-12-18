import { useState, useEffect } from 'react';

const formatForDisplay = (val) => {
  if (val === null || val === undefined || val === '') return '';
  return String(val).replace('.', ',');
};

/**
 * Locale-friendly numeric input:
 * - Never snaps to 0 while clearing (fixes "085" bug)
 * - Accepts both German comma (,) and dot (.) as decimal separator
 * - Displays consistent German decimal comma on blur
 */
const NumericInput = ({
  value,
  onChange,
  allowDecimal = true,
  min = 0,
  max = null,
  fallbackValue = null,
  className = '',
  placeholder = '',
  required = false,
}) => {
  const [text, setText] = useState(() => formatForDisplay(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setText(formatForDisplay(value));
    }
  }, [value, focused]);

  const handleChange = (e) => {
    const raw = e.target.value;
    // Allow digits, optional single comma or dot (if decimals enabled), and optional leading minus if min < 0
    const pattern = allowDecimal
      ? min !== null && min < 0
        ? /^-?\d*[.,]?\d*$/
        : /^\d*[.,]?\d*$/
      : min !== null && min < 0
      ? /^-?\d*$/
      : /^\d*$/;

    if (!pattern.test(raw)) return;
    setText(raw);

    if (raw === '' || raw === '-' || raw === ',' || raw === '.') return;

    const normalized = raw.replace(',', '.');
    const parsed = Number(normalized);
    if (!Number.isNaN(parsed)) {
      if (max !== null && parsed > max) return;
      onChange(parsed);
    }
  };

  const handleBlur = () => {
    setFocused(false);
    const normalized = text.replace(',', '.').trim();
    const parsed = Number(normalized);

    if (normalized === '' || Number.isNaN(parsed)) {
      const next = fallbackValue !== null ? fallbackValue : value;
      setText(formatForDisplay(next));
      if (fallbackValue !== null) onChange(fallbackValue);
      return;
    }

    let clamped = parsed;
    if (min !== null && clamped < min) clamped = min;
    if (max !== null && clamped > max) clamped = max;
    onChange(clamped);
    setText(formatForDisplay(clamped));
  };

  return (
    <input
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      value={text}
      placeholder={placeholder}
      required={required}
      onFocus={() => setFocused(true)}
      onBlur={handleBlur}
      onChange={handleChange}
      className={className}
    />
  );
};

export default NumericInput;
