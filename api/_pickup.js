// Who hands over pickups at each spot, from the secret PICKUP_NOTIFY_<KEY>
// (PICKUP_NOTIFY_SOUTH_SURREY for "south-surrey"): one or more email
// addresses, comma-separated. A secret, never site.config.js: that file ships
// to every visitor's browser, and this repo is public.
import { EMAIL } from "./_mail.js";

export const pickupContacts = (spot) =>
  spot
    ? String(process.env[`PICKUP_NOTIFY_${spot.key.toUpperCase().replace(/-/g, "_")}`] || "")
        .split(",")
        .map((e) => e.trim())
        .filter((e) => EMAIL.test(e))
    : [];
