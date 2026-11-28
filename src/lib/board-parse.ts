/**
 * Finds the passenger's flight in OCR text from a photo of a departure screen and pulls out gate,
 * status and a new time. OCR on a photographed screen is noisy, so matching tolerates the usual
 * character confusions (O/0, I/1, S/5, B/8, Z/2, G/6) and a space inside the flight number.
 * The result is only a suggestion: the passenger always confirms or corrects it.
 */
export type BoardStatus = "on_time" | "delayed" | "cancelled" | "boarding";

export interface BoardRead {
  /** The text line we matched, shown to the passenger. */
  line: string;
  gate: string | null;
  status: BoardStatus | null;
  /** New departure time "HH:MM" when the row shows one besides the scheduled time. */
  time: string | null;
}

const CONFUSE: Record<string, string> = { O: "0", Q: "0", D: "0", I: "1", L: "1", "|": "1", S: "5", B: "8", Z: "2", G: "6" };
const canon = (s: string) =>
  s
    .toUpperCase()
    .split("")
    .map((c) => CONFUSE[c] ?? c)
    .join("")
    .replace(/^([A-Z0-9]{2,3}?)0+(\d)/, "$1$2"); // OS0712 = OS712

// Status words on European departure boards, in the languages of the countries we cover most.
const STATUS: [BoardStatus, RegExp][] = [
  ["cancelled", /CANCEL|ANNUL|STORN|GESTRICH|ZRU[SŠ]|TÖRÖLV|TOROLV|ODWO[LŁ]|CANCELAD|CANCELLAT|[İI]PTAL|ANULAD/],
  ["boarding", /BOARD|EINSTEIG|N[AÁ]STUP|BESZ[AÁ]LL|EMBARQ|IMBARCO|WEJ[SŚ]CIE|GATE OPEN|GO TO GATE|GATE OFFEN/],
  ["delayed", /DELAY|VERSP[AÄ]T|VERZ[OÖ]G|ME[SŠ]KAN|ZPO[ZŽ]D|K[EÉ]SIK|OP[OÓ][ZŹ]N|RETARD|RETRAS|RITARD|ATRAS|GEC[İI]K|NEW TIME|NEUE ZEIT|EXPECTED|EXP\b|ERWARTET/],
  ["on_time", /ON TIME|P[UÜ]NKTLICH|VČAS|VCAS|V[CČ]AS|ID[OŐ]BEN|O CZASIE|[AÀ] L.?HEURE|IN ORARIO|A TIEMPO|NO HOR[AÁ]RIO|ZAMANINDA|SCHEDULED/],
];
const GATE_WORD = /^(GATE|GATES|FLUGSTEIG|BR[AÁ]NA|KAPU|WYJ[SŚ]CIE|PORTE|PUERTA|PORTA|KAPI|PRZEJ[SŚ]CIE)$/;
const TIME = /\b([01]?\d|2[0-3])[:.,]([0-5]\d)\b/g;

/** Every way the flight number could appear in a line: single tokens and two adjacent tokens joined. */
function candidates(tokens: string[]) {
  const out: { text: string; from: number; to: number }[] = [];
  tokens.forEach((t, i) => {
    out.push({ text: t, from: i, to: i });
    if (i + 1 < tokens.length) out.push({ text: t + tokens[i + 1], from: i, to: i + 1 });
  });
  return out;
}

export function parseBoard(text: string, flightNumber: string): BoardRead | null {
  const want = canon(flightNumber.replace(/\s+/g, ""));
  const lines = text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  for (let li = 0; li < lines.length; li++) {
    const raw = lines[li];
    const tokens = raw.toUpperCase().replace(/[^A-Z0-9ÁÄČĎÉÍĹĽŇÓÔŔŠŤÚÝŽÖÜŐŰĘĄŁŚŻŹĆŃİ:.,|]+/g, " ").trim().split(" ").filter(Boolean);
    const hit = candidates(tokens).find((c) => canon(c.text.replace(/[:.,]/g, "")) === want);
    if (!hit) continue;
    // A row is sometimes split over two OCR lines (remark wraps): look at the next line too.
    const row = `${raw} ${lines[li + 1] && !/[A-Z]{2}\s?\d{2,4}/.test(lines[li + 1]) ? lines[li + 1] : ""}`.toUpperCase();

    const times = [...row.matchAll(TIME)].map((m) => `${m[1].padStart(2, "0")}:${m[2]}`);
    let status: BoardStatus | null = null;
    for (const [s, re] of STATUS) if (re.test(row)) { status = s; break; }
    const time = times.length >= 2 && times[1] !== times[0] ? times[1] : null;
    if (!status && time) status = "delayed";

    // Gate: a token right after a gate word, else letter+number (B12, C35), else a short number
    // that is not part of the flight number or a time.
    const rest = tokens.filter((_, i) => i < hit.from || i > hit.to);
    let gate: string | null = null;
    const gi = rest.findIndex((t) => GATE_WORD.test(t));
    if (gi >= 0 && rest[gi + 1] && /^[A-Z]?\d{1,3}[A-Z]?$/.test(rest[gi + 1])) gate = rest[gi + 1];
    if (!gate) gate = rest.find((t) => /^[A-Z]\d{1,3}[A-Z]?$/.test(t)) ?? null;
    if (!gate) {
      const nums = rest.filter((t) => /^\d{1,3}$/.test(t));
      gate = nums.length ? nums[nums.length - 1] : null;
    }
    return { line: raw, gate, status, time };
  }
  return null;
}
