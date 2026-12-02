import { describe, expect, it } from "vitest";
import { csp, securityHeaders } from "./securityHeaders";

const directive = (n: string) => csp().split("; ").find((d) => d.startsWith(n + " "))!;

describe("csp", () => {
  it("is locked down", () => {
    expect(csp()).toContain("default-src 'self'");
    expect(csp()).toContain("frame-ancestors 'none'");
    expect(csp()).toContain("object-src 'none'");
  });
  it("script-src allows only razorpay checkout, no wildcard", () => {
    const hosts = directive("script-src").split(" ").filter((t) => t.startsWith("http") || t === "*");
    expect(hosts).toEqual(["https://checkout.razorpay.com"]);
    expect(directive("script-src")).not.toContain("*");
  });
  it("sends the standard headers", () => {
    const keys = securityHeaders().map((h) => h.key);
    expect(keys).toContain("Content-Security-Policy");
    expect(keys).toContain("X-Frame-Options");
  });
});
