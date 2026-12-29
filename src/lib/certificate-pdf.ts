import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import { brand } from "@/config/brand";
import { ordinal, stageLabels, trackOf } from "@/lib/challenges";
import type { Tables } from "@/lib/supabase/database.types";
import { certificateLabels, formatCode } from "@/lib/portfolio";

const GREEN = rgb(0x0b / 255, 0x6e / 255, 0x4f / 255);
const AMBER = rgb(0xf2 / 255, 0xa8 / 255, 0x1d / 255);
const INK = rgb(0x1b / 255, 0x1f / 255, 0x1d / 255);
const MUTED = rgb(0.38, 0.41, 0.4);

// The standard PDF fonts only cover Western European letters. Accented
// letters outside that set fall back to their plain form.
function safe(text: string) {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7e\xa0-\xff]/g, "");
}

function centred(page: PDFPage, text: string, y: number, font: PDFFont, size: number, color = INK, maxWidth = 680) {
  let s = size;
  const t = safe(text);
  while (s > 8 && font.widthOfTextAtSize(t, s) > maxWidth) s -= 1;
  const w = font.widthOfTextAtSize(t, s);
  page.drawText(t, { x: (page.getWidth() - w) / 2, y, size: s, font, color });
}

const dateFmt = new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "long", year: "numeric", timeZone: brand.pilot.timezone });

export async function certificatePdf(k: Tables<"certificates">, verifyUrl: string) {
  const doc = await PDFDocument.create();
  doc.setTitle(`${certificateLabels[k.kind].title}: ${safe(k.recipient_name)}`);
  doc.setAuthor(brand.name);
  doc.setSubject(safe(k.challenge_title));
  doc.setCreator(brand.name);

  const page = doc.addPage([842, 595]); // A4 landscape
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const italic = await doc.embedFont(StandardFonts.TimesRomanItalic);
  const W = page.getWidth();
  const H = page.getHeight();

  // Frame
  page.drawRectangle({ x: 20, y: 20, width: W - 40, height: H - 40, borderColor: GREEN, borderWidth: 4 });
  page.drawRectangle({ x: 30, y: 30, width: W - 60, height: H - 60, borderColor: AMBER, borderWidth: 1 });
  page.drawRectangle({ x: 30, y: H - 96, width: W - 60, height: 66, color: GREEN });

  centred(page, brand.name.toUpperCase(), H - 62, bold, 16, rgb(1, 1, 1));
  centred(page, brand.product, H - 82, regular, 10, rgb(0.9, 0.95, 0.92));

  const label = certificateLabels[k.kind];
  centred(page, label.title, H - 150, bold, 30, GREEN);
  centred(page, "This certifies that", H - 190, italic, 16, MUTED);
  centred(page, k.recipient_name, H - 238, bold, 34, INK, 640);
  page.drawLine({ start: { x: W / 2 - 200, y: H - 250 }, end: { x: W / 2 + 200, y: H - 250 }, thickness: 1, color: AMBER });

  const team = k.team_name ? ` with team ${k.team_name},` : "";
  centred(page, `${label.line}${team}`, H - 284, regular, 14, INK);
  centred(page, k.challenge_title, H - 318, bold, 20, INK, 660);

  const details = [trackOf(k.track_slug)?.name, stageLabels[k.stage], k.season_name].filter(Boolean).join("  ·  ");
  centred(page, details, H - 344, regular, 11, MUTED);
  if (k.place != null && k.entries != null) {
    const points = k.total != null ? `  ·  ${Number(k.total).toFixed(1)} / 100 points` : "";
    centred(page, `Placed ${ordinal(k.place)} of ${k.entries}${points}`, H - 364, regular, 11, MUTED);
  }

  // Footer: issue details on the left, QR code on the right.
  page.drawText(safe(`Issued ${dateFmt.format(new Date(k.issued_at))}`), { x: 56, y: 104, size: 11, font: bold, color: INK });
  if (k.organisation_name)
    page.drawText(safe(`With ${k.organisation_name}`), { x: 56, y: 88, size: 10, font: regular, color: MUTED });
  page.drawText(`Certificate code: ${formatCode(k.code)}`, { x: 56, y: 66, size: 10, font: regular, color: INK });
  page.drawText(safe(`Check it is genuine: ${verifyUrl}`), { x: 56, y: 52, size: 9, font: regular, color: MUTED });

  const qr = QRCode.create(verifyUrl, { errorCorrectionLevel: "M" });
  const size = 92;
  const n = qr.modules.size;
  const cell = size / n;
  const qx = W - 56 - size;
  const qy = 48;
  page.drawRectangle({ x: qx - 6, y: qy - 6, width: size + 12, height: size + 12, color: rgb(1, 1, 1) });
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++)
      if (qr.modules.get(r, c))
        page.drawRectangle({ x: qx + c * cell, y: qy + (n - 1 - r) * cell, width: cell + 0.05, height: cell + 0.05, color: INK });
  const scan = "Scan to verify";
  page.drawText(scan, { x: qx + (size - regular.widthOfTextAtSize(scan, 8)) / 2, y: qy + size + 10, size: 8, font: regular, color: MUTED });

  return doc.save();
}
