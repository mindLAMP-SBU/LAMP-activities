import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Modal, Button } from "react-bootstrap";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faArrowRight, faRedo } from "@fortawesome/free-solid-svg-icons";
import { Questionnaire } from "./Questionnaire";
import { AssetStateView } from "./AssetView";
import { Runner, RunResult, UiState, emptyUi } from "../engine/runner";
import { buildPayload } from "../engine/results";
import { ActivityDefinition, STAGE_HEIGHT, STAGE_WIDTH, TEXT_AREAS } from "../engine/types";
import i18n from "../i18n";
import "./EditorActivity.css";

export type PreviewPhase = "running" | "finished" | "error";

interface Props {
  definition: ActivityDefinition;
  language: string;
  forward?: boolean;
  noBack?: boolean;
  // In the dashboard's editor preview: results aren't sent, and restart
  // replays in place instead of reloading the frame.
  preview?: boolean;
  onPreviewState?: (phase: PreviewPhase, warnings: string[], result?: any) => void;
}

// Keeps the stage at the definition's aspect ratio, as large as fits.
function useFittedStage() {
  const area = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    const fit = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const scale = Math.min(w / STAGE_WIDTH, h / STAGE_HEIGHT);
      setSize({
        width: Math.floor(STAGE_WIDTH * scale),
        height: Math.floor(STAGE_HEIGHT * scale),
      });
    };
    fit();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    ro?.observe(el);
    window.addEventListener("resize", fit);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);
  return { area, size };
}

const Board: React.FC<Props> = ({ definition, language, forward, noBack, preview, onPreviewState }) => {
  const [ui, setUi] = useState<UiState>(emptyUi());
  const [result, setResult] = useState<RunResult | null>(null);
  const [run, setRun] = useState(0);
  const runner = useRef<Runner | null>(null);
  const startedAt = useRef(Date.now());
  const sent = useRef(false);
  const { area, size } = useFittedStage();

  useEffect(() => {
    i18n.changeLanguage(language);
  }, [language]);

  const send = useCallback(
    (outcome: RunResult, nav?: "back" | "forward") => {
      if (sent.current) return;
      sent.current = true;
      const payload: any = buildPayload(definition, outcome, Date.now() - startedAt.current);
      if (nav) payload.temporal_slices.push({ type: "manual_exit", value: true });
      if (forward) payload.forward = nav !== "back";
      if (nav === "back") payload.clickBack = true;
      if (!nav) payload.done = true;
      if (preview) onPreviewState?.(outcome.ended === "error" ? "error" : "finished", outcome.warnings, payload);
      else parent.postMessage(JSON.stringify(payload), "*");
    },
    [definition, forward, preview, onPreviewState],
  );

  // (Re)start the behavior.
  useEffect(() => {
    sent.current = false;
    startedAt.current = Date.now();
    setResult(null);
    setUi(emptyUi());
    const r = new Runner(definition, setUi, (outcome) => {
      setResult(outcome);
      // Leave an error on screen in the editor preview; elsewhere the
      // participant still gets out with whatever was recorded.
      if (outcome.ended === "error" && preview) return send(outcome);
      setTimeout(() => send(outcome), outcome.ended === "error" ? 2500 : 1200);
    });
    runner.current = r;
    if (preview) onPreviewState?.("running", []);
    r.start();
    return () => r.stop();
  }, [definition, run]);

  const leave = (nav: "back" | "forward") => {
    const r = runner.current;
    r?.stop();
    send(r ? r.snapshot() : { ended: "end", records: [], warnings: [] }, nav);
  };

  const restart = () => {
    if (preview) setRun((n) => n + 1);
    else window.location.reload();
  };

  const tapAt = (e: React.PointerEvent, item: string | null) => {
    e.stopPropagation();
    const box = (e.currentTarget as Element).closest(".ea-area")?.getBoundingClientRect();
    const side = box && e.clientX < box.left + box.width / 2 ? "left" : "right";
    runner.current?.tap({ item, side });
  };

  const scale = size.width / STAGE_WIDTH;

  return (
    <div className="game-shell" style={{ background: definition.background || "#f8f9fb" }}>
      <div className="heading">
        {!noBack && (
          <nav className="back-link" onClick={() => leave("back")}>
            <FontAwesomeIcon icon={faArrowLeft} />
          </nav>
        )}
        {definition.title || "Activity"}
        {forward && (
          <nav className="home-link-forward" onClick={() => leave("forward")}>
            <FontAwesomeIcon icon={faArrowRight} />
          </nav>
        )}
        <nav className="home-link" onClick={restart}>
          <FontAwesomeIcon icon={faRedo} />
        </nav>
      </div>

      <div className="status-bar">{ui.status && <div className="level-badge">{ui.status}</div>}</div>

      <div className="ea-area" ref={area} onPointerDown={(e) => tapAt(e, null)}>
        <div className="ea-stage" style={{ width: size.width, height: size.height }}>
          <svg
            viewBox={`0 0 ${STAGE_WIDTH} ${STAGE_HEIGHT}`}
            width={size.width}
            height={size.height}
            role="img"
            aria-label="Activity stage"
          >
            {Object.keys(ui.items)
              .sort((a, b) => ui.items[a].order - ui.items[b].order)
              .map((id) => {
                const item = ui.items[id];
                const asset = definition.assets.find((a) => a.id === item.assetId);
                const state = asset?.states.find((s) => s.id === item.stateId);
                if (!asset || !state) return null;
                const s = item.size / 100;
                return (
                  <g
                    key={id}
                    className="ea-item"
                    transform={`translate(${item.x - (asset.width * s) / 2} ${item.y - (asset.height * s) / 2}) scale(${s})`}
                    onPointerDown={(e) => tapAt(e, id)}
                  >
                    {/* Transparent hit box so gaps between shapes still count as the asset. */}
                    <rect x={0} y={0} width={asset.width} height={asset.height} fill="transparent" />
                    <AssetStateView asset={asset} state={state} />
                  </g>
                );
              })}
          </svg>

          {TEXT_AREAS.map((areaName) => {
            const t = ui.texts[areaName];
            const showButton = areaName === "bottom" && ui.button;
            if (!t && !showButton) return null;
            return (
              <div
                key={areaName}
                className={`ea-text ea-text-${areaName}`}
                style={{ fontSize: Math.max(16, 30 * scale) }}
              >
                {t && t.text && <div style={{ color: t.color }}>{t.text}</div>}
                {showButton && (
                  <button
                    className="ea-btn"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => runner.current?.buttonPressed()}
                  >
                    {ui.button}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {result && (
          <div className="ea-overlay" onPointerDown={(e) => e.stopPropagation()}>
            {result.ended === "error" ? (
              <div className="ea-error">
                <strong>This activity stopped because of a problem.</strong>
                <div>{result.error}</div>
              </div>
            ) : (
              <div className="rt-overlay-text">Done</div>
            )}
          </div>
        )}
      </div>

      <Modal
        show={!!ui.message}
        animation={false}
        size="lg"
        centered={true}
        backdrop="static"
        onHide={() => runner.current?.messageClosed()}
      >
        <Modal.Header className="instruction-modal-header">
          <Modal.Title className="instruction-modal-title">{i18n.t("Instructions")}</Modal.Title>
        </Modal.Header>
        <Modal.Body className="instruction-modal-body">{ui.message?.text}</Modal.Body>
        <Modal.Footer className="instruction-modal-footer">
          <Button className="instruction-modal-btn" onClick={() => runner.current?.messageClosed()}>
            {ui.message?.button}
          </Button>
        </Modal.Footer>
      </Modal>

      {ui.questionnaire && (
        <Questionnaire
          show={true}
          language={language}
          setResponse={(response: any) => runner.current?.questionnaireSubmitted(response)}
        />
      )}
    </div>
  );
};

export default Board;
