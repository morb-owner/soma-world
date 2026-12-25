import test from "node:test";
import assert from "node:assert/strict";
import { getBirthdaySnapshot } from "../lib/birthday";

test("computes age and countdown using Cairo local date", () => {
  const before = getBirthdaySnapshot(new Date("2026-01-09T21:59:59.000Z"));
  assert.equal(before.years, 11);
  assert.equal(before.birthdayMode, false);
  assert.equal(before.countdown.seconds, 1);
  const birthday = getBirthdaySnapshot(new Date("2026-01-09T22:00:00.000Z"));
  assert.equal(birthday.years, 12);
  assert.equal(birthday.birthdayMode, true);
  assert.deepEqual(birthday.countdown, { days: 0, hours: 0, minutes: 0, seconds: 0 });
});

test("moves next birthday to the following year while birthday mode remains active", () => {
  const later = getBirthdaySnapshot(new Date("2026-01-10T12:00:00.000Z"));
  assert.equal(later.nextBirthday.toISOString(), "2027-01-09T22:00:00.000Z");
  assert.equal(later.birthdayMode, true);
  assert.deepEqual(later.countdown, { days: 0, hours: 0, minutes: 0, seconds: 0 });
});
