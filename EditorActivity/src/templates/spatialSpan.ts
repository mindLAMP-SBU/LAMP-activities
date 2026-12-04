// Spatial Span (Corsi blocks), rebuilt from blocks. Plays like the BoxGame
// activity: a 4×4 grid of boxes, a sequence of them lights up one at a time,
// and the participant taps them back in the same order (or in reverse, if the
// "backward" setting is on). Each level that's fully right adds a box to the
// next sequence; too many wrong levels in a row, or the last level, ends it.
//
// Every box is an item on the stage with the box's number (1–16) as its id,
// so the sequence is just a list of numbers. Each tap is recorded as a trial
// named "tap" (time since the previous tap, right or wrong); the BoxGame
// summary values (max_span, total_score, score, ...) are saved at the end.
import { ActivityDefinition, Asset, AssetState, Shape } from "../engine/types";
import * as B from "./blocks";
import { inlineFunctions } from "../engine/functions";

const COLORS = { off: "#e8ecf1", lit: "#359FFE", right: "#27ae60", wrong: "#e74c3c" };

const boxState = (id: string, name: string, fill: string, mark?: string): AssetState => ({
  id,
  name,
  kind: "shapes",
  shapes: [
    { id: "box", kind: "rect", x: 0, y: 0, w: 76, h: 76, radius: 10, fill, stroke: "none", strokeWidth: 0 },
    ...(mark
      ? [
          {
            id: "mark",
            kind: "text" as const,
            x: 0,
            y: 0,
            w: 76,
            h: 76,
            fill: "#ffffff",
            stroke: "none",
            strokeWidth: 0,
            text: mark,
            fontSize: 32,
          },
        ]
      : []),
  ] as Shape[],
});

const box: Asset = {
  id: "box",
  name: "Box",
  width: 76,
  height: 76,
  states: [
    boxState("off", "Off", COLORS.off),
    boxState("lit", "Lit", COLORS.lit),
    boxState("right", "Right", COLORS.right, "✓"),
    boxState("wrong", "Wrong", COLORS.wrong, "✗"),
  ],
};

const board: Asset = {
  id: "board",
  name: "Board",
  width: 344,
  height: 344,
  states: [
    {
      id: "plain",
      name: "Plain",
      kind: "shapes",
      shapes: [
        {
          id: "shadow",
          kind: "rect",
          x: 0,
          y: 3,
          w: 344,
          h: 344,
          radius: 16,
          fill: "#000000",
          stroke: "none",
          strokeWidth: 0,
          opacity: 0.06,
        },
        {
          id: "board",
          kind: "rect",
          x: 0,
          y: 0,
          w: 344,
          h: 344,
          radius: 16,
          fill: "#ffffff",
          stroke: "none",
          strokeWidth: 0,
        },
      ],
    },
  ],
};

// The board is centered at (200, 280); boxes are 76 wide with 8 between,
// so box n's center is 84 apart in a 4-wide grid starting at (74, 154).
const GRID = { x: 74, y: 154, step: 84 };

const V = B.variables(
  "span",
  "level",
  "failures",
  "boxes",
  "box",
  "sequence",
  "next box",
  "expected",
  "correct taps",
  "lit box",
  "now",
  "last tap time",
  "levels correct",
  "total score",
  "max span",
);

const F = {
  grid: "draw the grid",
  allOff: "turn every box off",
  showSequence: "show the sequence",
  taps: "tap the sequence",
  checkTap: "check a tap",
  level: "play a level",
  results: "save the results",
};

const less1 = (v: any) => B.math("MINUS", v, B.num(1));

const drawGrid = B.defineFunction(
  F.grid,
  [],
  B.showAt("board", "plain", B.num(200), B.num(280), B.text("board")),
  V.set("boxes", B.numbers(B.num(16), B.num(1), B.num(16), "ORDERED")),
  B.forEach(
    V.one("box"),
    V.get("boxes"),
    "FORWARD",
    B.showAt(
      "box",
      "off",
      B.math("ADD", B.num(GRID.x), B.math("MULTIPLY", B.num(GRID.step), B.mod(less1(V.get("box")), B.num(4)))),
      B.math(
        "ADD",
        B.num(GRID.y),
        B.math("MULTIPLY", B.num(GRID.step), B.round("ROUNDDOWN", B.math("DIVIDE", less1(V.get("box")), B.num(4)))),
      ),
      V.get("box"),
    ),
  ),
);

const allOff = B.defineFunction(
  F.allOff,
  [],
  B.forEach(V.one("box"), V.get("boxes"), "FORWARD", B.setItemState(V.get("box"), "off")),
);

const showSequence = B.defineFunction(
  F.showSequence,
  [],
  B.showText(B.text("Watch..."), "bottom", B.color("#999999")),
  B.wait(B.num(500)),
  B.forEach(
    V.one("box"),
    V.get("sequence"),
    "FORWARD",
    B.setItemState(V.get("box"), "lit"),
    B.wait(B.setting("light_ms")),
    B.setItemState(V.get("box"), "off"),
    B.wait(B.setting("gap_ms")),
  ),
  B.hideText("bottom"),
);

// One tap: the box tapped stays green or red until the next tap, so taps are
// never missed while feedback shows.
const checkTap = B.defineFunction(
  F.checkTap,
  [V.one("expected")],
  B.waitTap(V.get("boxes"), B.num(0)),
  V.set("now", B.timer()),
  B.ifThen(B.compare("NEQ", V.get("lit box"), B.num(0)), B.setItemState(V.get("lit box"), "off")),
  B.ifElse(
    B.compare("EQ", B.tappedItem(), V.get("expected")),
    B.seq(
      B.setItemState(B.tappedItem(), "right"),
      V.change("correct taps", B.num(1)),
      B.record(B.text("tap"), B.math("MINUS", V.get("now"), V.get("last tap time")), B.bool(true), B.bool(false)),
    ),
    B.seq(
      B.setItemState(B.tappedItem(), "wrong"),
      B.record(B.text("tap"), B.math("MINUS", V.get("now"), V.get("last tap time")), B.bool(false), B.bool(false)),
    ),
  ),
  V.set("lit box", B.tappedItem()),
  V.set("last tap time", V.get("now")),
);

const callCheck = () => B.callFunction(F.checkTap, ["expected", V.get("next box")]);

const tapSequence = B.defineFunction(
  F.taps,
  [],
  B.showText(B.text("Your turn"), "bottom", B.color("#999999")),
  V.set("correct taps", B.num(0)),
  V.set("lit box", B.num(0)),
  V.set("last tap time", B.num(0)),
  B.startTimer(),
  B.ifElse(
    B.setting("reverse_tapping"),
    B.forEach(V.one("next box"), V.get("sequence"), "BACKWARD", callCheck()),
    B.forEach(V.one("next box"), V.get("sequence"), "FORWARD", callCheck()),
  ),
  B.wait(B.num(400)),
  B.callFunction(F.allOff),
  B.hideText("bottom"),
);

const playLevel = B.defineFunction(
  F.level,
  [],
  B.status(
    B.join(
      B.text("Level "),
      V.get("level"),
      B.text(" of "),
      B.setting("max_levels"),
      B.text(" · "),
      V.get("span"),
      B.text(" boxes"),
    ),
  ),
  V.set("sequence", B.numbers(V.get("span"), B.num(1), B.num(16), "RANDOM")),
  B.callFunction(F.showSequence),
  B.callFunction(F.taps),
  B.ifElse(
    B.compare("EQ", V.get("correct taps"), V.get("span")),
    B.seq(
      B.showText(B.text("Correct!"), "top", B.color("#27AE60")),
      V.change("levels correct", B.num(1)),
      V.change("total score", V.get("span")),
      B.ifThen(B.compare("GT", V.get("span"), V.get("max span")), V.set("max span", V.get("span"))),
      B.ifThen(B.compare("LT", V.get("span"), B.num(16)), V.change("span", B.num(1))),
      V.set("failures", B.num(0)),
    ),
    B.seq(
      B.showText(B.join(V.get("correct taps"), B.text(" / "), V.get("span")), "top", B.color("#e74c3c")),
      V.change("failures", B.num(1)),
    ),
  ),
  B.wait(B.num(1000)),
  B.hideText("top"),
);

// The same summary BoxGame saves.
const saveResults = B.defineFunction(
  F.results,
  [],
  B.ifElse(B.setting("reverse_tapping"), B.save("mode", B.text("backward")), B.save("mode", B.text("forward"))),
  B.save("max_span", V.get("max span")),
  B.save("total_score", V.get("total score")),
  B.save("levels_completed", V.get("levels correct")),
  B.save("total_levels", V.get("level")),
  B.save("starting_span", B.setting("starting_span")),
  B.save("correct_answers", V.get("levels correct")),
  B.save("wrong_answers", B.math("MINUS", V.get("level"), V.get("levels correct"))),
  B.save("total_questions", V.get("level")),
  B.save(
    "score",
    B.round("ROUND", B.math("MULTIPLY", B.math("DIVIDE", V.get("levels correct"), V.get("level")), B.num(100))),
  ),
  B.ifElse(
    B.compare("EQ", V.get("levels correct"), V.get("level")),
    B.save("point", B.num(2)),
    B.save("point", B.num(1)),
  ),
);

const editorBehavior = B.workspace(
  "ss",
  [
    B.whenStart(
      B.ifElse(
        B.setting("reverse_tapping"),
        B.message(B.setting("backward_instructions"), B.text("Start")),
        B.message(B.setting("instructions"), B.text("Start")),
      ),
      B.callFunction(F.grid),
      V.set("span", B.setting("starting_span")),
      V.set("level", B.num(0)),
      V.set("failures", B.num(0)),
      V.set("levels correct", B.num(0)),
      V.set("total score", B.num(0)),
      V.set("max span", B.num(0)),
      B.repeatUntil(
        B.or(
          B.compare("GTE", V.get("failures"), B.setting("max_failures")),
          B.compare("GTE", V.get("level"), B.setting("max_levels")),
        ),
        V.change("level", B.num(1)),
        B.callFunction(F.level),
      ),
      B.clear(),
      B.status(B.text("")),
      B.showText(B.text("Game over"), "middle"),
      B.wait(B.num(2000)),
      B.hideText("all"),
      B.callFunction(F.results),
      B.ifThen(B.setting("show_questionnaire"), B.questionnaire()),
      B.end(),
    ),
    B.withComment(
      "One level: shows a random sequence of span boxes, lets the participant tap it back, then gives feedback. All right adds a box to the next level; otherwise it counts as a wrong level.",
      playLevel,
    ),
    B.withComment(
      "Lights the boxes of the sequence one at a time (setting: how long each is lit, and the gap).",
      showSequence,
    ),
    B.withComment(
      "Waits for one tap per box in the sequence, in order or in reverse (Backward setting), and counts the right ones.",
      tapSequence,
    ),
    B.withComment(
      "One tap: waits for a tap on any box, marks it right or wrong against the box expected, and records it as a trial (time since the previous tap).",
      checkTap,
    ),
    B.withComment(
      "Draws the board and the 16 boxes. Box n is item n, placed in a 4 × 4 grid using its row and column.",
      drawGrid,
    ),
    B.withComment("Sets every box back to Off.", allOff),
    B.withComment("Saves the same summary values as the BoxGame activity (max span, score, …).", saveResults),
  ],
  V.list,
);

export const spatialSpan: ActivityDefinition = {
  version: 1,
  template: "spatial_span",
  title: "Spatial Span",
  background: "#f8f9fb",
  assets: [board, box],
  settings: [
    {
      key: "instructions",
      label: "Instructions",
      type: "text",
      multiline: true,
      value: "Watch the boxes light up, then tap them in the same order. Each level adds one more box to the sequence.",
    },
    {
      key: "backward_instructions",
      label: "Instructions (backward)",
      help: "shown instead when tapping in reverse",
      type: "text",
      multiline: true,
      value:
        "Watch the boxes light up, then tap them in reverse order, starting with the last one. Each level adds one more box to the sequence.",
    },
    {
      key: "reverse_tapping",
      label: "Backward: tap the boxes in reverse order",
      type: "boolean",
      value: false,
    },
    { key: "starting_span", label: "Boxes in the first sequence", type: "number", value: 2, min: 1, max: 16 },
    { key: "max_levels", label: "Levels", type: "number", value: 5, min: 1, max: 30 },
    {
      key: "max_failures",
      label: "Wrong levels in a row that end it",
      type: "number",
      value: 2,
      min: 1,
      max: 30,
    },
    { key: "light_ms", label: "Each box lights for (ms)", type: "number", value: 800, min: 100, max: 5000 },
    { key: "gap_ms", label: "Gap between boxes (ms)", type: "number", value: 300, min: 0, max: 5000 },
    { key: "show_questionnaire", label: "Ask the rating questions at the end", type: "boolean", value: true },
  ],
  behavior: inlineFunctions(editorBehavior).behavior,
  editorBehavior,
};
