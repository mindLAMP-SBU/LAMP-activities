// Turns a run into the payload the dashboard saves (same envelope as every
// LAMP activity: duration, static_data, temporal_slices, done/forward/clickBack).
//
// Every "record trial" block adds one temporal slice. static_data summarises
// the trials per label (e.g. "simple", "choice"), as <label>_mean_rt etc., plus
// the legacy fields the dashboard's charts read (score, correct_answers, ...).
// "save result" blocks write their own static_data keys last, so an activity
// can replace any of those (e.g. score) with its own measure; only the fields
// that identify the activity (template, definition_*, settings) can't be.
import { ActivityDefinition } from "./types";
import { RunResult, TrialRecord } from "./runner";

const mean = (xs: number[]) => (xs.length ? Math.round(xs.reduce((s, v) => s + v, 0) / xs.length) : 0);

function median(xs: number[]) {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

function sd(xs: number[]) {
  if (xs.length < 2) return 0;
  const m = xs.reduce((s, v) => s + v, 0) / xs.length;
  return Math.round(Math.sqrt(xs.reduce((s, v) => s + (v - m) ** 2, 0) / (xs.length - 1)));
}

// A label as a static_data key prefix: "Choice RT" → "choice_rt".
export const labelKey = (label: string) =>
  label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "trial";

const isHit = (r: TrialRecord) => r.correct && !r.early && r.rt >= 0;

function summarise(records: TrialRecord[]) {
  const rts = records.filter(isHit).map((r) => r.rt);
  return {
    mean_rt: mean(rts),
    median_rt: median(rts),
    sd_rt: sd(rts),
    correct_count: records.filter(isHit).length,
    error_count: records.filter((r) => !r.correct && !r.early).length,
    early_count: records.filter((r) => r.early).length,
    trial_count: records.length,
  };
}

// A short, stable fingerprint of the definition, so results can be matched to
// the exact version of the activity that produced them.
export function definitionHash(def: ActivityDefinition): string {
  // What's played: editorBehavior is the same blocks, before inlining.
  const { editorBehavior, ...played } = def;
  const text = JSON.stringify(played);
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(16).padStart(8, "0");
}

export function buildPayload(def: ActivityDefinition, run: RunResult, durationMs: number) {
  const records = run.records;
  const static_data: any = {};

  const labels = Array.from(new Set(records.map((r) => r.label)));
  labels.forEach((label) => {
    const s = summarise(records.filter((r) => r.label === label));
    Object.keys(s).forEach((k) => (static_data[`${labelKey(label)}_${k}`] = (s as any)[k]));
  });

  const all = summarise(records);
  const score = records.length ? Math.round((all.correct_count / records.length) * 100) : 0;
  Object.assign(static_data, {
    overall_mean_rt: all.mean_rt,
    overall_median_rt: all.median_rt,
    overall_sd_rt: all.sd_rt,
    early_count: all.early_count,
    // Legacy fields read by the dashboard
    correct_answers: all.correct_count,
    wrong_answers: all.error_count + all.early_count,
    total_questions: records.length,
    score,
    point: score >= 80 ? 2 : 1,
    ...run.saved,
    // Which activity produced this
    template: def.template ?? null,
    definition_hash: definitionHash(def),
    definition_version: def.version,
    settings: (def.settings ?? []).reduce((o: any, s) => ((o[s.key] = s.value), o), {}),
    ...(run.questionnaire !== undefined && { questionnaire: run.questionnaire }),
    ...(run.error && { error: run.error }),
  });

  return {
    duration: durationMs,
    timestamp: Date.now(),
    static_data,
    temporal_slices: records.map((r, i) => ({
      item: i + 1,
      level: r.label,
      trial: r.trial,
      duration: r.rt,
      type: isHit(r),
      value: null,
      correct: r.correct,
      anticipation: r.early,
    })),
  };
}
