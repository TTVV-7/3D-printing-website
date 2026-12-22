import test from "node:test";
import assert from "node:assert/strict";
import { INTERAC_FROM, readDeposit } from "./interac.js";

const subject = "Interac e-Transfer: You've received $1,020.50 from PAT O'SAMPLE and it has been automatically deposited.";
const text = `Hi Shop,

Funds Deposited!
$1,020.50

Transfer Details

Message:
3D print, thanks
see you soon

Date: Dec 6, 2026
Reference Number: C1AbCdEfGh12
Sent From: PAT O'SAMPLE
Amount: $1,020.50 (CAD)`;
const want = { name: "PAT O'SAMPLE", cents: 102050, reference: "C1AbCdEfGh12", message: "3D print, thanks see you soon" };

test("reads an auto-deposit email", () => {
  assert.deepEqual(readDeposit({ from: INTERAC_FROM, subject, text }), want);
});

test("no message", () => {
  assert.equal(readDeposit({ from: INTERAC_FROM, subject, text: text.replace(/Message:[\s\S]*?\n\n/, "") }).message, null);
});

test("falls back to the HTML part", () => {
  const html = `<html><head><title>x</title></head><body><p>Message:</p><td>3D print, thanks<br>see you soon</td><div><b>Date:</b> Dec 6, 2026</div><div><b>Reference&nbsp;Number:</b> <span>C1AbCdEfGh12</span></div></body></html>`;
  assert.deepEqual(readDeposit({ from: INTERAC_FROM, subject, html }), want);
});

test("ignores money going out, unclaimed transfers and other senders", () => {
  const other = [
    "Interac e-Transfer: Your $39.28 transfer to PAT SAMPLE has been successfully deposited.",
    "Interac e-Transfer: Pat has accepted your transfer of $100.00",
    "Interac e-Transfer: PAT SAMPLE sent you $50.00. Claim your deposit!",
  ];
  for (const s of other) assert.equal(readDeposit({ from: INTERAC_FROM, subject: s, text }), null);
  assert.equal(readDeposit({ from: "someone@example.com", subject, text }), null);
});
