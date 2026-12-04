# EditorActivity

An activity built entirely from a **definition** that clinicians author in the
dashboard (Activity → `lamp.dcog` → *Activity design*). Templates bundled here
are starting points: Reaction Time (SimpleRT) and Spatial Span (BoxGame).

A definition (stored as the activity's `settings`) has three parts:

| Part | What it is | Edited in the dashboard with |
|------|------------|------------------------------|
| **Assets** | Things on screen. Each has named **states** drawn from shapes (rectangle, circle, triangle, line, text) or an uploaded image/SVG. | Shape canvas + property panel |
| **Settings** | Values to tune: text, numbers (with min/max), on/off, colors. | Settings list |
| **Behavior** | Scratch-style blocks (Blockly). Saved as Blockly's JSON; this activity interprets it directly. | Block workspace |

### Functions

The block editor has a Functions category: "define" groups blocks under a
name (the gear adds inputs), and a call block runs them. Functions exist only
in the editor. The definition stores two copies of the blocks:

- `editorBehavior`: as edited, with functions. Only the editor reads it.
- `behavior`: every call replaced by a copy of the function's blocks, with each
  input set as a variable just before them. This is what the activity plays,
  so the runner never sees a function block.

`src/engine/functions.ts` does the inlining (the dashboard has a copy). A
function that calls itself, directly or through another function, is an error.

### Items

Everything on the stage is an **item** with a name (id). "show … at x _ y _ as
item _" places an asset anywhere (the stage is 400 × 600, 0,0 top left) under a
name, and "change item", "hide item", "wait for a tap on" and "tapped item" use
that name. Names can be numbers: Spatial Span's boxes are items 1–16, so a
sequence is just a list of numbers. The older named-position blocks still
work; an asset shown "at center" is the item `center`. "wait for a tap on" also
takes a list of item names (tap any of them).

With no definition saved, the activity plays the default template.

## Layout

```
src/engine/types.ts     definition format (copied in the dashboard: EditorActivity/types.ts)
src/engine/runner.ts    plays the behavior blocks; lists every block type it understands
src/engine/results.ts   results payload (per-label RT stats + legacy score fields)
src/engine/functions.ts inlines functions (copied in the dashboard: EditorActivity/functions.ts)
src/templates/          templates (simpleRt.ts, spatialSpan.ts), written with the helpers in blocks.ts
src/components/Board.tsx  stage, text areas, buttons, messages, questionnaire
src/index.tsx           launch + the dashboard editor protocol (describe / preview)
```

The dashboard side lives in
`DriveAssist-LAMP-dashboard/src/components/Researcher/ActivityList/EditorActivity/`.

## Adding a template

Write it in `src/templates/` (see `simpleRt.ts`, which uses `defineFunction` /
`callFunction`; set `behavior` to `inlineFunctions(editorBehavior).behavior`)
and add it to `TEMPLATES` in
`src/templates/index.ts`. The dashboard lists the templates this build reports, so
no dashboard change is needed.

## Adding a block

1. Interpret it in `src/engine/runner.ts` (`exec` for statements, `eval` for values).
2. Define it and add it to the toolbox in the dashboard's `EditorActivity/blocks.ts`.
3. Add it to `KNOWN_BLOCKS` (and `REQUIRED_INPUTS` if it has slots) in the dashboard's `EditorActivity/validation.ts`.

## Results

Each **record a trial** block adds a temporal slice. `static_data` summarises
trials per name: for a trial named `simple` you get `simple_mean_rt`,
`simple_median_rt`, `simple_sd_rt`, `simple_correct_count`, `simple_error_count`,
`simple_early_count` and `simple_trial_count`. It also has the overall and legacy
fields (`score`, `correct_answers`, …), plus `template`, `definition_hash` and the
setting values, so you can tell which version of an activity produced a result.

A **save result** block writes its own `static_data` value (the name is
lowercased with spaces as `_`). Saved values are written after the summaries,
so they can replace `score`, `correct_answers` etc. with the activity's own
measure; Spatial Span saves BoxGame's fields this way (`max_span`,
`total_score`, `levels_completed`, `score`, `point`, …) and records each tap as
a trial named `tap`.

## Develop and test

```bash
npm install --legacy-peer-deps
CI=true npx react-scripts test --watchAll=false   # plays both templates headlessly
npm run build && ../compress_activity.sh         # single-file dist.html / dist.html.b64
```

To try a build in a local dashboard before publishing it, serve `dist.html` and, in
the dashboard's browser console, run:

```js
localStorage.setItem("activityOverride:lamp.dcog", "http://localhost:5000/dist.html")
```

This only takes effect in development builds. To go back, run
`localStorage.removeItem("activityOverride:lamp.dcog")`.

## Deploying

Participants and the editor preview load whatever the server has for `lamp.dcog`.
That is either the ActivitySpec's `executable` (data, not server code: set it to the
base64 build), or the LAMP-activities `dist/out/d-cog.html.b64` fallback.
