import { describe, expect, it } from "vitest";
import { demoFrames } from "./demoFrames";

describe("demoFrames", () => {
  it("walks a small transfer through to the receiver", () => {
    const f = demoFrames("small");
    expect(f.map((x) => x.held)).toEqual([false, true, true]);
    expect(f[0].steps.map((s) => s.state)).toEqual(["now", "next", "next"]);
    expect(f[2].steps.every((s) => s.state === "done")).toBe(true);
  });

  it("stops a large transfer at the code step", () => {
    const last = demoFrames("large").at(-1)!;
    expect(last.steps.find((s) => s.state === "now")?.title).toBe("Confirm with a code");
  });
});
