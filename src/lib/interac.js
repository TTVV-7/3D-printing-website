// Reads the "You've received $20.00 from ..." email Interac sends when an
// e-transfer is auto-deposited (used by cloudflare/etransfers.js).

export const INTERAC_FROM = "notify@payments.interac.ca";

const SUBJECT = /You've received \$([\d,]+\.\d{2}) from (.+?) and it has been automatically deposited/i;

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
export const plain = (html) =>
  html
    .replace(/<(style|script|head)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<br\b[^>]*>|<\/(p|div|td|tr|h\d|li|table)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&(\w+);/g, (all, n) => ENTITIES[n.toLowerCase()] ?? all);

// {name, cents, reference, message}, or null for any other email: money going
// out, reminders, a transfer that still has to be accepted.
export function readDeposit({ from, subject, text, html }) {
  if (String(from || "").toLowerCase() !== INTERAC_FROM) return null;
  const m = SUBJECT.exec(String(subject || "").replace(/\s+/g, " ").replace(/’/g, "'"));
  if (!m) return null;
  const lines = (text?.trim() ? text : plain(html || ""))
    .split("\n")
    .map((l) => l.replace(/[\s\u200b-\u200d\ufeff]+/g, " ").trim())
    .filter(Boolean);
  const body = lines.join("\n");
  const message = /(?:^|\n)Message:\s*([\s\S]*?)\nDate:/i.exec(body)?.[1].replace(/\s+/g, " ").trim();
  return {
    name: m[2].trim().slice(0, 120),
    cents: Math.round(Number(m[1].replace(/,/g, "")) * 100),
    reference: /Reference Number:\s*([A-Za-z0-9]{6,40})/i.exec(body)?.[1] || null,
    message: message ? message.slice(0, 400) : null,
  };
}
