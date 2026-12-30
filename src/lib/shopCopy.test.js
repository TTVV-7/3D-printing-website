import test from "node:test";
import assert from "node:assert/strict";
import { shopCopy } from "../../cloudflare/shop-copy.js";

const entry = {
  id: "1-a",
  name: "Sam <b>Lee</b>",
  email: "sam@example.com",
  quantity: 2,
  title: "Bracket",
  details: "Line one\n<script>x</script>",
  files: [{ name: "a.stl", url: "/api/sticker-file?p=a" }, { name: "bad", url: "javascript:alert(1)" }],
};

test("goes to the shop, replies go to the customer", () => {
  const m = shopCopy(entry);
  assert.equal(m.to, "inquiries@printyours.ca");
  assert.equal(m.replyTo, "sam@example.com");
  assert.match(m.subject, /^New request from .*\(x2\): Bracket$/);
});

test("escapes what the customer typed and only links to https", () => {
  const { html } = shopCopy(entry);
  assert.ok(!html.includes("<script>") && !html.includes("<b>Lee"));
  assert.ok(!html.includes("javascript:"));
  assert.match(html, /href="https:\/\/printyours\.ca\/api\/sticker-file\?p=a"/);
});

test("copes with a nearly empty request and a bad address", () => {
  const m = shopCopy({ email: "nope", files: "x" });
  assert.equal(m.replyTo, undefined);
  assert.match(m.subject, /a customer \(x1\)/);
});
