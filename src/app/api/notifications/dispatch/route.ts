import { connection } from "next/server";
import { dispatchNotifications, dispatchSecret } from "@/lib/notify/dispatch";
import { siteUrl } from "@/lib/site";

// Woken by the database scheduler when messages are waiting. Safe for anyone
// to call: it only sends what is already queued, each message once.
async function run() {
  await connection();
  const headers = { "Cache-Control": "no-store" };
  if (!dispatchSecret()) return Response.json({ status: "not configured" }, { status: 503, headers });
  try {
    const report = await dispatchNotifications(await siteUrl());
    return Response.json({ status: "ok", ...report }, { headers });
  } catch (e) {
    console.error("notification dispatch failed", e);
    return Response.json({ status: "error" }, { status: 500, headers });
  }
}

export const GET = run;
export const POST = run;
