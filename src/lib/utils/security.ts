/**
 * Security & sanitization utilities shared across UI exports and future server routes.
 */

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Escapes a single CSV cell per RFC 4180 and neutralizes CSV/Excel formula
 * injection by prefixing values starting with =, +, -, @, tab, or CR with "'".
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = String(value ?? "");
  const safe = FORMULA_PREFIX_RE.test(raw) ? `'${raw}` : raw;
  if (
    safe !== raw ||
    safe.includes(",") ||
    safe.includes('"') ||
    safe.includes("\n") ||
    safe.includes("\r")
  ) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Sanitizes user-supplied plain text by stripping ASCII control characters
 * and trimming leading/trailing whitespace.
 */
export function sanitizePlainText(input: string | null | undefined): string {
  if (!input) return "";
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
}
