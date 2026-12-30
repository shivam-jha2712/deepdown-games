import assert from "node:assert/strict";
import { DEEP_CUT_INDIA } from "../src/data/deep-cut-india.ts";
import { DEEP_CUT_INTL } from "../src/data/deep-cut-intl.ts";
import { SIZE_INDIA } from "../src/data/size-india.ts";
import { SIZE_INTL } from "../src/data/size-intl.ts";

// Helper matching engine logic (standalone for direct Node strip-types execution)
function normalizeText(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\b(the|a|an)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// 1. Validate Deep Cut counts & uniqueness
const allDc = [...DEEP_CUT_INDIA, ...DEEP_CUT_INTL];
const dcIds = new Set<string>();
console.log(`Deep Cut India prompts: ${DEEP_CUT_INDIA.length}`);
console.log(`Deep Cut Intl prompts:  ${DEEP_CUT_INTL.length}`);

assert.equal(DEEP_CUT_INDIA.length >= 20, true, "Need >=20 India prompts");
assert.equal(DEEP_CUT_INTL.length >= 20, true, "Need >=20 Intl prompts");

for (const p of allDc) {
  assert.equal(dcIds.has(p.id), false, `Duplicate prompt id: ${p.id}`);
  dcIds.add(p.id);
  assert.equal(p.answers.length >= 18, true, `${p.id} has too few answers: ${p.answers.length}`);
  const seenCanon = new Set<string>();
  for (const ans of p.answers) {
    assert.ok(ans.canonical.trim().length > 0, `${p.id} has empty canonical`);
    assert.ok(ans.baseWeight > 0, `${p.id}/${ans.canonical} has invalid weight`);
    const key = ans.canonical.toLowerCase();
    assert.equal(seenCanon.has(key), false, `${p.id} duplicate canonical: ${ans.canonical}`);
    seenCanon.add(key);
  }
}

// Ensure Maple was removed from intl-national-animals
const natAnimals = DEEP_CUT_INTL.find((p) => p.id === "intl-national-animals");
assert.ok(natAnimals);
assert.equal(
  natAnimals.answers.some((a) => a.canonical.toLowerCase() === "maple"),
  false,
  "Maple should be removed from intl-national-animals",
);

// Verify normalization cases
assert.equal(normalizeText("The Taj Mahal!"), "taj mahal");
assert.equal(normalizeText("Brasília"), "brasilia");
assert.equal(normalizeText("Dali"), normalizeText("Dalí"));

// 2. Validate True Scale prompts
const allSz = [...SIZE_INDIA, ...SIZE_INTL];
const szIds = new Set<string>();
console.log(`True Scale India prompts: ${SIZE_INDIA.length}`);
console.log(`True Scale Intl prompts:  ${SIZE_INTL.length}`);

assert.equal(SIZE_INDIA.length >= 14, true);
assert.equal(SIZE_INTL.length >= 14, true);

for (const p of allSz) {
  assert.equal(szIds.has(p.id), false, `Duplicate size prompt id: ${p.id}`);
  szIds.add(p.id);
  assert.ok(p.minScale > 0, `${p.id} minScale must be > 0`);
  assert.ok(p.minScale < p.actualValue && p.actualValue < p.maxScale, `${p.id} actual out of range`);
  assert.ok(p.referenceValue > 0, `${p.id} referenceValue must be > 0`);
  assert.ok(p.step > 0, `${p.id} step must be > 0`);
}

// Check scoring math
const ratioErr = Math.abs(Math.log(182 / 182));
assert.equal(Math.round(1000 * Math.exp(-2.6 * ratioErr)), 1000);
const err10 = Math.round(1000 * Math.exp(-2.6 * Math.abs(Math.log(1.1))));
assert.ok(err10 >= 770 && err10 <= 790, `Expected ~780 for 10% off, got ${err10}`);

console.log("ALL DATA & SCORING VERIFICATIONS PASSED.");
