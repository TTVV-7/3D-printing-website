// A full copy of each new request to the shop's shared inbox. The store
// backend's own notification only goes to its owner, so this is a second
// email with the same details. Replying to it writes to the customer.
import { esc, sendMail, EMAIL } from "../api/_mail.js";
import { site } from "../site.config.js";

// Email Routing on printyours.ca decides which inbox this lands in.
const SHOP = "inquiries@printyours.ca";

const oneLine = (s, max) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

// The entry is whatever was posted, so only web links are turned into links.
const link = (href) => {
  try {
    const url = new URL(href, site.url);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
};

export function shopCopy(entry) {
  const name = oneLine(entry.name, 80) || "a customer";
  const email = oneLine(entry.email, 200);
  const qty = Number(entry.quantity) || 1;
  const rows = [
    ["Name", name],
    ["Email", email],
    ["Quantity", qty],
    ["Material", oneLine(entry.material, 80)],
    ["Needed by", oneLine(entry.deadline, 80)],
    ["Budget", oneLine(entry.budget, 80)],
  ].filter(([, value]) => value);
  const files = (Array.isArray(entry.files) ? entry.files : [])
    .slice(0, 40)
    .map((f) => ({ name: oneLine(f?.name, 120) || "File", url: f?.url ? link(f.url) : null }));
  const model = entry.url ? link(entry.url) : null;
  const list = [...files, ...(model ? [{ name: model, url: model }] : [])];
  const h = (text) => `<p style="margin:18px 0 6px;font-weight:700">${text}</p>`;
  return {
    to: SHOP,
    replyTo: EMAIL.test(email) ? email : undefined,
    subject: `New request from ${name} (x${qty}): ${oneLine(entry.title, 80) || "print request"}`,
    html: `<div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#0c1a2e">
<h1 style="margin:0 0 12px;font-size:20px">${esc(oneLine(entry.title, 160) || "New request")}</h1>
${rows.map(([k, v]) => `<div><strong>${k}:</strong> ${esc(v)}</div>`).join("\n")}
${list.length ? h("Files") + list.map((f) => `<div>${f.url ? `<a href="${esc(f.url)}">${esc(f.name)}</a>` : esc(f.name)}</div>`).join("\n") : ""}
${entry.details ? h("Details") + `<div style="white-space:pre-wrap">${esc(String(entry.details).slice(0, 20000))}</div>` : ""}
<p style="margin:20px 0 0;font-size:12px;color:#7a8494">Reply to this email to write to the customer.${entry.id ? ` Request ${esc(oneLine(entry.id, 80))}` : ""}</p>
</div>`,
  };
}

export const sendShopCopy = (entry) => sendMail(shopCopy(entry));
