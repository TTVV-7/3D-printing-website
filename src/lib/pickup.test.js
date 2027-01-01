import test from "node:test";
import assert from "node:assert/strict";
import { deliveryOf } from "../../cloudflare/accounts.js";
import { SPOTS, contactNoted, pickupBanner, spotGone, withoutBanner } from "./pickup.js";

const burnaby = SPOTS.find((s) => s.key === "burnaby");

test("the pickup reminders come off the customer's copy, with or without a contact", () => {
  const details = [...pickupBanner(burnaby), "A stove knob"].join("\n");
  assert.notEqual(details, "A stove knob");
  assert.equal(withoutBanner(details), "A stove knob");
  assert.equal(withoutBanner(contactNoted(details, burnaby)), "A stove knob");
});

test("a spot that's no longer offered isn't taken for the default one", () => {
  const details = ">>> OLD TOWN PICKUP: Old Town <<<\nCheck this order can go there before you quote it.\n\nA knob\n\nDelivery: Pickup in Old Town";
  assert.equal(spotGone("old-town"), true);
  assert.equal(spotGone("burnaby"), false);
  assert.equal(spotGone(undefined), false);
  assert.equal(deliveryOf({ shipping: { method: "pickup", at: "old-town" }, details }), "Pickup in Old Town");
  assert.equal(deliveryOf({ shipping: { method: "pickup", at: "burnaby" }, details }), "Pickup in Burnaby");
  assert.equal(withoutBanner(details), "A knob\n\nDelivery: Pickup in Old Town");
});
