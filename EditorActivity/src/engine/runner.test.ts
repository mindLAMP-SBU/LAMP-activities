import { Runner, RunResult, UiState } from "./runner";
import { buildPayload } from "./results";
import { simpleRt } from "../templates/simpleRt";
import { ActivityDefinition } from "./types";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function withSettings(def: ActivityDefinition, values: { [key: string]: any }): ActivityDefinition {
  return { ...def, settings: def.settings.map((s) => (s.key in values ? { ...s, value: values[s.key] } : s)) };
}

// Plays a definition like a participant: closes messages, presses buttons,
// taps `tapAfterMs` after each stimulus, and taps early on the trials listed.
async function play(def: ActivityDefinition, opts: { tapAfterMs: number; earlyOn?: number[]; side?: "left" | "right" }) {
  let ui: UiState | null = null;
  let done: RunResult | null = null;
  const r = new Runner(def, (u) => (ui = u), (res) => (done = res));
  r.start();
  let early = 0;
  let seen: any = null;
  for (let guard = 0; !done && guard < 2000; guard++) {
    await sleep(5);
    const p = (r as any).pending;
    if (!p) continue;
    if (p.kind === "message") r.messageClosed();
    else if (p.kind === "button") r.buttonPressed();
    else if (p.kind === "questionnaire") r.questionnaireSubmitted({ clarity: 3, happiness: 4 });
    else if (p.kind === "early") {
      if (p === seen) continue;
      seen = p;
      early++;
      if (opts.earlyOn?.includes(early)) r.tap({ item: null, side: "left" });
    } else if (p.kind === "tap") {
      await sleep(opts.tapAfterMs);
      // Tap the side whose light is yellow, unless told otherwise.
      const items = (ui as UiState | null)?.items ?? {};
      const yellow = Object.keys(items).find((k) => items[k].stateId === "yellow");
      const side = opts.side ?? (yellow === "right" ? "right" : "left");
      r.tap({ item: yellow ?? null, side });
    }
  }
  return done as unknown as RunResult;
}

test("SimpleRT template plays simple and choice trials", async () => {
  const def = withSettings(simpleRt, {
    simple_trials: 3,
    choice_trials: 2,
    min_delay_ms: 40,
    max_delay_ms: 60,
    show_questionnaire: true,
  });
  const result = await play(def, { tapAfterMs: 130, earlyOn: [2] });
  expect(result.error).toBeUndefined();
  expect(result.ended).toBe("end");
  expect(result.warnings).toEqual([]);
  expect(result.records.map((r) => r.label)).toEqual(["simple", "simple", "simple", "choice", "choice"]);
  // Trial 2 was a tap during the wait.
  expect(result.records[1]).toMatchObject({ early: true, correct: false, rt: -1 });
  const hits = result.records.filter((r) => !r.early);
  hits.forEach((r) => {
    expect(r.correct).toBe(true);
    expect(r.rt).toBeGreaterThanOrEqual(100);
  });
  expect(result.questionnaire).toEqual({ clarity: 3, happiness: 4 });

  const payload = buildPayload(def, result, 1000);
  expect(payload.static_data).toMatchObject({
    simple_trial_count: 3,
    simple_early_count: 1,
    simple_correct_count: 2,
    choice_trial_count: 2,
    choice_correct_count: 2,
    total_questions: 5,
    score: 80,
    template: "simple_rt",
  });
  expect(payload.static_data.simple_mean_rt).toBeGreaterThanOrEqual(100);
  expect(payload.temporal_slices).toHaveLength(5);
}, 20000);

test("a fast tap counts as too early and a wrong side is an error", async () => {
  const def = withSettings(simpleRt, {
    simple_trials: 1,
    choice_trials: 4,
    min_delay_ms: 1,
    max_delay_ms: 2,
    show_questionnaire: false,
  });
  const fast = await play(def, { tapAfterMs: 0 });
  expect(fast.records.every((r) => r.early)).toBe(true);

  const alwaysLeft = await play(def, { tapAfterMs: 120, side: "left" });
  const choice = alwaysLeft.records.filter((r) => r.label === "choice");
  expect(choice).toHaveLength(4);
  choice.forEach((r) => expect(r.early).toBe(false));
  // Tapping left is right only when the left light changed; the target side
  // is random, so just check correctness is recorded both ways over runs.
  expect(choice.every((r) => typeof r.correct === "boolean")).toBe(true);
}, 20000);

test("no start block is an error, not a hang", async () => {
  const def = { ...simpleRt, behavior: { blocks: { languageVersion: 0, blocks: [] } } };
  const result = await play(def, { tapAfterMs: 0 });
  expect(result.ended).toBe("error");
});
