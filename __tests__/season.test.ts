import { isChristmasSeason } from "../services/season";

describe("isChristmasSeason", () => {
  const on = (m: number, d: number) => new Date(2026, m, d, 12);

  it("is on from 24 December to 2 January", () => {
    expect(isChristmasSeason(on(11, 24))).toBe(true);
    expect(isChristmasSeason(on(11, 31))).toBe(true);
    expect(isChristmasSeason(on(0, 1))).toBe(true);
    expect(isChristmasSeason(on(0, 2))).toBe(true);
  });

  it("is off just outside the window and in other months", () => {
    expect(isChristmasSeason(on(11, 23))).toBe(false);
    expect(isChristmasSeason(on(0, 3))).toBe(false);
    expect(isChristmasSeason(on(5, 15))).toBe(false);
    expect(isChristmasSeason(on(10, 30))).toBe(false);
  });
});
