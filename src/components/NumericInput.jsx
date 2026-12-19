import { useState } from 'react';

const formatForDisplay = (val) => {
  if (val === null || val === undefined || val === '') return '';
  return String(val).replace('.', ',');
};

/**
 * Locale-friendly numeric input:
 * - Never snaps to 0 while clearing (fixes "085" bug)
 * - Accepts both German comma (,) and dot (.) as decimal separator
 * - Displays consistent German decimal comma when blurred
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
  const [draftText, setDraftText] = useState('');
  const [focused, setFocused] = useState(false);

  const displayedText = focused ? draftText : formatForDisplay(value);

  const handleFocus = () => {
    setDraftText(formatForDisplay(value));
    setFocused(true);
  };

  const handleChange = (e) => {
    const raw = e.target.value;
    const pattern = allowDecimal
      ? min !== null && min < 0
        ? /^-?\d*[.,]?\d*$/
        : /^\d*[.,]?\d*$/
      : min !== null && min < 0
      ? /^-?\d*$/
      : /^\d*$/;

    if (!pattern.test(raw)) return;
    setDraftText(raw);

    if (raw === '' || raw === '-' || raw === ',' || raw === '.') return;

    const normalized = raw.replace(',', '.');
    const parsed = Number(normalized);
    if (!Number.isNaN(parsed)) {
      if (max !== null && parsed > max) return;
      onChange(parsed);
    }
  };

  const handleBlur = () => {
    const normalized = draftText.replace(',', '.').trim();
    const parsed = Number(normalized);
    setFocused(false);

    if (normalized === '' || Number.isNaN(parsed)) {
      if (fallbackValue !== null) onChange(fallbackValue);
      return;
    }

    let clamped = parsed;
    if (min !== null && clamped < min) clamped = min;
    if (max !== null && clamped > max) clamped = max;
    onChange(clamped);
  };

  return (
    <input
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      value={displayedText}
      placeholder={placeholder}
      required={required}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onChange={handleChange}
      className={className}
    />
  );
};

export default NumericInput;
