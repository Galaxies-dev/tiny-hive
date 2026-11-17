const SHORT_SUFFIXES = ['', 'K', 'M', 'B'];

/** Floors to one decimal, tolerant of float noise like 2.9999999999. */
function floor1(x: number): number {
  return Math.floor(x * 10 + 1e-9) / 10;
}

function trim(s: string): string {
  return s.endsWith('.0') ? s.slice(0, -2) : s;
}

function suffixFor(tier: number): string {
  if (tier < SHORT_SUFFIXES.length) return SHORT_SUFFIXES[tier]!;
  const i = tier - SHORT_SUFFIXES.length; // 1e12 -> 0 -> "aa"
  return String.fromCharCode(97 + Math.floor(i / 26)) + String.fromCharCode(97 + (i % 26));
}

/**
 * Honey display. Below 1000: integer (floored). Above: one decimal, floored, ".0" trimmed,
 * with K, M, B, then aa, ab, ... az, ba, ... Never shows more than you have.
 */
export function formatHoney(n: number): string {
  if (Number.isNaN(n) || n <= 0) return '0';
  if (n === Infinity) return '∞';
  if (n < 1000) return String(Math.floor(n));
  let tier = Math.floor(Math.log10(n) / 3);
  let scaled = n / Math.pow(10, tier * 3);
  if (scaled < 1) {
    tier -= 1;
    scaled = n / Math.pow(10, tier * 3);
  } else if (scaled >= 1000) {
    tier += 1;
    scaled = n / Math.pow(10, tier * 3);
  }
  let shown = floor1(scaled);
  if (shown >= 1000) shown = 999.9;
  return trim(shown.toFixed(1)) + suffixFor(tier);
}

/** Per-second display: one decimal (floored, ".0" trimmed) below 10, otherwise formatHoney. */
export function formatRate(n: number): string {
  if (Number.isNaN(n) || n <= 0) return '0';
  if (n < 10) {
    const shown = Math.min(floor1(n), 9.9);
    return trim(shown.toFixed(1));
  }
  return formatHoney(n);
}

/** Time away, for the "While you were away" screen: "45 s", "12 min", "1 h", "1 h 5 min", "12 h". */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0 s';
  const s = Math.floor(seconds);
  if (s < 60) return `${s} s`;
  const totalMin = Math.floor(s / 60);
  if (totalMin < 60) return `${totalMin} min`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}
