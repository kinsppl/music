import { LOGO_MARK_ASPECT, LOGO_MARK_PATHS, LOGO_MARK_VIEWBOX } from "./logo";

/** Artwork for generated PNG app icons (rendered by next/og ImageResponse). */
export function AppIconArt({ size }: { size: number }) {
  const markHeight = Math.round(size * 0.42);
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(180deg, #ffffff 0%, #f2f2f2 100%)",
      }}
    >
      <svg
        width={Math.round(markHeight * LOGO_MARK_ASPECT)}
        height={markHeight}
        viewBox={LOGO_MARK_VIEWBOX}
        fill="#111111"
      >
        {LOGO_MARK_PATHS.map((d) => (
          <path key={d.slice(0, 24)} d={d} />
        ))}
      </svg>
    </div>
  );
}
