import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { SCENARIO } from "@/lib/flight/scenario";
import { AIRPORT_PROFILES } from "@/lib/airports";
import { dateParts, addMinutes } from "@/lib/time";

export const runtime = "nodejs";

/** A freshly generated SAMPLE boarding pass whose departure is always ~2.5 h from now, for demos. */
export async function GET() {
  const f = SCENARIO.flight;
  const tz = AIRPORT_PROFILES.KSC.timeZone;
  const dep = addMinutes(new Date(), f.departureInMinutes);
  dep.setUTCMinutes(Math.round(dep.getUTCMinutes() / 5) * 5, 0, 0);
  const { date, time } = dateParts(dep, tz);

  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 300]);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const reg = await doc.embedFont(StandardFonts.Helvetica);
  const line = (s: string, x: number, y: number, size = 12, font = reg) => page.drawText(s, { x, y, size, font, color: rgb(0.1, 0.1, 0.1) });
  page.drawRectangle({ x: 0, y: 250, width: 595, height: 50, color: rgb(1, 0.78, 0) });
  line("BOARDING PASS  -  SAMPLE FOR DEMO, NOT VALID FOR TRAVEL", 24, 268, 14, bold);
  line(`Airline: ${f.airline}`, 24, 220);
  line(`Flight: ${f.flightNumber}`, 24, 196, 16, bold);
  line(`Date: ${date}`, 24, 172);
  line(`From: Kosice (${f.origin})   To: London Luton (${f.destination})`, 24, 148);
  line(`Departure: ${time}`, 24, 124, 16, bold);
  line("Passenger: SAMPLE/PASSENGER", 24, 100);
  line("Checked baggage: 1 x 20 kg", 24, 76);
  line("Gate closes 20 minutes before departure", 24, 52);
  const bytes = await doc.save();
  return new Response(new Uint8Array(bytes), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="sample-boarding-pass-${f.flightNumber}.pdf"`, "Cache-Control": "no-store" },
  });
}
