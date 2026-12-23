import { describe, expect, it } from "vitest";
import { describeDay, describeTime } from "./gameWords";

// No "Z": these are times on the device's own clock.
describe("describeDay and describeTime", () => {
  const now = new Date("2026-12-22T00:30:00");

  it("uses words for the last two days", () => {
    expect(describeDay("2026-12-22T00:10:00", now)).toBe("today");
    expect(describeDay("2026-12-21T23:50:00", now)).toBe("yesterday");
    expect(describeDay("2026-12-20T23:50:00", now)).toBe("20 Dec");
    expect(describeDay("2025-09-02T12:00:00", now)).toBe("2 Sep 2025");
  });

  it("writes the time in twelve hours", () => {
    expect(describeTime("2026-12-22T00:05:00")).toBe("12:05 am");
    expect(describeTime("2026-12-22T21:39:00")).toBe("9:39 pm");
  });
});
