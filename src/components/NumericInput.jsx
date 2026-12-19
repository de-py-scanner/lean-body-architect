import { useState } from 'react';
import { fmtDe } from '../utils/formatters';

const formatForDisplay = (val) => {
  if (val === null || val === undefined || val === '') return '';
  return String(val).replace('.', ',');
};

/**
 * Locale-friendly numeric input:
 * - Never snaps to 0 while clearing (fixes "085" bug)
 * - Accepts both German comma (,) and dot (.) as decimal separator
 * - Allows temporarily typing outside [min, max] with subtle red border + inline hint
 * - Clamps clearly on blur with fallback handling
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
  id,
  ariaLabel,
}) => {
  const [draftText, setDraftText] = useState('');
  const [focused, setFocused] = useState(false);

  const displayedText = focused ? draftText : formatForDisplay(value);

  const getRangeError = (text) => {
    if (!focused) return '';
    const trimmed = String(text ?? '').trim();
    if (trimmed === '' || trimmed === '-' || trimmed === ',' || trimmed === '.') return '';
    const parsed = Number(trimmed.replace(',', '.'));
    if (Number.isNaN(parsed)) return '';
    if (max !== null && parsed > max) return `Max. ${fmtDe(max)}`;
    if (min !== null && parsed < min) return `Min. ${fmtDe(min)}`;
    return '';
  };

  const rangeError = getRangeError(draftText);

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
      if (min !== null && parsed < min) return;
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

  const inputClassName = rangeError
    ? `${className} !border-red-500 ring-1 ring-red-500 focus:outline-none focus:ring-red-500`
    : className;

  const isFullWidth = /\bw-full\b/.test(className);

  return (
    <span className={isFullWidth ? 'flex flex-col w-full' : 'inline-flex flex-col'}>
      <input
        id={id}
        type="text"
        inputMode={allowDecimal ? 'decimal' : 'numeric'}
        value={displayedText}
        placeholder={placeholder}
        required={required}
        aria-label={ariaLabel}
        aria-invalid={Boolean(rangeError)}
        title={rangeError || undefined}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onChange={handleChange}
        className={inputClassName}
      />
      {rangeError && (
        <span
          role="alert"
          className="text-[11px] font-medium text-red-600 dark:text-red-400 mt-0.5 leading-tight"
        >
          {rangeError} (wird beim Verlassen angepasst)
        </span>
      )}
    </span>
  );
};

export default NumericInput;
