// The activity definition: everything a clinician authors in the dashboard's
// activity editor, stored as the activity's settings. The dashboard keeps a copy
// of these types (src/components/Researcher/ActivityList/EditorActivity/types.ts);
// change both together.
//
//   assets    — things drawn on the stage, each with named states (drawn from
//               shapes, or an uploaded image / SVG)
//   settings  — values the clinician tunes (text, numbers, on/off, colors);
//               behavior blocks read them by key
//   behavior  — a Blockly workspace (its JSON serialization). The activity
//               interprets the blocks directly; see engine/runner.ts for the
//               block types it understands. Functions are already inlined.
//   editorBehavior — the same blocks as edited, with functions ("define" /
//               "call" blocks) still in place; only the editor reads it.
//               behavior is always inlineFunctions(editorBehavior).

export const DEFINITION_VERSION = 1;

export type ShapeKind = "rect" | "ellipse" | "triangle" | "line" | "text";

// Shapes are laid out in the asset's own units (0..width × 0..height),
// x/y being the top-left of the shape's box.
export interface Shape {
  id: string;
  kind: ShapeKind;
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string; // a CSS color, or "none"
  stroke: string; // a CSS color, or "none"
  strokeWidth: number;
  radius?: number; // rect corner radius
  rotation?: number; // degrees, about the shape's center
  opacity?: number; // 0..1
  text?: string; // kind "text"
  fontSize?: number; // kind "text"
}

export interface AssetState {
  id: string;
  name: string;
  kind: "shapes" | "image";
  shapes: Shape[];
  image?: string; // data: URL, kind "image"
}

export interface Asset {
  id: string;
  name: string;
  width: number;
  height: number;
  states: AssetState[];
}

export type SettingType = "text" | "number" | "boolean" | "color";

export interface Setting {
  key: string;
  label: string;
  type: SettingType;
  value: string | number | boolean;
  min?: number;
  max?: number;
  multiline?: boolean;
  help?: string;
}

export interface ActivityDefinition {
  version: number;
  template?: string;
  title: string;
  background: string;
  assets: Asset[];
  settings: Setting[];
  behavior: BlocklyWorkspace;
  editorBehavior?: BlocklyWorkspace;
}

// The subset of Blockly's JSON serialization the runner reads.
export interface BlockJson {
  type: string;
  id?: string;
  x?: number;
  y?: number;
  fields?: { [name: string]: any };
  inputs?: { [name: string]: { block?: BlockJson; shadow?: BlockJson } };
  next?: { block?: BlockJson; shadow?: BlockJson };
  extraState?: any;
  // Editor-only extras, e.g. a comment: { comment: { text } }. The runner ignores them.
  icons?: any;
  inline?: boolean;
}

export interface BlocklyWorkspace {
  blocks?: { languageVersion?: number; blocks: BlockJson[] };
  variables?: { name: string; id: string }[];
}

// The stage is laid out in these units; it scales to fit the screen.
export const STAGE_WIDTH = 400;
export const STAGE_HEIGHT = 600;

// Named places an asset can be shown at, as the center point on the stage.
export const POSITIONS: { [id: string]: { label: string; x: number; y: number } } = {
  center: { label: "center", x: 200, y: 300 },
  left: { label: "left", x: 100, y: 300 },
  right: { label: "right", x: 300, y: 300 },
  top: { label: "top", x: 200, y: 140 },
  bottom: { label: "bottom", x: 200, y: 460 },
  top_left: { label: "top left", x: 100, y: 140 },
  top_right: { label: "top right", x: 300, y: 140 },
  bottom_left: { label: "bottom left", x: 100, y: 460 },
  bottom_right: { label: "bottom right", x: 300, y: 460 },
};

export type TextArea = "top" | "middle" | "bottom";
export const TEXT_AREAS: TextArea[] = ["top", "middle", "bottom"];
