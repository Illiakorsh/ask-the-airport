import { ImageResponse } from "next/og";

const SIZES = new Set([180, 192, 512]);

export async function GET(_req: Request, ctx: { params: Promise<{ size: string }> }) {
  const { size: raw } = await ctx.params;
  const size = SIZES.has(Number(raw)) ? Number(raw) : 192;
  return new ImageResponse(
    (
      <div style={{ width: size, height: size, background: "#0e1116", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24">
          <path d="M21 15.5v-2l-8-5V3.8a1.5 1.5 0 0 0-3 0V8.5l-8 5v2l8-2.5V18l-2.2 1.6V21L11.5 20l3.7 1v-1.4L13 18v-5z" fill="#ffc20e" />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
