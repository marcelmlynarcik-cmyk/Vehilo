import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";

const hooks = registerHooks({
  resolve(name, context, next) {
    if (name.startsWith("@/lib/") || name === "./feature-pages") {
      const file = name.split("/").at(-1);
      return { shortCircuit: true, url: new URL("../src/lib/" + file + ".ts", import.meta.url).href };
    }
    return next(name, context);
  },
});
const { supportEmail, supportMailto } = await import("../src/lib/contact.ts");
const { legalMailto, legalOperator } = await import("../src/lib/legal.ts");
const { featurePages } = await import("../src/lib/feature-pages.ts");
const { default: sitemap } = await import("../src/app/sitemap.ts");
hooks.deregister();

test("public and legal contact links use the Vehilo mailbox", () => {
  assert.equal(supportEmail, "info@vehilo.eu");
  assert.equal(legalOperator.email, supportEmail);
  assert.equal(supportMailto, "mailto:info@vehilo.eu");
  assert.equal(legalMailto("A & B"), supportMailto + "?subject=A%20%26%20B");
});

test("each feature has a public URL, preview and practical content", () => {
  const paths = sitemap().map(item => new URL(item.url).pathname);
  assert.equal(new Set(paths).size, paths.length);
  assert.ok(paths.includes("/rodinna-garaz"));
  assert.ok(!paths.includes("/family"));
  for (const page of featurePages) {
    assert.ok(paths.includes("/" + page.slug));
    assert.ok(existsSync(new URL("../public/ukazky/" + page.preview + ".webp", import.meta.url)));
    assert.ok(page.questions.length >= 2 && page.example && page.sections.length === 3);
  }
});
