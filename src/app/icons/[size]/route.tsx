import { ImageResponse } from "next/og";

const SIZES = new Set([180, 192, 512]);

export async function GET(_req: Request, ctx: { params: Promise<{ size: string }> }) {
  const { size: raw } = await ctx.params;
  const size = SIZES.has(Number(raw)) ? Number(raw) : 192;
  // Same drawing as public/icon.svg: a cream plane taking off along a dashed red flight path, on ink.
  // The drawing stays inside the central 80% so it survives maskable cropping.
  return new ImageResponse(
    (
      <div style={{ width: size, height: size, background: "#1a1d24", display: "flex" }}>
        <svg width={size} height={size} viewBox="-6 -6 76 76">
          <path d="M13 47c7-2 14-7 19-14" fill="none" stroke="#ff7d88" strokeWidth={3.2} strokeLinecap="round" strokeDasharray="1 6.5" />
          <circle cx={12} cy={47.5} r={3.2} fill="#ff7d88" />
          <g transform="translate(26 8) rotate(45 15 15) scale(1.25)">
            <path d="M21 15.5v-2l-8-5V3.8a1.5 1.5 0 0 0-3 0V8.5l-8 5v2l8-2.5V18l-2.2 1.6V21L11.5 20l3.7 1v-1.4L13 18v-5z" fill="#fffdf7" />
          </g>
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
