/**
 * German locale display formatters.
 * Ensures consistent decimal commas (e.g. 10.8 -> "10,8") across UI views.
 */
export const fmtDe = (val, decimals = null) => {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return '—';
    return decimals !== null ? val.toFixed(decimals).replace('.', ',') : String(val).replace('.', ',');
  }
  const str = String(val);
  if (decimals !== null) {
    const parsed = Number(str.replace(',', '.'));
    if (Number.isFinite(parsed)) {
      return parsed.toFixed(decimals).replace('.', ',');
    }
  }
  return str.replace('.', ',');
};
