import { describe, expect, it } from "vitest";
import { ApiError, describeError } from "./api";

describe("describeError", () => {
  it("non-ApiError means unreachable", () => {
    expect(describeError(new Error("x"))).toMatch(/cannot connect/);
  });
  it.each([
    [429, /Too many requests/],
    [404, /could not be found/],
    [400, /not accepted/],
    [409, /cannot be done/],
    [500, /our side/],
    [418, /request failed/],
  ])("status %i", (status, re) => {
    expect(describeError(new ApiError(status, "m"))).toMatch(re);
  });
  it("context overrides", () => {
    expect(describeError(new ApiError(404, "m"), { 404: "custom" })).toBe("custom");
  });
});
