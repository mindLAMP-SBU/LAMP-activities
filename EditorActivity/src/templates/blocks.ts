// Helpers for writing a template's behavior in code. They produce the same
// Blockly JSON the dashboard's block editor saves, so a template opens in the
// editor as ordinary, editable blocks.
import { BlockJson, BlocklyWorkspace } from "../engine/types";
import { CALL, DEFINE } from "../engine/functions";

export type Input = { block?: BlockJson; shadow?: BlockJson };
type In = Input | BlockJson;

const isBlock = (x: In): x is BlockJson => typeof (x as BlockJson).type === "string";
const input = (x: In): Input => (isBlock(x) ? { block: x } : x);
const shadow = (type: string, fields: any): Input => ({ shadow: { type, fields } });

// ── Values ─────────────────────────────────────────────
export const num = (v: number) => shadow("math_number", { NUM: v });
export const text = (v: string) => shadow("text", { TEXT: v });
export const bool = (v: boolean): BlockJson => ({ type: "logic_boolean", fields: { BOOL: v ? "TRUE" : "FALSE" } });
export const position = (p: string) => shadow("ea_position", { POS: p });
export const tapTarget = (t: string) => shadow("ea_tap_target", { TARGET: t });
export const color = (c: string) => shadow("ea_color", { COLOR: c });
export const setting = (key: string): BlockJson => ({ type: "ea_setting", fields: { KEY: key } });
export const timer = (): BlockJson => ({ type: "ea_timer" });
export const tappedEarly = (): BlockJson => ({ type: "ea_tapped_early" });
export const tappedSide = (): BlockJson => ({ type: "ea_tapped_side" });
export const tappedPosition = (): BlockJson => ({ type: "ea_tapped_position" });
export const repeatIndex = (): BlockJson => ({ type: "ea_repeat_index" });
export const pickRandom = (a: In, b: In): BlockJson => ({
  type: "ea_pick_random",
  inputs: { A: input(a), B: input(b) },
});
export const join = (...parts: In[]): BlockJson => ({
  type: "text_join",
  inline: true,
  extraState: { itemCount: parts.length },
  inputs: parts.reduce((o: any, p, i) => ((o[`ADD${i}`] = input(p)), o), {}),
});
export const compare = (op: "EQ" | "NEQ" | "LT" | "LTE" | "GT" | "GTE", a: In, b: In): BlockJson => ({
  type: "logic_compare",
  fields: { OP: op },
  inputs: { A: input(a), B: input(b) },
});
export const and = (a: In, b: In): BlockJson => ({
  type: "logic_operation",
  fields: { OP: "AND" },
  inputs: { A: input(a), B: input(b) },
});
export const or = (a: In, b: In): BlockJson => ({
  type: "logic_operation",
  fields: { OP: "OR" },
  inputs: { A: input(a), B: input(b) },
});
export const not = (a: In): BlockJson => ({ type: "logic_negate", inputs: { BOOL: input(a) } });
export const math = (op: "ADD" | "MINUS" | "MULTIPLY" | "DIVIDE", a: In, b: In): BlockJson => ({
  type: "math_arithmetic",
  fields: { OP: op },
  inputs: { A: input(a), B: input(b) },
});
export const mod = (a: In, b: In): BlockJson => ({
  type: "math_modulo",
  inputs: { DIVIDEND: input(a), DIVISOR: input(b) },
});
export const round = (how: "ROUND" | "ROUNDUP" | "ROUNDDOWN", v: In): BlockJson => ({
  type: "math_round",
  fields: { OP: how },
  inputs: { NUM: input(v) },
});
export const tappedItem = (): BlockJson => ({ type: "ea_tapped_item" });

// ── Lists ──────────────────────────────────────────────
export const numbers = (count: In, from: In, to: In, order: "RANDOM" | "ORDERED"): BlockJson => ({
  type: "ea_numbers",
  fields: { ORDER: order },
  inputs: { COUNT: input(count), FROM: input(from), TO: input(to) },
});
export const listItem = (index: In, list: In): BlockJson => ({
  type: "ea_list_item",
  inputs: { INDEX: input(index), LIST: input(list) },
});
export const listLength = (list: In): BlockJson => ({ type: "ea_list_length", inputs: { LIST: input(list) } });

// ── Statements ─────────────────────────────────────────
const stmt = (type: string, fields?: any, inputs?: { [k: string]: In }): BlockJson => ({
  type,
  ...(fields && { fields }),
  ...(inputs && {
    inputs: Object.keys(inputs).reduce((o: any, k) => ((o[k] = input(inputs[k])), o), {}),
  }),
});

// Chains statements top to bottom; returns the first.
export function seq(...blocks: (BlockJson | undefined)[]): BlockJson | undefined {
  const list = blocks.filter(Boolean) as BlockJson[];
  for (let i = 0; i < list.length - 1; i++) {
    let last = list[i];
    while (last.next?.block) last = last.next.block;
    last.next = { block: list[i + 1] };
  }
  return list[0];
}

const body = (b: BlockJson | undefined) => (b ? { block: b } : undefined);

export const whenStart = (...blocks: BlockJson[]): BlockJson => ({
  type: "ea_when_start",
  x: 30,
  y: 30,
  next: body(seq(...blocks)),
});
export const show = (asset: string, state: string, pos: In, size: In = num(100)) =>
  stmt("ea_show", { ASSET: asset, STATE: state }, { POS: pos, SIZE: size });
export const setState = (asset: string, state: string, pos: In) =>
  stmt("ea_set_state", { ASSET: asset, STATE: state }, { POS: pos });
export const hide = (pos: In) => stmt("ea_hide", undefined, { POS: pos });
export const showAt = (asset: string, state: string, x: In, y: In, id: In, size: In = num(100)) =>
  stmt("ea_show_at", { ASSET: asset, STATE: state }, { X: x, Y: y, SIZE: size, ID: id });
export const setItemState = (id: In, state: string) => stmt("ea_set_item_state", { STATE: state }, { ID: id });
export const hideItem = (id: In) => stmt("ea_hide_item", undefined, { ID: id });
export const save = (name: string, value: In) => stmt("ea_save", undefined, { NAME: text(name), VALUE: value });
export const clear = () => stmt("ea_clear");
export const showText = (value: In, area: "top" | "middle" | "bottom", col: In = color("#1a1a2e")) =>
  stmt("ea_show_text", { AREA: area }, { TEXT: value, COLOR: col });
export const hideText = (area: "top" | "middle" | "bottom" | "all") => stmt("ea_hide_text", { AREA: area });
export const status = (value: In) => stmt("ea_status", undefined, { TEXT: value });
export const message = (value: In, button: In) => stmt("ea_message", undefined, { TEXT: value, BUTTON: button });
export const button = (label: In) => stmt("ea_button", undefined, { LABEL: label });
export const wait = (ms: In) => stmt("ea_wait", undefined, { MS: ms });
export const waitRandom = (min: In, max: In, tapEndsEarly: boolean) =>
  stmt("ea_wait_random", { EARLY: tapEndsEarly ? "TRUE" : "FALSE" }, { MIN: min, MAX: max });
export const waitTap = (target: In, timeoutMs: In = num(0)) =>
  stmt("ea_wait_tap", undefined, { TARGET: target, TIMEOUT: timeoutMs });
export const startTimer = () => stmt("ea_start_timer");
export const record = (label: In, rt: In, correct: In, early: In) =>
  stmt("ea_record", undefined, { LABEL: label, RT: rt, CORRECT: correct, EARLY: early });
export const questionnaire = () => stmt("ea_questionnaire");
export const end = () => stmt("ea_end");

export const repeat = (times: In, ...blocks: BlockJson[]): BlockJson => ({
  type: "controls_repeat_ext",
  inputs: { TIMES: input(times), ...(blocks.length && { DO: body(seq(...blocks)) }) },
});
export const repeatUntil = (cond: In, ...blocks: BlockJson[]): BlockJson => ({
  type: "controls_whileUntil",
  fields: { MODE: "UNTIL" },
  inputs: { BOOL: input(cond), ...(blocks.length && { DO: body(seq(...blocks)) }) },
});
// `variable` is from variables() below.
export const forEach = (
  variable: { id: string },
  list: In,
  order: "FORWARD" | "BACKWARD",
  ...blocks: BlockJson[]
): BlockJson => ({
  type: "ea_for_each",
  fields: { VAR: { id: variable.id }, ORDER: order },
  inputs: { LIST: input(list), ...(blocks.length && { DO: body(seq(...blocks)) }) },
});
export const stopRepeating = () => stmt("ea_break");
export const ifThen = (cond: In, ...then: BlockJson[]): BlockJson => ({
  type: "controls_if",
  inputs: { IF0: input(cond), ...(then.length && { DO0: body(seq(...then)) }) },
});
export const ifElse = (cond: In, then: BlockJson | undefined, otherwise: BlockJson | undefined): BlockJson => ({
  type: "controls_if",
  extraState: { hasElse: true },
  inputs: {
    IF0: input(cond),
    ...(then && { DO0: body(then) }),
    ...(otherwise && { ELSE: body(otherwise) }),
  },
});

// ── Variables ──────────────────────────────────────────
export function variables(...names: string[]) {
  const vars = names.map((name) => ({ name, id: `var_${name.replace(/\W+/g, "_")}` }));
  const id = (name: string) => vars.find((v) => v.name === name)!.id;
  return {
    list: vars,
    one: (name: string) => vars.find((v) => v.name === name)!,
    get: (name: string): BlockJson => ({ type: "variables_get", fields: { VAR: { id: id(name) } } }),
    set: (name: string, value: In) => stmt("variables_set", { VAR: { id: id(name) } }, { VALUE: value }),
    change: (name: string, by: In) => stmt("math_change", { VAR: { id: id(name) } }, { DELTA: by }),
  };
}

// ── Functions ──────────────────────────────────────────
// A function's inputs are workspace variables (from variables() above), read
// in its body with get(). Definitions get no position: the editor lays out
// unpositioned blocks in a column beside the main ones.
export const defineFunction = (
  name: string,
  inputs: { name: string; id: string }[],
  ...blocks: BlockJson[]
): BlockJson => ({
  type: DEFINE,
  fields: { NAME: name },
  ...(inputs.length && { extraState: { params: inputs.map((v) => ({ name: v.name, id: v.id })) } }),
  ...(blocks.length && { inputs: { STACK: { block: seq(...blocks) } } }),
});

// A comment on a block (the "?" bubble in the editor), e.g. what a function
// does. Comments are only for people reading the blocks.
export const withComment = (text: string, block: BlockJson): BlockJson => ({
  ...block,
  icons: { comment: { text, pinned: false, width: 260, height: 90 } },
});

// args: [input name, value] in the definition's input order.
export const callFunction = (name: string, ...args: [string, In][]): BlockJson => ({
  type: CALL,
  extraState: { name, ...(args.length && { params: args.map((a) => a[0]) }) },
  ...(args.length && {
    inputs: args.reduce((o: any, [, value], i) => ((o[`ARG${i}`] = input(value)), o), {}),
  }),
});

// Wraps top-level blocks as a workspace, giving every block a unique id.
export function workspace(
  prefix: string,
  top: BlockJson[],
  vars: { name: string; id: string }[] = [],
): BlocklyWorkspace {
  let n = 0;
  const visit = (b: BlockJson | undefined) => {
    if (!b) return;
    b.id = b.id ?? `${prefix}_${++n}`;
    Object.values(b.inputs ?? {}).forEach((i) => {
      visit(i.shadow);
      visit(i.block);
    });
    visit(b.next?.block);
  };
  top.forEach(visit);
  return { blocks: { languageVersion: 0, blocks: top }, variables: vars };
}
