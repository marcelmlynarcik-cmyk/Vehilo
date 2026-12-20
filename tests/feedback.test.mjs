import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import sharp from "sharp";
import { isCategory, isStatus, maxUpload } from "../src/lib/feedback.ts";

const hook = registerHooks({
  resolve(name, context, next) {
    if (name === "./feedback") return { shortCircuit: true, url: new URL("../src/lib/feedback.ts", import.meta.url).href };
    return next(name, context);
  },
});
const { feedbackImage } = await import("../src/lib/feedback-image.ts");
hook.deregister();

test("feedback accepts only known categories and states", () => {
  for (const bad of [null, "", "constructor", "__proto__", "other"]) {
    assert.equal(isCategory(bad), false);
    assert.equal(isStatus(bad), false);
  }
  assert.ok(isCategory("comment") && isCategory("bug") && isCategory("idea"));
  assert.ok(isStatus("new") && isStatus("open") && isStatus("resolved"));
});

test("private preview bounds dimensions, removes metadata and verifies the actual format", async () => {
  const png = await sharp({ create: { width: 2200, height: 900, channels: 3, background: "red" } })
    .withMetadata().png().toBuffer();
  const file = (bytes, type = "image/png") => new File([bytes], "photo.png", { type });
  const image = await feedbackImage(file(png));
  const result = await sharp(Buffer.from(image, "base64")).metadata();
  assert.equal(result.format, "webp");
  assert.equal(result.width, 1800);
  assert.equal(result.exif, undefined);
  assert.equal(await feedbackImage(file(png, "image/jpeg")), null);
  assert.equal(await feedbackImage(file("invalid")), null);
  assert.equal(await feedbackImage(file(Buffer.alloc(maxUpload + 1))), null);
  assert.equal(await feedbackImage(file("<svg/>", "image/svg+xml")), null);
});
