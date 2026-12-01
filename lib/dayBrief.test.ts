import { describe, expect, it } from "vitest";
import { autoBriefDue } from "./dayBrief";

describe("autoBriefDue", () => {
  const base = { enabled: true, disclosed: true, lastAttempt: null, date: "2026-12-01" };

  it("writes once the switch is on and the disclosure accepted", () => {
    expect(autoBriefDue(base)).toBe(true);
  });

  it("never writes unasked while the switch is off or the disclosure unseen", () => {
    expect(autoBriefDue({ ...base, enabled: false })).toBe(false);
    expect(autoBriefDue({ ...base, disclosed: false })).toBe(false);
  });

  it("tries once per day, even after a failed attempt", () => {
    expect(autoBriefDue({ ...base, lastAttempt: "2026-12-01" })).toBe(false);
    expect(autoBriefDue({ ...base, lastAttempt: "2026-11-30" })).toBe(true);
  });
});
