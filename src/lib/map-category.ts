import "server-only";
import { embed } from "./llm";
import type { PoiCategory } from "./poi";

/*
 * Which map filter, if any, a question is about ("where can I find a toilet?" -> toilets), so Ask can offer
 * "Show on map". It reuses the question's bge-m3 embedding and compares it with short multilingual
 * descriptions of each category. It only decides which link to show; it never produces an answer.
 * Threshold calibrated with scripts/map-category-check.mjs.
 */
const PROTOTYPES: Record<PoiCategory, string[]> = {
  food: ["Where can I eat or drink? restaurant, café, coffee, bar, food", "Wo kann ich essen oder Kaffee trinken? Restaurant", "Kde sa môžem najesť alebo kúpiť kávu? reštaurácia", "Де можна поїсти або випити кави? ресторан"],
  shops: ["Where are the shops? duty free, store, buy souvenirs, newspapers", "Wo sind Geschäfte? Duty Free, einkaufen", "Kde sú obchody? duty free, nakupovanie", "Де магазини? дьюті фрі, купити"],
  toilets: ["Where is the toilet? restroom, WC, bathroom", "Wo ist die Toilette? WC", "Kde je toaleta? WC, záchod", "Де туалет? вбиральня"],
  medical: ["Where is a pharmacy or doctor? medicine, first aid, medical help", "Wo ist eine Apotheke oder ein Arzt? Medikamente, Erste Hilfe", "Kde je lekáreň alebo lekár? lieky, prvá pomoc", "Де аптека або лікар? ліки, перша допомога"],
  cash: ["Where is an ATM? cash machine, money exchange, withdraw cash", "Wo ist ein Geldautomat? Bargeld, Wechselstube", "Kde je bankomat? hotovosť, zmenáreň", "Де банкомат? готівка, обмін валют"],
  info: ["Where is the information desk? help desk, lost and found, ask someone", "Wo ist der Informationsschalter? Fundbüro", "Kde je informačná prepážka? stratené a nájdené veci", "Де інформаційна стійка? бюро знахідок"],
  gates: ["Where is my gate? how do I find gate B32, departure gate", "Wo ist mein Gate? Flugsteig", "Kde je môj gate? východ k lietadlu", "Де мій гейт? вихід на посадку"],
  transport: ["Where is the bus stop, train station or taxi? public transport to the city", "Wo ist die Bushaltestelle, der Bahnhof oder das Taxi?", "Kde je zastávka autobusu, vlak alebo taxík?", "Де автобусна зупинка, потяг або таксі?"],
};

export const MAP_MIN_SCORE = 0.65;
/** The best category must beat the runner-up by this much, so vague questions get no link. */
const MARGIN = 0.05;

let protoVectors: Promise<{ cat: PoiCategory; v: number[] }[]> | null = null;
const norm = (v: number[]) => {
  const n = Math.hypot(...v) || 1;
  return v.map((x) => x / n);
};

function getPrototypes() {
  if (!protoVectors) {
    const items = Object.entries(PROTOTYPES).flatMap(([cat, list]) => list.map((text) => ({ cat: cat as PoiCategory, text })));
    protoVectors = embed(items.map((i) => i.text)).then((vs) => vs.map((v, k) => ({ cat: items[k].cat, v: norm(v) })));
    protoVectors.catch(() => (protoVectors = null));
  }
  return protoVectors;
}

export async function mapCategoryScores(qv: number[]) {
  const protos = await getPrototypes();
  const best = new Map<PoiCategory, number>();
  for (const p of protos) {
    let s = 0;
    for (let i = 0; i < qv.length; i++) s += qv[i] * p.v[i];
    best.set(p.cat, Math.max(best.get(p.cat) ?? -1, s));
  }
  return [...best].sort((a, b) => b[1] - a[1]);
}

/** The category a normalised question vector is about, or null when no category is clearly meant. */
export async function mapCategory(qv: number[]): Promise<PoiCategory | null> {
  const [first, second] = await mapCategoryScores(qv);
  if (!first || first[1] < MAP_MIN_SCORE) return null;
  if (second && first[1] - second[1] < MARGIN) return null;
  return first[0];
}
