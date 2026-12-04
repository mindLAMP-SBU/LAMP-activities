// Simple & Choice Reaction Time, rebuilt from blocks. Plays like the SimpleRT
// activity: a traffic light waits on green, turns yellow after a random delay,
// and the participant taps as fast as they can; red shows the feedback. A
// second part puts a light on each side and the participant taps the side that
// turned yellow.
import { ActivityDefinition, Asset, AssetState, Shape } from "../engine/types";
import * as B from "./blocks";
import { inlineFunctions } from "../engine/functions";

const HOUSING = "#2b2f36";
const OFF = "#3a3f47";
const LAMPS = { red: "#e74c3c", yellow: "#f5c518", green: "#27AE60" };

const lamp = (id: string, y: number, on: string | null): Shape[] => [
  ...(on
    ? [
        {
          id: `${id}_glow`,
          kind: "ellipse" as const,
          x: 14,
          y: y - 10,
          w: 92,
          h: 92,
          fill: on,
          stroke: "none",
          strokeWidth: 0,
          opacity: 0.35,
        },
      ]
    : []),
  { id, kind: "ellipse", x: 24, y, w: 72, h: 72, fill: on ?? OFF, stroke: "none", strokeWidth: 0 },
];

const lightState = (id: string, name: string, lit: keyof typeof LAMPS): AssetState => ({
  id,
  name,
  kind: "shapes",
  shapes: [
    {
      id: "housing",
      kind: "rect",
      x: 8,
      y: 0,
      w: 104,
      h: 300,
      radius: 28,
      fill: HOUSING,
      stroke: "none",
      strokeWidth: 0,
    },
    ...lamp("lamp_red", 22, lit === "red" ? LAMPS.red : null),
    ...lamp("lamp_yellow", 114, lit === "yellow" ? LAMPS.yellow : null),
    ...lamp("lamp_green", 206, lit === "green" ? LAMPS.green : null),
  ],
});

const trafficLight: Asset = {
  id: "traffic_light",
  name: "Traffic light",
  width: 120,
  height: 300,
  states: [
    lightState("green", "Green", "green"),
    lightState("yellow", "Yellow", "yellow"),
    lightState("red", "Red", "red"),
  ],
};

const V = B.variables("reaction time", "target side", "trial name", "feedback color");

// The behavior is split into functions so each part reads on its own; the
// activity plays it with every call replaced by the function's blocks.
const F = {
  wait: "wait for the light to change",
  tooEarly: "tapped too early",
  showRt: "show the reaction time",
  simple: "simple trial",
  choice: "choice trial",
};

// Shown while waiting; a tap now is too early.
const waitForChange = B.defineFunction(
  F.wait,
  [],
  B.showText(B.setting("wait_text"), "bottom", B.color("#999999")),
  B.waitRandom(B.setting("min_delay_ms"), B.setting("max_delay_ms"), true),
  B.hideText("bottom"),
);

// Feedback for a tap that came before the light changed (or impossibly fast).
const tooEarly = B.defineFunction(
  F.tooEarly,
  [V.one("trial name")],
  B.record(V.get("trial name"), B.num(-1), B.bool(false), B.bool(true)),
  B.showText(B.setting("too_early_text"), "bottom", B.setting("error_color")),
);

const showRt = B.defineFunction(
  F.showRt,
  [V.one("feedback color")],
  B.ifThen(
    B.setting("show_rt"),
    B.showText(B.join(V.get("reaction time"), B.text(" ms")), "bottom", V.get("feedback color")),
  ),
);

const callTooEarly = (name: string) => B.callFunction(F.tooEarly, ["trial name", B.text(name)]);
const callShowRt = (colorKey: string) => B.callFunction(F.showRt, ["feedback color", B.setting(colorKey)]);

const trialStatus = (part: string, trialsKey: string) =>
  B.status(B.join(B.text(`${part} · Trial `), B.repeatIndex(), B.text(" of "), B.setting(trialsKey)));

const simpleTrial = B.defineFunction(
  F.simple,
  [],
  trialStatus("Simple", "simple_trials"),
  B.hideText("all"),
  B.show("traffic_light", "green", B.position("center"), B.num(100)),
  B.callFunction(F.wait),
  B.ifElse(
    B.tappedEarly(),
    callTooEarly("simple"),
    B.seq(
      B.setState("traffic_light", "yellow", B.position("center")),
      B.startTimer(),
      B.waitTap(B.tapTarget("anywhere"), B.num(0)),
      V.set("reaction time", B.timer()),
      B.ifElse(
        B.compare("LT", V.get("reaction time"), B.setting("too_early_ms")),
        callTooEarly("simple"),
        B.seq(
          B.record(B.text("simple"), V.get("reaction time"), B.bool(true), B.bool(false)),
          callShowRt("correct_color"),
        ),
      ),
    ),
  ),
  B.setState("traffic_light", "red", B.position("center")),
  B.button(B.setting("next_label")),
);

const choiceTrial = B.defineFunction(
  F.choice,
  [],
  trialStatus("Choice", "choice_trials"),
  B.hideText("all"),
  V.set("target side", B.pickRandom(B.position("left"), B.position("right"))),
  B.show("traffic_light", "green", B.position("left"), B.num(70)),
  B.show("traffic_light", "green", B.position("right"), B.num(70)),
  B.callFunction(F.wait),
  B.ifElse(
    B.tappedEarly(),
    callTooEarly("choice"),
    B.seq(
      B.setState("traffic_light", "yellow", V.get("target side")),
      B.startTimer(),
      B.waitTap(B.tapTarget("anywhere"), B.num(0)),
      V.set("reaction time", B.timer()),
      B.ifElse(
        B.compare("LT", V.get("reaction time"), B.setting("too_early_ms")),
        callTooEarly("choice"),
        B.ifElse(
          B.compare("EQ", B.tappedSide(), V.get("target side")),
          B.seq(
            B.record(B.text("choice"), V.get("reaction time"), B.bool(true), B.bool(false)),
            callShowRt("correct_color"),
          ),
          B.seq(
            B.record(B.text("choice"), V.get("reaction time"), B.bool(false), B.bool(false)),
            callShowRt("error_color"),
          ),
        ),
      ),
    ),
  ),
  B.setState("traffic_light", "red", B.position("left")),
  B.setState("traffic_light", "red", B.position("right")),
  B.button(B.setting("next_label")),
);

const editorBehavior = B.workspace(
  "srt",
  [
    B.whenStart(
      B.message(B.setting("instructions"), B.text("Start")),
      B.repeat(B.setting("simple_trials"), B.callFunction(F.simple)),
      B.ifThen(
        B.compare("GT", B.setting("choice_trials"), B.num(0)),
        B.clear(),
        B.status(B.text("")),
        B.message(B.setting("choice_instructions"), B.text("Ready")),
        B.repeat(B.setting("choice_trials"), B.callFunction(F.choice)),
      ),
      B.clear(),
      B.status(B.text("")),
      B.ifThen(B.setting("show_questionnaire"), B.questionnaire()),
      B.end(),
    ),
    B.withComment(
      "One simple trial: a single light in the center. Waits, turns yellow, times the tap, shows the reaction time, then waits for Next.",
      simpleTrial,
    ),
    B.withComment(
      "One choice trial: a light on each side; one (picked at random) turns yellow. Tapping the other side counts as an error.",
      choiceTrial,
    ),
    B.withComment(
      "The random wait before the light changes. A tap now ends the wait and counts as too early.",
      waitForChange,
    ),
    B.withComment("Records a too-early trial (for the trial name given) and shows the too-early message.", tooEarly),
    B.withComment("Shows the reaction time in the given color, if the setting to show it is on.", showRt),
  ],
  V.list,
);

export const simpleRt: ActivityDefinition = {
  version: 1,
  template: "simple_rt",
  title: "Reaction Time",
  background: "#f8f9fb",
  assets: [trafficLight],
  settings: [
    {
      key: "instructions",
      label: "Instructions",
      type: "text",
      multiline: true,
      value:
        "A traffic light starts on green. The moment it turns yellow, tap as quickly as you can. In the first part, one light appears in the center. In the second part, there is a light on the left and on the right — tap the side that turns yellow.",
    },
    { key: "simple_trials", label: "Simple trials", type: "number", value: 20, min: 1, max: 100 },
    {
      key: "choice_trials",
      label: "Choice trials",
      type: "number",
      value: 20,
      min: 0,
      max: 100,
      help: "0 skips the choice part",
    },
    {
      key: "choice_instructions",
      label: "Choice instructions",
      type: "text",
      multiline: true,
      value:
        "Now there is a traffic light on each side. One of them will turn yellow — tap that side as quickly as you can.",
    },
    {
      key: "min_delay_ms",
      label: "Shortest wait (ms)",
      help: "before the light changes",
      type: "number",
      value: 1000,
      min: 500,
      max: 30000,
    },
    {
      key: "max_delay_ms",
      label: "Longest wait (ms)",
      help: "before the light changes",
      type: "number",
      value: 4000,
      min: 500,
      max: 30000,
    },
    {
      key: "too_early_ms",
      label: "Too-early cutoff (ms)",
      help: "faster taps count as too early",
      type: "number",
      value: 100,
      min: 0,
      max: 1000,
    },
    { key: "wait_text", label: "Waiting text", type: "text", value: "Wait for yellow..." },
    { key: "too_early_text", label: "Too early text", type: "text", value: "Too early!" },
    { key: "next_label", label: "Next button", type: "text", value: "Next" },
    { key: "show_rt", label: "Show the reaction time after each trial", type: "boolean", value: true },
    { key: "correct_color", label: "Correct feedback color", type: "color", value: "#27AE60" },
    { key: "error_color", label: "Error feedback color", type: "color", value: "#e74c3c" },
    { key: "show_questionnaire", label: "Ask the rating questions at the end", type: "boolean", value: true },
  ],
  behavior: inlineFunctions(editorBehavior).behavior,
  editorBehavior,
};
