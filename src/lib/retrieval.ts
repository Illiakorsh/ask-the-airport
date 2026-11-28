import "server-only";
import type { AirportCode, Fact } from "./types";
import { loadFacts } from "./facts";
import { embed, llmConfigured } from "./llm";

/**
 * Minimum cosine similarity (bge-m3) for a fact to count as relevant. Calibrated with
 * scripts/retrieval-calibrate.mjs on the Vienna facts: relevant questions in EN/SK/DE/UK scored 0.53–0.65,
 * unrelated ones 0.41–0.49 (one near-miss, "smoke on the plane", 0.59, is caught by the answer step,
 * which may only answer from the facts and says when they don't cover the question).
 */
export const MIN_SCORE = 0.5;
const TOP_K = 6;

type Indexed = { facts: Fact[]; vectors: number[][] };
const index = new Map<AirportCode, Promise<Indexed>>();

function norm(v: number[]) {
  const n = Math.hypot(...v) || 1;
  return v.map((x) => x / n);
}

function dot(a: number[], b: number[]) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

/** Text we embed: the fact plus its original-language sentence, so Slovak/German questions match too. */
const docText = (f: Fact) => `${f.topic ?? ""}: ${f.text}${f.original ? `\n${f.original}` : ""}`;

async function buildIndex(airport: AirportCode): Promise<Indexed> {
  const facts = await loadFacts(airport);
  if (!facts.length) return { facts, vectors: [] };
  const vectors = (await embed(facts.map(docText))).map(norm);
  return { facts, vectors };
}

function getIndex(airport: AirportCode) {
  let p = index.get(airport);
  if (!p) {
    p = buildIndex(airport);
    p.catch(() => index.delete(airport)); // retry next time if the endpoint failed
    index.set(airport, p);
  }
  return p;
}

export interface Hit {
  fact: Fact;
  score: number;
}

/** Normalised question embedding, shared by retrieval and the map-category check. */
export async function embedQuestion(question: string): Promise<number[]> {
  const [q] = await embed([question]);
  return norm(q);
}

/** Embedding retrieval. Returns only facts above MIN_SCORE. */
export async function retrieve(airport: AirportCode, question: string, qv?: number[]): Promise<Hit[]> {
  const { facts, vectors } = await getIndex(airport);
  if (!facts.length) return [];
  const qn = qv ?? (await embedQuestion(question));
  return facts
    .map((fact, i) => ({ fact, score: dot(qn, vectors[i]) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, TOP_K)
    .filter((h) => h.score >= MIN_SCORE);
}

const STOP = new Set(
  "the a an is are there at in on of to for and or i my me can do does where what when how which with from it this be".split(" "),
);
const tokens = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && !STOP.has(w));

/** Keyword fallback when the embedding endpoint is unavailable. */
export async function retrieveKeyword(airport: AirportCode, question: string): Promise<Hit[]> {
  const facts = await loadFacts(airport);
  const q = new Set(tokens(question));
  if (!q.size) return [];
  return facts
    .map((fact) => {
      const words = tokens(docText(fact));
      const hits = [...q].filter((w) => words.some((x) => x.startsWith(w) || w.startsWith(x))).length;
      return { fact, score: hits / q.size };
    })
    .filter((h) => h.score >= 0.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);
}

export function retrievalAvailable() {
  return llmConfigured();
}
