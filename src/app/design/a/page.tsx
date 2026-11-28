import { Bricolage_Grotesque, Atkinson_Hyperlegible_Next } from "next/font/google";
import { DesignA } from "./DesignA";

const display = Bricolage_Grotesque({ subsets: ["latin", "latin-ext"], variable: "--a-display", axes: ["opsz", "wdth"] });
const text = Atkinson_Hyperlegible_Next({ subsets: ["latin", "latin-ext"], variable: "--a-text" });

export const metadata = { title: "Design A · Boarding pass" };
export default function Page() {
  return <DesignA fontClass={`${display.variable} ${text.variable}`} />;
}
