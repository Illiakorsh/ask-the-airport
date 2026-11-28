import { Archivo, Public_Sans } from "next/font/google";
import { DesignC } from "./DesignC";

const display = Archivo({ subsets: ["latin", "latin-ext"], variable: "--c-display", axes: ["wdth"] });
const text = Public_Sans({ subsets: ["latin", "latin-ext"], variable: "--c-text" });

export const metadata = { title: "Design C · Airside" };
export default function Page() {
  return <DesignC fontClass={`${display.variable} ${text.variable}`} />;
}
