import { NextResponse } from "next/server";

const SERVICES = [
  { name: "API gateway", port: 8080 },
  { name: "Account service", port: 8081 },
  { name: "Transaction service", port: 8082 },
  { name: "Payment service", port: 8083 },
  { name: "Notification service", port: 8084 },
  { name: "Fraud detection service", port: 8085 },
];

export const dynamic = "force-dynamic";

/** Asks each service's actuator from the server, so the browser needs no access to the individual ports. */
export async function GET() {
  const results = await Promise.all(
    SERVICES.map(async (s) => {
      try {
        const res = await fetch(`http://localhost:${s.port}/actuator/health`, { signal: AbortSignal.timeout(2000), cache: "no-store" });
        const body = (await res.json()) as { status?: string };
        return { name: s.name, up: res.ok && body.status === "UP" };
      } catch {
        return { name: s.name, up: false };
      }
    }),
  );
  return NextResponse.json({ checkedAt: new Date().toISOString(), services: results });
}
