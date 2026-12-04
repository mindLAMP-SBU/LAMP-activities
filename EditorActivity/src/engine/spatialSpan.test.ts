import { Runner, RunResult, UiState } from "./runner";
import { buildPayload } from "./results";
import { spatialSpan } from "../templates/spatialSpan";
import { ActivityDefinition } from "./types";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function withSettings(def: ActivityDefinition, values: { [key: string]: any }): ActivityDefinition {
  return { ...def, settings: def.settings.map((s) => (s.key in values ? { ...s, value: values[s.key] } : s)) };
}

const FAST = { light_ms: 5, gap_ms: 5, show_questionnaire: false };

// Plays like a participant who taps the box the activity expects next (the
// "check a tap" function's input), or a wrong box on the levels listed.
async function play(def: ActivityDefinition, wrongOnLevels: number[] = []) {
  let ui: UiState | null = null;
  let done: RunResult | null = null;
  const r = new Runner(def, (u) => (ui = u), (res) => (done = res));
  const vars = (r as any).vars;
  const expectedByLevel: { [level: number]: number[] } = {};
  const sequences: { [level: number]: number[] } = {};
  r.start();
  let seen: any = null;
  for (let guard = 0; !done && guard < 5000; guard++) {
    await sleep(2);
    const p = (r as any).pending;
    if (!p || p === seen) continue;
    seen = p;
    if (p.kind === "message") r.messageClosed();
    else if (p.kind === "tap") {
      const level = vars.var_level;
      const expected = vars.var_expected;
      sequences[level] = vars.var_sequence;
      (expectedByLevel[level] = expectedByLevel[level] ?? []).push(expected);
      const tap = wrongOnLevels.includes(level) ? (expected % 16) + 1 : expected;
      r.tap({ item: String(tap), side: "left" });
    }
  }
  return { result: done as unknown as RunResult, ui: ui as unknown as UiState, expectedByLevel, sequences };
}

test("Spatial Span draws a 4x4 grid of items with ids 1-16 over the board", async () => {
  const r = new Runner(spatialSpan, () => {}, () => {});
  r.start();
  await sleep(5);
  r.messageClosed();
  await sleep(20);
  const items = (r as any).ui.items;
  r.stop();
  expect(Object.keys(items).sort()).toEqual(
    ["board", ...Array.from({ length: 16 }, (_, i) => String(i + 1))].sort()
  );
  expect(items["1"]).toMatchObject({ assetId: "box", stateId: "off", x: 74, y: 154 });
  expect(items["16"]).toMatchObject({ x: 326, y: 406 });
  expect(items["7"]).toMatchObject({ x: 242, y: 238 });
  // The board is drawn first, so the boxes are on top of it.
  expect(items.board.order).toBeLessThan(items["1"].order);
});

test("Spatial Span: every level right grows the span and saves BoxGame's summary", async () => {
  const def = withSettings(spatialSpan, { ...FAST, starting_span: 2, max_levels: 3 });
  const { result, expectedByLevel, sequences } = await play(def);
  expect(result.error).toBeUndefined();
  expect(result.warnings).toEqual([]);
  expect(result.ended).toBe("end");
  expect(sequences[1]).toHaveLength(2);
  expect(sequences[2]).toHaveLength(3);
  expect(sequences[3]).toHaveLength(4);
  expect(new Set(sequences[3]).size).toBe(4);
  // Forward: the boxes are expected in the order they lit.
  [1, 2, 3].forEach((level) => expect(expectedByLevel[level]).toEqual(sequences[level]));
  expect(result.records).toHaveLength(9);
  expect(result.records.every((t) => t.label === "tap" && t.correct)).toBe(true);
  expect(result.saved).toEqual({
    mode: "forward",
    max_span: 4,
    total_score: 9,
    levels_completed: 3,
    total_levels: 3,
    starting_span: 2,
    correct_answers: 3,
    wrong_answers: 0,
    total_questions: 3,
    score: 100,
    point: 2,
  });
  const payload = buildPayload(def, result, 1000);
  expect(payload.static_data).toMatchObject({ score: 100, correct_answers: 3, total_questions: 3, max_span: 4 });
  expect(payload.static_data.tap_trial_count).toBe(9);
  expect(payload.temporal_slices).toHaveLength(9);
}, 30000);

test("Spatial Span backward: reverse order, and wrong levels in a row end it", async () => {
  const def = withSettings(spatialSpan, {
    ...FAST,
    reverse_tapping: true,
    starting_span: 3,
    max_levels: 6,
    max_failures: 2,
  });
  const { result, expectedByLevel, sequences } = await play(def, [2, 3]);
  expect(result.error).toBeUndefined();
  expect(result.warnings).toEqual([]);
  expect(expectedByLevel[1]).toEqual([...sequences[1]].reverse());
  // Level 1 right (span 3 → 4), levels 2 and 3 wrong: stops after level 3.
  expect(sequences[2]).toHaveLength(4);
  expect(sequences[3]).toHaveLength(4);
  expect(sequences[4]).toBeUndefined();
  expect(result.saved).toMatchObject({
    mode: "backward",
    max_span: 3,
    total_score: 3,
    levels_completed: 1,
    total_levels: 3,
    wrong_answers: 2,
    score: 33,
    point: 1,
  });
  expect(result.records.filter((t) => t.correct)).toHaveLength(3);
  expect(result.records.filter((t) => !t.correct)).toHaveLength(8);
}, 30000);
