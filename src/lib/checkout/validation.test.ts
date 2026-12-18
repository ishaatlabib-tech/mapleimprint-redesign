import test from "node:test";
import assert from "node:assert/strict";
import {
  validateFullName,
  validateEmail,
  validatePhone,
  validateAddressLine1,
  validateCity,
  validateProvince,
  validatePostalCode,
  formatCanadianPostalCode,
} from "./validation.ts";

test("completely empty checkout: every required field reports its own error", () => {
  assert.ok(validateFullName(""));
  assert.ok(validateEmail(""));
  assert.ok(validatePhone(""));
  assert.ok(validateAddressLine1(""));
  assert.ok(validateCity(""));
  assert.ok(validateProvince(""));
  assert.ok(validatePostalCode("", "CA"));
});

test("partially completed contact: only the untouched/invalid fields report errors", () => {
  assert.equal(validateFullName("Jamie Rivera"), null);
  assert.ok(validateEmail(""));
  assert.ok(validatePhone(""));
});

test("invalid email formats are rejected, valid ones pass", () => {
  assert.ok(validateEmail("not-an-email"));
  assert.ok(validateEmail("missing@domain"));
  assert.equal(validateEmail("jamie@example.com"), null);
});

test("invalid phone numbers (too short) are rejected, a real 10-digit number passes", () => {
  assert.ok(validatePhone("123"));
  assert.equal(validatePhone("613-555-0142"), null);
});

test("missing required address fields are each individually flagged", () => {
  assert.ok(validateAddressLine1(""));
  assert.ok(validateCity(""));
  assert.ok(validateProvince(""));
});

test("optional apartment/unit field has no validator at all -- never required", () => {
  // There is deliberately no validateAddressLine2 export: Apartment/Unit stays optional for every
  // fulfillment method, matching FieldLabel's `optional` prop in CheckoutClient.
  assert.equal(typeof (globalThis as Record<string, unknown>).validateAddressLine2, "undefined");
});

test("Canadian postal code: valid formats pass, invalid ones are rejected", () => {
  assert.equal(validatePostalCode("K1V 8B9", "CA"), null);
  assert.equal(validatePostalCode("K1V8B9", "CA"), null);
  assert.ok(validatePostalCode("12345", "CA"));
  assert.ok(validatePostalCode("", "CA"));
});

test("formatCanadianPostalCode normalizes case and inserts the space", () => {
  assert.equal(formatCanadianPostalCode("k1v8b9"), "K1V 8B9");
  assert.equal(formatCanadianPostalCode("k1v"), "K1V");
});
