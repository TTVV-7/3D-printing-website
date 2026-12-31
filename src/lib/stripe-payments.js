// Turns Stripe charges into the payments shown on the admin Stats tab:
// before fees, less anything refunded. `account` is a piece of the account id
// that Stripe also puts in its charge ids, so another business's payments
// can't be counted by mistake if the wrong key is ever set.
export function readCharges(charges, account) {
  const payments = [];
  for (const c of charges) {
    if (c.status !== "succeeded" || !c.livemode || !c.id.includes(account)) continue;
    const captured = c.amount_captured ?? c.amount;
    const kept = captured - (c.amount_refunded || 0);
    if (kept <= 0) continue;
    // Paid in another currency: what it came to in Canadian dollars.
    const settled = c.balance_transaction;
    const cents = c.currency === "cad" ? kept : settled?.currency === "cad" ? Math.round((settled.amount * kept) / captured) : null;
    if (cents == null) continue;
    payments.push({
      id: c.id,
      at: new Date(c.created * 1000).toISOString().slice(0, 19).replace("T", " "),
      name: c.billing_details?.name || c.billing_details?.email || "Card payment",
      cents,
    });
  }
  return payments;
}
