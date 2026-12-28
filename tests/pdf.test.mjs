import { test } from "node:test";
import assert from "node:assert/strict";
import { extract } from "../lib/pdf.ts";
test("extract a searchable one-page CV", async () => {
  const fixture = Buffer.from(
    "%PDF-1.4\n1 0 obj\n<</Type/Catalog/Pages 2 0 R>>\nendobj\n2 0 obj\n<</Type/Pages/Kids[3 0 R]/Count 1>>\nendobj\n3 0 obj\n<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Resources<</Font<</F1 4 0 R>>>>/Contents 5 0 R>>\nendobj\n4 0 obj\n<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>\nendobj\n5 0 obj\n<</Length 90>>\nstream\nBT /F1 12 Tf 30 710 Td (Built Python and SQL reports using Excel for a retail team.) Tj ET\nendstream\nendobj\nxref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000054 00000 n \n0000000105 00000 n \n0000000217 00000 n \n0000000280 00000 n \ntrailer\n<</Size 6/Root 1 0 R>>\nstartxref\n418\n%%EOF\n",
    "ascii",
  );
  assert.match(await extract(fixture), /Python and SQL reports/);
});
test("reject invalid file signatures", async () => {
  await assert.rejects(extract(Buffer.from("plain text")));
});
