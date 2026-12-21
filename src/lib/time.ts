import "server-only";
import { connection } from "next/server";

// The current time for this request. Waits for the request first, so the
// value is never baked into a prerendered page.
export async function requestTime() {
  await connection();
  return Date.now();
}
