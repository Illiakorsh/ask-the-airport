import { usageTotals } from "@/lib/llm";

export const runtime = "nodejs";

/** Token usage of this server process, for the evaluation harness. Only with EVAL_MODE=1 (never on Vercel). */
export async function GET() {
  if (process.env.EVAL_MODE !== "1") return new Response("Not found", { status: 404 });
  return Response.json(usageTotals());
}
