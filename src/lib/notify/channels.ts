import "server-only";
import { brand } from "@/config/brand";

// Outcome of one attempt to send a message.
export type SendResult =
  | { status: "sent" }
  | { status: "skipped"; reason: string }
  | { status: "failed"; reason: string };

export type Message = {
  to: string;
  name: string | null;
  title: string;
  body: string;
  url: string | null;
  settingsUrl: string;
};

const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

export const whatsappEnabled = () =>
  process.env.WHATSAPP_ENABLED === "true" &&
  Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_TEMPLATE);

function emailHtml(m: Message) {
  const hello = m.name ? `Hello ${escape(m.name.split(/\s+/)[0])},` : "Hello,";
  const button = m.url
    ? `<p style="margin:24px 0"><a href="${escape(m.url)}" style="background:#0b6e4f;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600;display:inline-block">Open in ${escape(brand.shortName)}</a></p>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#f6f4ee;font-family:Arial,Helvetica,sans-serif;color:#1c2321">
<div style="max-width:560px;margin:0 auto;padding:24px">
<p style="font-weight:700;color:#0b6e4f;margin:0 0 16px">${escape(brand.name)}</p>
<div style="background:#ffffff;border:1px solid #e4e0d5;border-radius:16px;padding:24px">
<p style="margin:0 0 12px">${hello}</p>
<h1 style="font-size:20px;line-height:1.3;margin:0 0 12px">${escape(m.title)}</h1>
<p style="margin:0;line-height:1.5">${escape(m.body)}</p>
${button}
</div>
<p style="font-size:12px;color:#6b706c;line-height:1.5;margin:16px 4px 0">You get this because you have an account with ${escape(brand.name)}. <a href="${escape(m.settingsUrl)}" style="color:#6b706c">Choose which emails you get</a>.</p>
</div></body></html>`;
}

function emailText(m: Message) {
  return [
    m.name ? `Hello ${m.name.split(/\s+/)[0]},` : "Hello,",
    "",
    m.title,
    "",
    m.body,
    ...(m.url ? ["", m.url] : []),
    "",
    `Choose which emails you get: ${m.settingsUrl}`,
  ].join("\n");
}

// Sends one email through Resend (https://resend.com/docs/api-reference/emails/send-email).
export async function sendEmail(m: Message, idempotencyKey: string): Promise<SendResult> {
  if (!emailConfigured()) return { status: "skipped", reason: "Email isn't set up yet" };
  // Test and sample accounts use reserved domains that can't receive mail.
  if (/@(?:[^@]+\.)?(?:example\.(?:com|org|net)|[^@]+\.(?:test|invalid|example))$/i.test(m.to))
    return { status: "skipped", reason: "Test address" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [m.to],
        subject: m.title,
        html: emailHtml(m),
        text: emailText(m),
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (res.ok) return { status: "sent" };
    const detail = (await res.text()).slice(0, 300);
    return { status: "failed", reason: `Email service said ${res.status}: ${detail}` };
  } catch (e) {
    return { status: "failed", reason: `Email service unreachable: ${e instanceof Error ? e.message : "unknown"}` };
  }
}

// Sends an approved WhatsApp template (Meta Cloud API). The template must
// take two body parameters: the title, then the link.
export async function sendWhatsApp(m: Message): Promise<SendResult> {
  if (!whatsappEnabled()) return { status: "skipped", reason: "WhatsApp is switched off" };
  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: m.to.replace(/^\+/, ""),
          type: "template",
          template: {
            name: process.env.WHATSAPP_TEMPLATE,
            language: { code: process.env.WHATSAPP_TEMPLATE_LANGUAGE ?? "en" },
            components: [
              {
                type: "body",
                parameters: [
                  { type: "text", text: m.title.slice(0, 200) },
                  { type: "text", text: m.url ?? m.settingsUrl },
                ],
              },
            ],
          },
        }),
        signal: AbortSignal.timeout(10000),
      },
    );
    if (res.ok) return { status: "sent" };
    const detail = (await res.text()).slice(0, 300);
    return { status: "failed", reason: `WhatsApp said ${res.status}: ${detail}` };
  } catch (e) {
    return { status: "failed", reason: `WhatsApp unreachable: ${e instanceof Error ? e.message : "unknown"}` };
  }
}
