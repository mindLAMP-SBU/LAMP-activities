import React from "react";
import { Asset, AssetState, Shape } from "../engine/types";

// One shape, in the asset's own units.
export const ShapeView: React.FC<{ shape: Shape }> = ({ shape: s }) => {
  const cx = s.x + s.w / 2;
  const cy = s.y + s.h / 2;
  const common = {
    fill: s.fill || "none",
    stroke: s.stroke && s.stroke !== "none" ? s.stroke : undefined,
    strokeWidth: s.stroke && s.stroke !== "none" ? s.strokeWidth || 0 : 0,
    opacity: s.opacity ?? 1,
    transform: s.rotation ? `rotate(${s.rotation} ${cx} ${cy})` : undefined,
  };
  switch (s.kind) {
    case "rect":
      return <rect x={s.x} y={s.y} width={Math.max(0, s.w)} height={Math.max(0, s.h)} rx={s.radius || 0} {...common} />;
    case "ellipse":
      return <ellipse cx={cx} cy={cy} rx={Math.abs(s.w / 2)} ry={Math.abs(s.h / 2)} {...common} />;
    case "triangle":
      return <polygon points={`${cx},${s.y} ${s.x + s.w},${s.y + s.h} ${s.x},${s.y + s.h}`} {...common} />;
    case "line":
      return (
        <line
          x1={s.x}
          y1={s.y}
          x2={s.x + s.w}
          y2={s.y + s.h}
          {...common}
          stroke={s.stroke && s.stroke !== "none" ? s.stroke : s.fill}
          strokeWidth={s.strokeWidth || 4}
          strokeLinecap="round"
        />
      );
    case "text":
      return (
        <text
          x={cx}
          y={cy}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={s.fontSize || 24}
          fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
          fontWeight={600}
          {...common}
        >
          {s.text ?? ""}
        </text>
      );
    default:
      return null;
  }
};

// One state of an asset, drawn in its own 0..width × 0..height box.
export const AssetStateView: React.FC<{ asset: Asset; state: AssetState }> = ({ asset, state }) =>
  state.kind === "image" && state.image ? (
    <image href={state.image} x={0} y={0} width={asset.width} height={asset.height} preserveAspectRatio="xMidYMid meet" />
  ) : (
    <>
      {(state.shapes ?? []).map((shape) => (
        <ShapeView key={shape.id} shape={shape} />
      ))}
    </>
  );
