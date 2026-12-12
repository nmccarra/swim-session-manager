import { describe, expect, it } from "vitest";
import { formatClock, formatSeconds, parseInterval } from "./time";

describe("parseInterval", () => {
  it.each([
    ["1:10", 70],
    ["0:45", 45],
    ["0:00", 0],
    ["01:10", 70],
    ["00:45", 45],
    ["10:00", 600],
    ["59:59", 3599],
    [" 1:10 ", 70],
  ])("parses %s as %i seconds", (text, seconds) => {
    expect(parseInterval(text)).toBe(seconds);
  });

  it.each([
    "1:7",
    "1:60",
    "60:00",
    "100:00",
    "1:00:00",
    "abc",
    "",
    "-1:00",
    "1:10.5",
    ":30",
    "1:",
  ])("rejects %j", (text) => {
    expect(() => parseInterval(text)).toThrow(`'${text}' is not mm:ss`);
  });
});

describe("formatSeconds", () => {
  it.each([
    [70, "1:10"],
    [45, "0:45"],
    [0, "0:00"],
    [600, "10:00"],
    [3599, "59:59"],
    [3600, "60:00"],
    [5400, "90:00"],
    [70.9, "1:10"],
  ])("formats %d as %s", (seconds, text) => {
    expect(formatSeconds(seconds)).toBe(text);
  });

  it.each([-1, -0.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects %d",
    (seconds) => {
      expect(() => formatSeconds(seconds)).toThrow("cannot format");
    },
  );

  it("round-trips with parseInterval", () => {
    for (const text of ["0:00", "0:45", "1:10", "59:59"]) {
      expect(formatSeconds(parseInterval(text))).toBe(text);
    }
  });
});

describe("formatClock", () => {
  it.each([
    ["19:30", 0, "19:30"],
    ["19:30", 15, "19:45"],
    ["19:30", 75, "20:45"],
    ["19:30", 1.9, "19:31"],
    ["06:05", 125, "08:10"],
    ["23:50", 20, "00:10"],
  ])("%s plus %d minutes is %s", (start, minutes, clock) => {
    expect(formatClock(start, minutes)).toBe(clock);
  });

  it.each(["7:30", "24:00", "19:60", "abc", "19:30:00"])(
    "rejects start %j",
    (start) => {
      expect(() => formatClock(start, 0)).toThrow(`'${start}' is not HH:MM`);
    },
  );

  it("rejects negative minutes", () => {
    expect(() => formatClock("19:30", -5)).toThrow("cannot add -5 minutes");
  });
});
