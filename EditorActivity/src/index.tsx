import React from "react";
import "bootstrap/dist/css/bootstrap.min.css";
import { createRoot, Root } from "react-dom/client";
import Board, { PreviewPhase } from "./components/Board";
import { TEMPLATES, definitionFrom } from "./templates";
import { ActivityDefinition, DEFINITION_VERSION, POSITIONS } from "./engine/types";
import "./index.css";

// What this build tells the dashboard's editor about itself, in reply to the
// editor protocol's "describe" (see the dashboard's shared/ActivityEditorBridge).
const MANIFEST = {
  activity: "editor_activity",
  definitionVersion: DEFINITION_VERSION,
  positions: Object.keys(POSITIONS),
  templates: TEMPLATES,
};

let root: Root | null = null;
let previewRun = 0;
const launched: { key?: string; definition?: ActivityDefinition } = {};

const render = (node: React.ReactElement) => {
  if (!root) {
    const el = document.getElementById("root");
    if (!el) return;
    root = createRoot(el);
  }
  root.render(node);
};

const reply = (message: any) => parent.postMessage(JSON.stringify({ lamp_editor: message }), "*");

window.addEventListener(
  "message",
  (e: MessageEvent) => {
    const data = e.data;
    if (!data || typeof data !== "object") return;

    const editor = data.lamp_editor;
    if (editor) {
      if (editor.type === "describe") {
        reply({ type: "manifest", requestId: editor.requestId, protocol: 1, manifest: MANIFEST });
      } else if (editor.type === "preview") {
        const onPreviewState = (phase: PreviewPhase, warnings: string[], result?: any) =>
          reply({ type: "preview_state", phase, warnings, result });
        render(
          <Board
            key={++previewRun}
            definition={definitionFrom(editor.settings)}
            language={editor.configuration?.language ?? "en-US"}
            noBack={true}
            preview={true}
            onPreviewState={onPreviewState}
          />
        );
      }
      return;
    }

    if (!data.configuration && !data.activity && !data.settings) return;
    // The dashboard may send the same configuration more than once; keep the
    // same definition object so a repeat doesn't restart the activity.
    const settings = data.activity?.settings ?? data.settings;
    const key = JSON.stringify(settings ?? null);
    if (key !== launched.key) Object.assign(launched, { key, definition: definitionFrom(settings) });
    render(
      <Board
        definition={launched.definition!}
        language={data.configuration?.language ?? "en-US"}
        forward={data.forward ?? false}
        noBack={data.noBack ?? false}
      />
    );
  },
  false
);
