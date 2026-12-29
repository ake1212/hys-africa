import type { NextRequest } from "next/server";
import { certificatePdf } from "@/lib/certificate-pdf";
import { isCertificateCode, normaliseCode } from "@/lib/portfolio";
import { siteUrl } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

const text = (body: string, status: number) =>
  new Response(body, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

// The certificate as a PDF, for its owner (and admins). Anyone can check a
// certificate on /verify/<code>; only the owner downloads the document.
export async function GET(request: NextRequest, ctx: RouteContext<"/certificates/[code]/pdf">) {
  const code = normaliseCode((await ctx.params).code);
  if (!isCertificateCode(code)) return text("Certificate not found.", 404);

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) {
    const url = new URL("/sign-in", request.url);
    url.searchParams.set("next", `/certificates/${code}/pdf`);
    return Response.redirect(url, 303);
  }

  // Row-level security returns only the caller's own certificates (or all, for admins).
  const { data: k } = await supabase.from("certificates").select("*").eq("code", code).maybeSingle();
  if (!k) return text("Certificate not found.", 404);
  if (k.revoked_at) return text("This certificate has been revoked, so it can't be downloaded.", 410);

  const bytes = await certificatePdf(k, `${await siteUrl()}/verify/${k.code}`);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="talent-league-certificate-${k.code}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
