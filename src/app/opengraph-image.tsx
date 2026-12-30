import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "DeepDown — Tactile Guessing, Scale & Friend Duel Games";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px",
          background: "linear-gradient(155deg, #161a22 0%, #0d0f13 60%, #090b0e 100%)",
          color: "#efeae0",
          fontFamily: "Georgia, serif",
          border: "1px solid rgba(226,197,136,0.22)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <span
            style={{
              fontSize: 22,
              letterSpacing: "0.28em",
              textTransform: "uppercase",
              color: "#dec084",
              fontFamily: "monospace",
            }}
          >
            DEEPDOWN STUDIO
          </span>
          <span
            style={{
              fontSize: 18,
              color: "#a6a095",
              fontFamily: "monospace",
            }}
          >
            INDIA · INTERNATIONAL · ZERO SIGNUP
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 78, fontWeight: 700, lineHeight: 1.05, color: "#f5efe2" }}>
            Answer what the crowd forgets.
          </div>
          <div
            style={{
              fontSize: 28,
              color: "#b7afa0",
              maxWidth: 880,
              fontFamily: "sans-serif",
            }}
          >
            Deep Cut 7-question rarity trivia, True Scale precision estimation, and live Rival Duels with friends.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: 24,
            fontSize: 20,
            color: "#e2c588",
            fontFamily: "monospace",
          }}
        >
          <span>01 / DEEP CUT</span>
          <span>·</span>
          <span>02 / TRUE SCALE</span>
          <span>·</span>
          <span>03 / RIVAL DUEL</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
