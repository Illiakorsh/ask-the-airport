import { extractText, getDocumentProxy } from "unpdf";
import { extractTicket } from "@/lib/ticket";

export const runtime = "nodejs";

/**
 * Reads a ticket in memory only. Nothing from the request is written to disk or logged,
 * and the passenger's name / booking reference are never extracted or returned.
 */
export async function POST(req: Request) {
  let text = "";
  try {
    const ct = req.headers.get("content-type") ?? "";
    if (ct.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) return Response.json({ error: "no_file" }, { status: 400 });
      if (file.size > 8 * 1024 * 1024) return Response.json({ error: "too_large" }, { status: 413 });
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
        const pdf = await getDocumentProxy(bytes);
        const r = await extractText(pdf, { mergePages: true });
        text = r.text;
      } else {
        text = new TextDecoder().decode(bytes);
      }
    } else {
      const body = (await req.json()) as { text?: string };
      text = body.text ?? "";
    }
  } catch {
    return Response.json({ error: "unreadable" }, { status: 400 });
  }

  if (!text.trim()) return Response.json({ error: "no_text" }, { status: 422 });

  const { ticket, method } = await extractTicket(text);
  text = "";
  const missing = (["flightNumber", "date", "origin", "scheduledDeparture"] as const).filter((k) => !ticket[k]);
  return Response.json(
    { ticket: { destination: null, checkedBaggage: null, ...ticket }, method, missing },
    { headers: { "Cache-Control": "no-store" } },
  );
}
