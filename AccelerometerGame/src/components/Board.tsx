import React, { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowLeft,
  faPause,
} from "@fortawesome/free-solid-svg-icons";
import { InstructionModal } from "./InstructionModal";
import { Questionnaire } from "./Questionnaire";
import { Summary } from "./Summary";
import { PauseMenu } from "./PauseMenu";
import useDeviceMotion, { MotionSample } from "../hooks/useDeviceMotion";
import i18n from "../i18n";
import "./Board.css";
import GameCanvas, { GameEvent, GameResult, MAX_TILT_DEG } from "./GameCanvas";
import { buildRounds } from "../game/rounds";
import { DEFAULT_STEERING_LEVEL, STEERING_LEVELS } from "../game/steering";
import useOrientationLock, { getScreenAngle, tryNativeLock } from "../hooks/useOrientationLock";


/** Largest gap between samples still treated as continuous motion, in ms. */
const MAX_STEP_MS = 250;

/** Smoothing factor for the gravity-based pitch (0..1, higher = more responsive). */
const PITCH_SMOOTHING = 0.15;
/** How long the phone's starting pitch is sampled to define "neutral", in ms. */
const PITCH_CALIBRATION_MS = 500;

/** If no real motion data arrives within this long after play starts, treat devicemotion as failed. */
const MOTION_TIMEOUT_MS = 1000;

/** Wrap an angle in degrees to [-180, 180). */
const wrap180 = (deg: number) => ((deg + 180) % 360 + 360) % 360 - 180;

/**
 * Integrate a rotation rate (deg/s) over dt (ms) into an angle in [-180, 180),
 * decaying toward 0 to counter gyro drift.
 */
const integrateAngle = (angle: number, rate: number, dt: number) => {
  let t = angle + (rate * dt) / 1000;
  t -= t * 0.5 * (dt / 1000);
  return ((t + 180) % 360 + 360) % 360 - 180;
};

// Activity-specific phases go between "playing" and "questionnaire".
type Phase = "instructions" | "playing" | "summary" | "questionnaire" | "done";

interface Props {
  data: any;
}

const Board: React.FC<Props> = ({ data }) => {
  const settings = useRef<any | null>(null);
  if (settings.current == null)
  {
    settings.current = data.activity?.settings ?? data.settings ?? {};
  }

  const language =
    settings.current.language ?? data.configuration?.language ?? data.language ?? "en-US";

  // Number of rounds in the game, and the rounds the gameplay loop plays through in order
  const roundCount: number = settings.current.rounds ?? 3;
  const rounds = useMemo(() => buildRounds(roundCount), [roundCount]);
  // TODO: temporary. Replace roundCount in settings with full round object. 

  // state
  const [phase, setPhase] = useState<Phase>("instructions");
  // True once devicemotion is known not to work this session (unsupported, denied, or no data)
  const [motionFailed, setMotionFailed] = useState(false);
  // True while the pause menu is open; the game stays mounted but frozen
  const [paused, setPaused] = useState(false);
  // Steering sensitivity chosen in the pause menu; lasts for this session only
  const [steeringLevel, setSteeringLevel] = useState(DEFAULT_STEERING_LEVEL);

  // refs
  const startedAtRef = useRef(0);
  const eventsRef = useRef<GameEvent[]>([]);
  const resultRef = useRef<GameResult | null>(null);
  const endedAtRef = useRef(0);
  // When the current pause began, and total time spent paused, in ms
  const pausedAtRef = useRef(0);
  const pausedMsRef = useRef(0);
  const theta = useRef(0);
  // Forward/back tilt in degrees relative to how the phone was held at start
  // (positive = tilted forward). Derived from gravity, so it doesn't drift.
  const pitch = useRef(0);
  const pitchCalibRef = useRef({
    filtered: null as number | null,
    neutral: null as number | null,
    startedAt: 0,
    sign: 1,
  });
  const lastSampleAtRef = useRef(0);
  const seenRef = useRef(0);
  const appliedRef = useRef(0);
  const lastDtRef = useRef(0);
  // Set once any sample carries real numbers in the fields the game uses
  const gotMotionRef = useRef(false);

  // Runs once when devicemotion has failed. For desktop testing
  const runFallback = () => {
    // replaces gyro control with mouse controls
    let mousePos = { x: 0, y: 0 };
    const center = { x: window.innerWidth/2, y: window.innerHeight/2}
    const handleMouseMove = (event: MouseEvent): void => {
      mousePos = {
        x: event.clientX,
        y: event.clientY
      };
      console.log(`Center offset -> X: ${mousePos.x - center.x}, Y: ${mousePos.y + center.y}`);

      let xAngle = -Math.atan2(mousePos.y - 2*center.y, mousePos.x - center.x) * (180 / Math.PI) -90;
      console.log(xAngle);

      theta.current = xAngle;

      // Vertical position sets speed: middle = normal, top = fastest, bottom = slowest
      const halfH = window.innerHeight / 2;
      const offset = (halfH - event.clientY) / halfH; // +1 at the top, -1 at the bottom
      pitch.current = Math.max(-1, Math.min(1, offset)) * MAX_TILT_DEG;
    };

    window.addEventListener('mousemove', handleMouseMove);
  };

  // Low-pass filter the gravity vector into a pitch angle, relative to the calibrated neutral
  const updatePitch = useCallback((s: MotionSample) => {
    const g = s.accelerationIncludingGravity;
    if (g.x === null || g.z === null) return;

    // In landscape the long (y) axis is horizontal, so forward/back tilt moves gravity between x and z
    const raw = (Math.atan2(g.x, g.z) * 180) / Math.PI;
    const c = pitchCalibRef.current;
    c.filtered = c.filtered === null ? raw : wrap180(c.filtered + wrap180(raw - c.filtered) * PITCH_SMOOTHING);

    if (c.neutral === null) {
      if (c.startedAt === 0) {
        c.startedAt = s.t;
        // Make "forward" mean the same thing on either landscape side
        c.sign = getScreenAngle() === 270 ? 1 : -1;
      }
      if (s.t - c.startedAt < PITCH_CALIBRATION_MS) return;
      c.neutral = c.filtered;
    }
    pitch.current = wrap180(c.filtered - c.neutral) * c.sign;
  }, []);

  // use rotation rate to update the angle theta (gamma), and gravity to update pitch
  const integrateRotation = useCallback((s: MotionSample) => {
    updatePitch(s);

    const gamma = s.rotationRate.gamma;
    if (
      !gotMotionRef.current &&
      (gamma !== null ||
        s.accelerationIncludingGravity.x !== null ||
        s.accelerationIncludingGravity.z !== null)
    ) {
      gotMotionRef.current = true;
    }
    const prevT = lastSampleAtRef.current;
    lastSampleAtRef.current = s.t;
    seenRef.current += 1;

    let dt = prevT > 0 ? s.t - prevT : s.interval !== null ? s.interval : 0;
    if (dt > MAX_STEP_MS) dt = 0;

    lastDtRef.current = dt;
    if (gamma === null || dt <= 0) return;
    appliedRef.current += 1;

    theta.current = integrateAngle(theta.current, gamma, dt);
  }, [updatePitch]);

  // Only listen while the readout is on screen.
  const motion = useDeviceMotion({
    enabled: phase === "playing",
    onSample: integrateRotation,
  });

  // Keep the view fixed to the device if the OS rotates the screen mid-game
  const orientationLock = useOrientationLock(phase === "playing");

  // Decide whether devicemotion has failed: unsupported, denied, or granted but silent
  useEffect(() => {
    if (phase !== "playing") return undefined;
    if (motion.permission === "unsupported" || motion.permission === "denied") {
      setMotionFailed(true);
      return undefined;
    }
    // "prompt": the iOS dialog is still open; re-run once permission resolves
    if (motion.permission !== "granted") return undefined;
    const id = window.setTimeout(() => {
      if (!gotMotionRef.current) setMotionFailed(true);
    }, MOTION_TIMEOUT_MS);
    return () => {
      window.clearTimeout(id);
    };
  }, [phase, motion.permission]);

  // Run the fallback once when devicemotion is found to be unavailable
  useEffect(() => {
    if (phase !== "playing" || !motionFailed) return;
    runFallback();
  }, [phase, motionFailed]);

  // localization
  useEffect(() => {
    i18n.changeLanguage(language);
  }, [language]);

  // send mindlamp request
  const post = useCallback((payload: any) => {
    parent.postMessage(
      JSON.stringify({ timestamp: new Date().getTime(), ...payload }),
      "*"
    );
  }, []);

  // iOS 13+ requires requestPermission() to be reached synchronously from a user gesture
  const handleInstructionClose = useCallback(() => {
    startedAtRef.current = Date.now();
    pitch.current = 0;
    eventsRef.current = [];
    resultRef.current = null;
    endedAtRef.current = 0;
    pausedMsRef.current = 0;
    setPaused(false);
    pitchCalibRef.current = { filtered: null, neutral: null, startedAt: 0, sign: 1 };
    gotMotionRef.current = false;
    setMotionFailed(false);
    motion.requestPermission();
    tryNativeLock();
    setPhase("playing");
  }, [motion.requestPermission]);

  // called when activity is done
  const finishActivity = useCallback(() => {
    setPhase("questionnaire");
  }, []);

  const handleGameEvent = useCallback((event: GameEvent) => {
    eventsRef.current.push(event);
  }, []);

  const handleGameOver = useCallback((result: GameResult) => {
    resultRef.current = result;
    endedAtRef.current = Date.now();
    setPaused(false);
    setPhase("summary");
  }, []);

  const handlePause = useCallback(() => {
    if (phase !== "playing" || paused) return;
    pausedAtRef.current = Date.now();
    setPaused(true);
  }, [phase, paused]);

  const handleResume = useCallback(() => {
    pausedMsRef.current += Date.now() - pausedAtRef.current;
    // The gyro keeps integrating while paused, so re-centre steering
    theta.current = 0;
    setPaused(false);
  }, []);

  // send results via mindlamp api
  const sendResults = useCallback(
    (questionnaire: any) => {
      const duration = startedAtRef.current
        ? Date.now() - startedAtRef.current - pausedMsRef.current
        : 0;

      const result = resultRef.current;
      const crashWith = result && result.reason !== "complete" ? result.reason : null;

      // One slice per gameplay event; duration is the time since the previous event
      let prevT = startedAtRef.current;
      const slices = eventsRef.current.map((e) => {
        // Winding rounds report lane-keeping: value = mean deviation (px), type = time off road
        const slice = {
          item: e.type,
          type: e.stats ? `off_road_ms:${Math.round(e.stats.offRoadMs)}` : e.detail ?? null,
          value: e.stats ? e.stats.meanDeviation : e.round,
          level: e.round,
          duration: prevT ? e.t - prevT : 0,
        };
        prevT = e.t;
        return slice;
      });

      setPhase("done");
      post({
        duration,
        done: true,
        static_data: {
          duration,
          rounds: roundCount,
          rounds_completed: result?.roundsCompleted ?? 0,
          passes: result?.passes ?? 0,
          winding: result?.winding ?? [],
          illegal_crossings: result?.violations ?? 0,
          risky_passes: result?.riskyPasses ?? 0,
          crashed: crashWith !== null,
          crash_with: crashWith,
          questionnaire,
        },
        temporal_slices: [
          ...slices,
          { item: "exit", type: "manual_exit", value: false, duration: 0 },
        ],
      });
    },
    [post, roundCount]
  );

  
  return (
    <div className="game-shell" style={orientationLock.style}>
      {/* Header */}
      <div className="heading">
        <span className="back-link" onClick={() => post({ clickBack: true })}>
          <FontAwesomeIcon icon={faArrowLeft} />
        </span>
        {i18n.t("GAME")}
        <span className="home-link" onClick={handlePause}>
          <FontAwesomeIcon icon={faPause} />
        </span>
      </div>

      {/* Instructions */}
      {phase === "instructions" && (
        <InstructionModal
          show={true}
          modalClose={handleInstructionClose}
          language={language}
        />
      )}

      {/* Playing — the activity's own UI goes here. */}
      {phase === "playing" && (
        // Tapping the game re-centres steering, clearing any accumulated gyro drift
        <div className="activity-area" onPointerDown={() => { theta.current = 0; }}>
          {orientationLock.size && (
            <GameCanvas
              rotation={theta}
              pitch={pitch}
              height={orientationLock.size.h - 52}
              width={orientationLock.size.w}
              rounds={rounds}
              warningText={i18n.t("WARNING_DOUBLE_YELLOW")}
              riskyPassText={i18n.t("WARNING_RISKY_PASS")}
              windingHintText={i18n.t("WINDING_HINT")}
              onEvent={handleGameEvent}
              onGameOver={handleGameOver}
              paused={paused}
              steeringMultiplier={STEERING_LEVELS[steeringLevel].multiplier}
            />
          )}
        </div>
      )}

      {/* Pause menu, outside .activity-area so its taps don't re-centre steering */}
      {phase === "playing" && paused && (
        <PauseMenu
          onResume={handleResume}
          steeringLevel={steeringLevel}
          onSteeringLevelChange={setSteeringLevel}
        />
      )}

      {/* Summary */}
      {phase === "summary" && resultRef.current && (
        <div className="activity-area">
          <Summary
            roundsCompleted={resultRef.current.roundsCompleted}
            rounds={roundCount}
            illegalCrossings={resultRef.current.violations}
            riskyPasses={resultRef.current.riskyPasses}
            durationMs={endedAtRef.current - startedAtRef.current - pausedMsRef.current}
            reason={resultRef.current.reason}
            onContinue={finishActivity}
          />
        </div>
      )}

      {/* Questionnaire */}
      {phase === "questionnaire" && (
        <div className="activity-area">
          <div className="activity-overlay-text">{i18n.t("GAME_OVER")}</div>
          <Questionnaire
            show={true}
            language={language}
            setResponse={sendResults}
          />
        </div>
      )}

      {/* Done */}
      {phase === "done" && (
        <div className="activity-area">
          <div className="activity-overlay-text">{i18n.t("GAME_OVER")}</div>
        </div>
      )}
    </div>
  );
};

export default Board;
