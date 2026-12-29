import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { requireSupabaseEnv } from "@/lib/supabase/env";
import { sendEmail, sendWhatsApp, type SendResult } from "./channels";

export type DispatchReport = { claimed: number; sent: number; skipped: number; failed: number };

export const dispatchSecret = () => {
  const s = process.env.NOTIFICATIONS_DISPATCH_SECRET;
  return s && s.length >= 32 ? s : null;
};

// Sends waiting emails and WhatsApp messages. The database hands out each
// message once (it is locked while sending) and retries failures.
export async function dispatchNotifications(baseUrl: string, rounds = 4): Promise<DispatchReport> {
  const secret = dispatchSecret();
  if (!secret) throw new Error("NOTIFICATIONS_DISPATCH_SECRET is not set");
  const { url, key } = requireSupabaseEnv();
  const db = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const report: DispatchReport = { claimed: 0, sent: 0, skipped: 0, failed: 0 };
  const settingsUrl = `${baseUrl}/me#notifications`;

  for (let round = 0; round < rounds; round++) {
    const { data, error } = await db.rpc("claim_deliveries", { p_secret: secret, p_limit: 25 });
    if (error) throw new Error(error.message);
    if (!data?.length) break;
    report.claimed += data.length;

    await Promise.all(
      data.map(async (d) => {
        const message = {
          name: d.full_name,
          title: d.title,
          body: d.body,
          url: d.link ? `${baseUrl}${d.link}` : null,
          settingsUrl,
        };
        let result: SendResult;
        if (d.channel === "email") result = await sendEmail({ ...message, to: d.email }, d.delivery_id);
        else if (d.whatsapp_number) result = await sendWhatsApp({ ...message, to: d.whatsapp_number });
        else result = { status: "skipped", reason: "No WhatsApp number" };

        report[result.status] += 1;
        await db.rpc("complete_delivery", {
          p_secret: secret,
          p_id: d.delivery_id,
          p_status: result.status,
          p_error: result.status === "sent" ? undefined : result.reason,
        });
      }),
    );
    if (data.length < 25) break;
  }
  return report;
}
