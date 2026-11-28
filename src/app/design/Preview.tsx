"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";

/** Shows a direction as four 390 px phones: start and trip, light and dark, plus a replay button. */
export function Preview({
  id,
  name,
  idea,
  fonts,
  render,
}: {
  id: "a" | "b" | "c";
  name: string;
  idea: string;
  fonts: string;
  render: (screen: "start" | "trip", dark: boolean, replay: number) => ReactNode;
}) {
  const [replay, setReplay] = useState(0);
  return (
    <div style={{ minHeight: "100vh", background: "#d9dcdf", color: "#111", fontFamily: "system-ui, sans-serif", padding: "24px 24px 64px" }}>
      <div style={{ maxWidth: 1700, margin: "0 auto" }}>
        <nav style={{ display: "flex", gap: 8, marginBottom: 16, fontSize: 14, fontWeight: 700 }}>
          {(["a", "b", "c"] as const).map((d) => (
            <Link key={d} href={`/design/${d}`} style={{ padding: "6px 12px", borderRadius: 6, background: d === id ? "#111" : "#fff", color: d === id ? "#fff" : "#111", textDecoration: "none" }}>
              Direction {d.toUpperCase()}
            </Link>
          ))}
          <button onClick={() => setReplay((n) => n + 1)} style={{ marginLeft: "auto", padding: "6px 12px", borderRadius: 6, border: "1px solid #111", background: "#fff", fontWeight: 700, cursor: "pointer" }}>
            Replay status change
          </button>
        </nav>
        <h1 style={{ fontSize: 28, fontWeight: 800, margin: 0 }}>{name}</h1>
        <p style={{ maxWidth: 900, fontSize: 16, lineHeight: 1.5, margin: "6px 0 2px" }}>{idea}</p>
        <p style={{ fontSize: 13, color: "#444", margin: "0 0 20px" }}>Type: {fonts}. Static preview with the sample flight in the delayed state; the time flips from 18:55 to 19:45 a moment after load.</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 28 }}>
          {([["start", false], ["trip", false], ["start", true], ["trip", true]] as const).map(([s, dark]) => (
            <figure key={`${s}${dark}`} style={{ margin: 0 }}>
              <figcaption style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
                {s === "start" ? "Start screen" : "Trip, delayed"} · {dark ? "dark" : "light"}
              </figcaption>
              <div style={{ width: 390, height: 844, overflow: "auto", borderRadius: 36, boxShadow: "0 0 0 10px #111, 0 30px 60px rgb(0 0 0 / 0.3)", position: "relative" }}>
                {render(s, dark, replay)}
              </div>
            </figure>
          ))}
        </div>
      </div>
    </div>
  );
}
