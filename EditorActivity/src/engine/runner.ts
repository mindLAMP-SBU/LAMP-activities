// Plays an activity definition's behavior: walks the Blockly JSON from the
// "when activity starts" block and drives the screen through onUi.
//
// Block types understood (the dashboard's toolbox offers exactly these):
//
// Everything shown on the stage is an "item" with an id. The named-position
// blocks use the position's name as the id ("center", "left", ...).
//
//   ea_when_start                          hat; the behavior starts here
//   ea_show         ASSET STATE  POS SIZE  show an asset at a named position (id = POS)
//   ea_show_at      ASSET STATE  X Y SIZE ID  show an asset centered at x,y as item ID
//                                          (replaces the item with that id; drawn on top)
//   ea_set_state    ASSET STATE  POS       change the state of the asset at POS
//   ea_set_item_state  STATE ID            change item ID to the state (matched by id,
//                                          else by name, within the item's asset)
//   ea_hide         POS                    remove what is at POS
//   ea_hide_item    ID                     remove item ID
//   ea_clear                               remove every asset and text
//   ea_show_text    TEXT AREA COLOR        text in the top / middle / bottom area
//   ea_hide_text    AREA                   (AREA "all" clears every area)
//   ea_status       TEXT                   the bar above the stage ("" hides it)
//   ea_message      TEXT BUTTON            pop-up message; waits for its button
//   ea_button       LABEL                  a button under the stage; waits for it
//   ea_wait         MS
//   ea_wait_random  MIN MAX EARLY          EARLY: a tap ends the wait ("tapped too early")
//   ea_wait_tap     TARGET TIMEOUT         TIMEOUT 0 waits forever. TARGET is a tap
//                                          target, an item id, or a list of item ids
//   ea_start_timer                         starts once the screen has been drawn
//   ea_record       LABEL RT CORRECT EARLY one trial for the results
//   ea_save         NAME VALUE             a value saved with the results (static_data)
//   ea_questionnaire                       the standard two-question rating
//   ea_end                                 finish now
//   ea_for_each     VAR LIST ORDER DO      ORDER "FORWARD" | "BACKWARD"
//   ea_break                               leave the innermost repeat / for each
//
//   reporters: ea_position ea_tap_target ea_color ea_setting ea_timer
//              ea_tapped_position ea_tapped_item ea_tapped_side ea_tapped_early
//              ea_timed_out ea_repeat_index ea_pick_random
//              ea_numbers COUNT FROM TO ORDER   COUNT different whole numbers, "RANDOM" | "ORDERED"
//              ea_list_item INDEX LIST          1 = first
//              ea_list_length LIST
//
//   Blockly built-ins: controls_repeat_ext controls_repeat controls_whileUntil
//     controls_if logic_compare logic_operation logic_negate logic_boolean
//     math_number math_arithmetic math_modulo math_round math_random_int text
//     text_join variables_get variables_set math_change

import { ActivityDefinition, BlockJson, POSITIONS, TEXT_AREAS } from "./types";

export interface StageItem {
  assetId: string;
  stateId: string;
  size: number; // percent of the asset's own size
  x: number; // center, in stage units
  y: number;
  order: number; // drawing order; later is on top
}

export interface UiState {
  items: { [id: string]: StageItem };
  texts: { [area: string]: { text: string; color: string } | undefined };
  status: string;
  message: { text: string; button: string } | null;
  button: string | null;
  questionnaire: boolean;
}

export interface Tap {
  item: string | null; // the id of the item tapped, or null for the background
  side: "left" | "right";
}

export interface TrialRecord {
  label: string;
  trial: number; // 1-indexed within its label
  rt: number;
  correct: boolean;
  early: boolean;
  timestamp: number;
}

export interface RunResult {
  ended: "end" | "complete" | "error";
  records: TrialRecord[];
  // From "save result" blocks, keyed as written into static_data.
  saved?: { [key: string]: any };
  questionnaire?: any;
  warnings: string[];
  error?: string;
}

const MAX_REPEAT = 10000;
const MAX_STEPS_WITHOUT_WAITING = 100000;

const MAX_LIST = 10000;

class Stopped extends Error {}
class Ended extends Error {}
class Break extends Error {}

// A save name as a static_data key: "Max span" → "max_span".
export const resultKey = (name: string) =>
  String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

type Pending =
  | { kind: "tap"; target: any; resolve: (tap: Tap) => void }
  | { kind: "early"; resolve: (tap: Tap) => void }
  | { kind: "message" | "button"; resolve: () => void }
  | { kind: "questionnaire"; resolve: (response: any) => void };

export const emptyUi = (): UiState => ({
  items: {},
  texts: {},
  status: "",
  message: null,
  button: null,
  questionnaire: false,
});

// Resolves after the browser has painted the current frame, so a timer
// started here measures from when the participant could see the change.
function afterPaint(): Promise<void> {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        resolve();
      }
    };
    // requestAnimationFrame is paused in hidden tabs; don't hang there.
    setTimeout(finish, 100);
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => requestAnimationFrame(finish));
    }
  });
}

const truthy = (v: any) => v === true || v === "TRUE" || v === "true" || (typeof v === "number" && v !== 0);
const num = (v: any, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};
const varId = (field: any): string => (typeof field === "string" ? field : (field?.id ?? field?.name ?? ""));

export class Runner {
  private ui: UiState = emptyUi();
  private pending: Pending | null = null;
  private stopped = false;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private settings: { [key: string]: any } = {};
  private vars: { [id: string]: any } = {};
  private loops: number[] = [];
  private timerStart: number | null = null;
  private lastTap: Tap | null = null;
  private tappedEarly = false;
  private timedOut = false;
  private records: TrialRecord[] = [];
  private saved: { [key: string]: any } = {};
  private drawn = 0;
  private questionnaire: any = undefined;
  private warnings = new Set<string>();
  private steps = 0;

  constructor(
    private def: ActivityDefinition,
    private onUi: (ui: UiState) => void,
    private onDone: (result: RunResult) => void,
  ) {
    (def.settings ?? []).forEach((s) => (this.settings[s.key] = s.value));
  }

  // ── Control from the screen ────────────────────────────

  start() {
    const roots = (this.def.behavior?.blocks?.blocks ?? []).filter((b) => b.type === "ea_when_start");
    if (roots.length === 0) {
      this.finish("error", 'The behavior has no "when activity starts" block.');
      return;
    }
    this.emit();
    this.run(roots[0].next?.block)
      .then(() => this.finish("complete"))
      .catch((e) => {
        if (e instanceof Stopped) return;
        if (e instanceof Ended) this.finish("end");
        else if (e instanceof Break)
          this.finish("error", 'A "stop repeating" block ran outside of any repeat or for-each block.');
        else this.finish("error", e?.message ?? String(e));
      });
  }

  stop() {
    this.stopped = true;
    this.timers.forEach((t) => clearTimeout(t));
    this.timers.clear();
    this.pending = null;
  }

  // Background and asset taps both come here.
  tap(tap: Tap) {
    const p = this.pending;
    if (!p) return;
    if (p.kind === "early") p.resolve(tap);
    else if (p.kind === "tap") {
      const target = p.target;
      const hit = Array.isArray(target)
        ? tap.item !== null && target.some((id) => String(id) === tap.item)
        : target === "anywhere" ||
          (target === "any_asset" && tap.item !== null) ||
          (target === "left_side" && tap.side === "left") ||
          (target === "right_side" && tap.side === "right") ||
          (tap.item !== null && String(target) === tap.item);
      if (hit) p.resolve(tap);
    }
  }

  messageClosed() {
    if (this.pending?.kind === "message") this.pending.resolve();
  }

  buttonPressed() {
    if (this.pending?.kind === "button") this.pending.resolve();
  }

  questionnaireSubmitted(response: any) {
    if (this.pending?.kind === "questionnaire") this.pending.resolve(response);
  }

  // What has been recorded so far, for when the participant leaves part-way.
  snapshot(): RunResult {
    return {
      ended: "end",
      records: this.records,
      saved: this.saved,
      questionnaire: this.questionnaire,
      warnings: Array.from(this.warnings),
    };
  }

  // ── Internals ──────────────────────────────────────────

  private finish(ended: RunResult["ended"], error?: string) {
    if (this.stopped) return;
    this.stopped = true;
    this.onDone({
      ended,
      records: this.records,
      saved: this.saved,
      questionnaire: this.questionnaire,
      warnings: Array.from(this.warnings),
      error,
    });
  }

  private warn(message: string) {
    if (!this.warnings.has(message)) {
      this.warnings.add(message);
      console.warn(`[EditorActivity] ${message}`);
    }
  }

  private emit() {
    this.onUi({
      ...this.ui,
      items: { ...this.ui.items },
      texts: { ...this.ui.texts },
    });
  }

  private check() {
    if (this.stopped) throw new Stopped();
  }

  private waited() {
    this.steps = 0;
    this.check();
  }

  private timeout(ms: number, fn: () => void) {
    const t = setTimeout(
      () => {
        this.timers.delete(t);
        fn();
      },
      Math.max(0, ms),
    );
    this.timers.add(t);
    return t;
  }

  private cancel(t: ReturnType<typeof setTimeout> | undefined) {
    if (t === undefined) return;
    clearTimeout(t);
    this.timers.delete(t);
  }

  private sleep(ms: number) {
    return new Promise<void>((resolve) => this.timeout(ms, resolve));
  }

  private async run(block: BlockJson | undefined) {
    for (let b = block; b; b = b.next?.block) await this.exec(b);
  }

  private input(b: BlockJson, name: string): BlockJson | undefined {
    const slot = b.inputs?.[name];
    return slot?.block ?? slot?.shadow;
  }

  private value(b: BlockJson, name: string): any {
    const inner = this.input(b, name);
    return inner ? this.eval(inner) : undefined;
  }

  private position(b: BlockJson, name: string): string | null {
    const pos = String(this.value(b, name) ?? "");
    if (POSITIONS[pos]) return pos;
    this.warn(`"${pos || "(empty)"}" is not a position on the stage.`);
    return null;
  }

  private asset(id: string) {
    const asset = (this.def.assets ?? []).find((a) => a.id === id);
    if (!asset) this.warn(`A block uses an asset that no longer exists.`);
    return asset;
  }

  // An item id from a value (numbers and text both work: 3 and "3" are the same item).
  private itemId(b: BlockJson, name: string): string | null {
    const v = this.value(b, name);
    const id = typeof v === "number" ? String(Math.round(v * 1e6) / 1e6) : String(v ?? "").trim();
    if (id) return id;
    this.warn("A block uses an empty item id.");
    return null;
  }

  private place(id: string, assetId: string, stateId: string, size: number, x: number, y: number) {
    this.ui.items[id] = { assetId, stateId, size, x, y, order: ++this.drawn };
    this.emit();
  }

  private sizeOf(b: BlockJson) {
    return Math.max(1, Math.min(1000, num(this.value(b, "SIZE"), 100)));
  }

  // A state of `asset` picked in a dropdown that lists every asset's states:
  // the same state, or failing that one with the same name.
  private stateLike(asset: { states: { id: string; name: string }[] }, stateId: string) {
    const exact = asset.states.find((s) => s.id === stateId);
    if (exact) return exact;
    const named = (this.def.assets ?? [])
      .flatMap((a) => a.states)
      .find((s) => s.id === stateId)
      ?.name?.trim()
      .toLowerCase();
    return named ? asset.states.find((s) => s.name.trim().toLowerCase() === named) : undefined;
  }

  private list(b: BlockJson, name: string): any[] {
    const v = this.value(b, name);
    if (Array.isArray(v)) return v;
    this.warn("A list block was given something that isn't a list.");
    return v === undefined || v === null || v === "" ? [] : [v];
  }

  // Runs a loop body; false means a "stop repeating" ran.
  private async loopBody(body: BlockJson | undefined): Promise<boolean> {
    try {
      await this.run(body);
      return true;
    } catch (e) {
      if (e instanceof Break) return false;
      throw e;
    }
  }

  private async exec(b: BlockJson): Promise<void> {
    this.check();
    if (++this.steps > MAX_STEPS_WITHOUT_WAITING)
      throw new Error("The behavior kept running without ever waiting. Check for a repeat block with no wait inside.");
    const f = b.fields ?? {};

    switch (b.type) {
      case "ea_when_start":
        return;

      case "ea_show": {
        const pos = this.position(b, "POS");
        const asset = this.asset(f.ASSET);
        if (!pos || !asset) return;
        const state = asset.states.find((s) => s.id === f.STATE) ?? asset.states[0];
        if (!state) return this.warn(`"${asset.name}" has no states to show.`);
        return this.place(pos, asset.id, state.id, this.sizeOf(b), POSITIONS[pos].x, POSITIONS[pos].y);
      }

      case "ea_show_at": {
        const id = this.itemId(b, "ID");
        const asset = this.asset(f.ASSET);
        if (!id || !asset) return;
        const state = asset.states.find((s) => s.id === f.STATE) ?? asset.states[0];
        if (!state) return this.warn(`"${asset.name}" has no states to show.`);
        return this.place(id, asset.id, state.id, this.sizeOf(b), num(this.value(b, "X")), num(this.value(b, "Y")));
      }

      case "ea_set_item_state": {
        const id = this.itemId(b, "ID");
        if (!id) return;
        const item = this.ui.items[id];
        if (!item) return this.warn(`There's no item "${id}" on the screen, so its state can't change.`);
        const asset = this.asset(item.assetId);
        if (!asset) return;
        const state = this.stateLike(asset, f.STATE);
        if (!state) return this.warn(`"${asset.name}" has no state like the one a "change item" block picks.`);
        this.ui.items[id] = { ...item, stateId: state.id };
        return this.emit();
      }

      case "ea_hide_item": {
        const id = this.itemId(b, "ID");
        if (!id) return;
        delete this.ui.items[id];
        return this.emit();
      }

      case "ea_set_state": {
        const pos = this.position(b, "POS");
        const asset = this.asset(f.ASSET);
        if (!pos || !asset) return;
        const item = this.ui.items[pos];
        if (!item || item.assetId !== asset.id)
          return this.warn(`"${asset.name}" isn't shown at ${POSITIONS[pos].label}, so its state can't change there.`);
        if (!asset.states.some((s) => s.id === f.STATE)) return this.warn(`"${asset.name}" has no such state.`);
        this.ui.items[pos] = { ...item, stateId: f.STATE };
        return this.emit();
      }

      case "ea_hide": {
        const pos = this.position(b, "POS");
        if (!pos) return;
        delete this.ui.items[pos];
        return this.emit();
      }

      case "ea_clear":
        this.ui.items = {};
        this.ui.texts = {};
        return this.emit();

      case "ea_show_text": {
        const area = TEXT_AREAS.includes(f.AREA) ? f.AREA : "middle";
        this.ui.texts[area] = {
          text: String(this.value(b, "TEXT") ?? ""),
          color: String(this.value(b, "COLOR") ?? "#1a1a2e"),
        };
        return this.emit();
      }

      case "ea_hide_text":
        if (f.AREA === "all") this.ui.texts = {};
        else delete this.ui.texts[f.AREA];
        return this.emit();

      case "ea_status":
        this.ui.status = String(this.value(b, "TEXT") ?? "");
        return this.emit();

      case "ea_message": {
        this.ui.message = {
          text: String(this.value(b, "TEXT") ?? ""),
          button: String(this.value(b, "BUTTON") ?? "") || "OK",
        };
        this.emit();
        await new Promise<void>((resolve) => (this.pending = { kind: "message", resolve }));
        this.pending = null;
        this.ui.message = null;
        this.emit();
        return this.waited();
      }

      case "ea_button": {
        this.ui.button = String(this.value(b, "LABEL") ?? "") || "Next";
        this.emit();
        await new Promise<void>((resolve) => (this.pending = { kind: "button", resolve }));
        this.pending = null;
        this.ui.button = null;
        this.emit();
        return this.waited();
      }

      case "ea_wait":
        await this.sleep(Math.min(600000, num(this.value(b, "MS"))));
        return this.waited();

      case "ea_wait_random": {
        let min = num(this.value(b, "MIN"));
        let max = num(this.value(b, "MAX"));
        if (min > max) [min, max] = [max, min];
        const ms = Math.min(600000, Math.round(min + Math.random() * (max - min)));
        this.tappedEarly = false;
        if (!truthy(f.EARLY)) {
          await this.sleep(ms);
          return this.waited();
        }
        await new Promise<void>((resolve) => {
          const t = this.timeout(ms, () => {
            this.pending = null;
            resolve();
          });
          this.pending = {
            kind: "early",
            resolve: (tap) => {
              this.cancel(t);
              this.pending = null;
              this.tappedEarly = true;
              this.lastTap = tap;
              resolve();
            },
          };
        });
        return this.waited();
      }

      case "ea_wait_tap": {
        const raw = this.value(b, "TARGET");
        const target = Array.isArray(raw) ? raw : String(raw ?? "anywhere");
        const limit = num(this.value(b, "TIMEOUT"));
        this.timedOut = false;
        this.lastTap = null;
        await new Promise<void>((resolve) => {
          const t =
            limit > 0
              ? this.timeout(limit, () => {
                  this.pending = null;
                  this.timedOut = true;
                  resolve();
                })
              : undefined;
          this.pending = {
            kind: "tap",
            target,
            resolve: (tap) => {
              this.cancel(t);
              this.pending = null;
              this.lastTap = tap;
              resolve();
            },
          };
        });
        return this.waited();
      }

      case "ea_start_timer":
        await afterPaint();
        this.timerStart = performance.now();
        return this.waited();

      case "ea_record": {
        const label = String(this.value(b, "LABEL") ?? "") || "trial";
        this.records.push({
          label,
          trial: this.records.filter((r) => r.label === label).length + 1,
          rt: Math.round(num(this.value(b, "RT"), -1)),
          correct: truthy(this.value(b, "CORRECT")),
          early: truthy(this.value(b, "EARLY")),
          timestamp: Date.now(),
        });
        return;
      }

      case "ea_save": {
        const key = resultKey(this.value(b, "NAME") ?? "");
        if (!key) return this.warn('A "save result" block has no name.');
        const v = this.value(b, "VALUE");
        this.saved[key] = v === undefined ? null : v;
        return;
      }

      case "ea_questionnaire": {
        this.ui.questionnaire = true;
        this.emit();
        this.questionnaire = await new Promise<any>((resolve) => (this.pending = { kind: "questionnaire", resolve }));
        this.pending = null;
        this.ui.questionnaire = false;
        this.emit();
        return this.waited();
      }

      case "ea_end":
        throw new Ended();

      case "variables_set":
        this.vars[varId(f.VAR)] = this.value(b, "VALUE");
        return;

      case "math_change": {
        const id = varId(f.VAR);
        this.vars[id] = num(this.vars[id]) + num(this.value(b, "DELTA"));
        return;
      }

      case "controls_repeat_ext":
      case "controls_repeat": {
        const raw = b.type === "controls_repeat" ? f.TIMES : this.value(b, "TIMES");
        const times = Math.max(0, Math.min(MAX_REPEAT, Math.floor(num(raw))));
        const body = this.input(b, "DO");
        this.loops.push(0);
        try {
          for (let i = 0; i < times; i++) {
            this.loops[this.loops.length - 1] = i + 1;
            if (!(await this.loopBody(body))) break;
          }
        } finally {
          this.loops.pop();
        }
        return;
      }

      case "controls_whileUntil": {
        const until = f.MODE === "UNTIL";
        const body = this.input(b, "DO");
        this.loops.push(0);
        try {
          for (let i = 1; truthy(this.value(b, "BOOL")) !== until; i++) {
            this.loops[this.loops.length - 1] = i;
            if (!(await this.loopBody(body))) break;
          }
        } finally {
          this.loops.pop();
        }
        return;
      }

      case "ea_for_each": {
        const items = this.list(b, "LIST").slice(0, MAX_REPEAT);
        if (f.ORDER === "BACKWARD") items.reverse();
        const id = varId(f.VAR);
        const body = this.input(b, "DO");
        this.loops.push(0);
        try {
          for (let i = 0; i < items.length; i++) {
            this.loops[this.loops.length - 1] = i + 1;
            this.vars[id] = items[i];
            if (!(await this.loopBody(body))) break;
          }
        } finally {
          this.loops.pop();
        }
        return;
      }

      case "ea_break":
        throw new Break();

      case "controls_if": {
        // Empty inputs are left out of the JSON, so count branches from extraState.
        const branches = 1 + Math.max(0, num(b.extraState?.elseIfCount));
        for (let i = 0; i < branches; i++) {
          if (truthy(this.value(b, `IF${i}`))) return this.run(this.input(b, `DO${i}`));
        }
        return this.run(this.input(b, "ELSE"));
      }

      default:
        return this.warn(`Skipped an unknown block "${b.type}".`);
    }
  }

  private eval(b: BlockJson): any {
    const f = b.fields ?? {};
    switch (b.type) {
      case "math_number":
        return num(f.NUM);
      case "text":
        return String(f.TEXT ?? "");
      case "logic_boolean":
        return f.BOOL === "TRUE";
      case "ea_position":
        return f.POS;
      case "ea_tap_target":
        return f.TARGET;
      case "ea_color":
        return f.COLOR;
      case "ea_setting":
        if (!(f.KEY in this.settings)) this.warn(`A block reads a setting that no longer exists.`);
        return this.settings[f.KEY];
      case "ea_timer":
        return this.timerStart === null ? 0 : Math.round(performance.now() - this.timerStart);
      case "ea_tapped_position":
      case "ea_tapped_item":
        return this.lastTap?.item ?? "none";
      case "ea_numbers": {
        let lo = Math.ceil(num(this.value(b, "FROM")));
        let hi = Math.floor(num(this.value(b, "TO")));
        if (lo > hi) [lo, hi] = [hi, lo];
        const all: number[] = [];
        for (let n = lo; n <= hi && all.length < MAX_LIST; n++) all.push(n);
        if (f.ORDER !== "ORDERED")
          for (let i = all.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [all[i], all[j]] = [all[j], all[i]];
          }
        const count = Math.floor(num(this.value(b, "COUNT")));
        if (count > all.length)
          this.warn(`Asked for ${count} different numbers from ${lo} to ${hi}; there are only ${all.length}.`);
        return all.slice(0, Math.max(0, count));
      }
      case "ea_list_item": {
        const list = this.list(b, "LIST");
        const i = Math.floor(num(this.value(b, "INDEX")));
        if (i < 1 || i > list.length) {
          this.warn(`Asked for item ${i} of a list of ${list.length}.`);
          return 0;
        }
        return list[i - 1];
      }
      case "ea_list_length":
        return this.list(b, "LIST").length;
      case "math_modulo": {
        const a = num(this.value(b, "DIVIDEND"));
        const d = num(this.value(b, "DIVISOR"));
        // Always 0..d-1 for a positive d, like Scratch's "mod".
        return d === 0 ? 0 : ((a % d) + d) % d;
      }
      case "math_round": {
        const v = num(this.value(b, "NUM"));
        return f.OP === "ROUNDUP" ? Math.ceil(v) : f.OP === "ROUNDDOWN" ? Math.floor(v) : Math.round(v);
      }
      case "ea_tapped_side":
        return this.lastTap?.side ?? "none";
      case "ea_tapped_early":
        return this.tappedEarly;
      case "ea_timed_out":
        return this.timedOut;
      case "ea_repeat_index":
        return this.loops.length ? this.loops[this.loops.length - 1] : 0;
      case "ea_pick_random":
        return Math.random() < 0.5 ? this.value(b, "A") : this.value(b, "B");
      case "variables_get": {
        const v = this.vars[varId(f.VAR)];
        return v === undefined ? 0 : v;
      }
      case "logic_compare": {
        const a = this.value(b, "A");
        const c = this.value(b, "B");
        const numeric = a !== "" && c !== "" && Number.isFinite(Number(a)) && Number.isFinite(Number(c));
        const x: any = numeric ? Number(a) : String(a ?? "");
        const y: any = numeric ? Number(c) : String(c ?? "");
        switch (f.OP) {
          case "EQ":
            return x === y;
          case "NEQ":
            return x !== y;
          case "LT":
            return x < y;
          case "LTE":
            return x <= y;
          case "GT":
            return x > y;
          case "GTE":
            return x >= y;
        }
        return false;
      }
      case "logic_operation":
        return f.OP === "OR"
          ? truthy(this.value(b, "A")) || truthy(this.value(b, "B"))
          : truthy(this.value(b, "A")) && truthy(this.value(b, "B"));
      case "logic_negate":
        return !truthy(this.value(b, "BOOL"));
      case "math_arithmetic": {
        const a = num(this.value(b, "A"));
        const c = num(this.value(b, "B"));
        switch (f.OP) {
          case "ADD":
            return a + c;
          case "MINUS":
            return a - c;
          case "MULTIPLY":
            return a * c;
          case "DIVIDE":
            return c === 0 ? 0 : a / c;
          case "POWER":
            return Math.pow(a, c);
        }
        return 0;
      }
      case "math_random_int": {
        let lo = Math.ceil(num(this.value(b, "FROM")));
        let hi = Math.floor(num(this.value(b, "TO")));
        if (lo > hi) [lo, hi] = [hi, lo];
        return lo + Math.floor(Math.random() * (hi - lo + 1));
      }
      case "text_join": {
        const count = num(b.extraState?.itemCount, Object.keys(b.inputs ?? {}).length);
        let out = "";
        for (let i = 0; i < count; i++) {
          const v = this.value(b, `ADD${i}`);
          out += v === undefined || v === null ? "" : String(v);
        }
        return out;
      }
      default:
        this.warn(`Skipped an unknown block "${b.type}".`);
        return undefined;
    }
  }
}
