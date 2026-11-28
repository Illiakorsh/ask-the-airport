import { Barlow_Condensed, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { DesignB } from "./DesignB";

const display = Barlow_Condensed({ subsets: ["latin", "latin-ext"], weight: ["500", "600", "700", "800"], variable: "--b-display" });
const mono = IBM_Plex_Mono({ subsets: ["latin", "latin-ext"], weight: ["500", "600", "700"], variable: "--b-mono" });
const text = IBM_Plex_Sans({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700"], variable: "--b-text" });

export const metadata = { title: "Design B · Departure board" };
export default function Page() {
  return <DesignB fontClass={`${display.variable} ${mono.variable} ${text.variable}`} />;
}
