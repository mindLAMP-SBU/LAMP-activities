import React from "react";
import { Button, Modal } from "react-bootstrap";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faMinus, faPlus } from "@fortawesome/free-solid-svg-icons";
import i18n from "../i18n";
import { STEERING_LEVELS } from "../game/steering";

interface Props {
  onResume(): void;
  /** Index into STEERING_LEVELS. */
  steeringLevel: number;
  onSteeringLevelChange(level: number): void;
}

/** Shown over the game while it is paused. */
export const PauseMenu: React.FC<Props> = ({ onResume, steeringLevel, onSteeringLevelChange }) => (
  <Modal
    show={true}
    animation={false}
    size="lg"
    aria-labelledby="contained-modal-title-vcenter"
    centered={true}
    backdrop="static"
    keyboard={false}
  >
    <Modal.Header className="instruction-modal-header">
      <Modal.Title className="instruction-modal-title">
        {i18n.t("PAUSED")}
      </Modal.Title>
    </Modal.Header>
    <Modal.Body className="instruction-modal-body">
      <div className="pause-setting-label">{i18n.t("STEERING")}</div>
      <div className="pause-stepper">
        <Button
          className="pause-stepper-btn"
          aria-label={i18n.t("LESS_SENSITIVE")}
          disabled={steeringLevel <= 0}
          onClick={() => onSteeringLevelChange(steeringLevel - 1)}
        >
          <FontAwesomeIcon icon={faMinus} />
        </Button>
        <div className="pause-stepper-value" aria-live="polite">
          {i18n.t(STEERING_LEVELS[steeringLevel].key)}
        </div>
        <Button
          className="pause-stepper-btn"
          aria-label={i18n.t("MORE_SENSITIVE")}
          disabled={steeringLevel >= STEERING_LEVELS.length - 1}
          onClick={() => onSteeringLevelChange(steeringLevel + 1)}
        >
          <FontAwesomeIcon icon={faPlus} />
        </Button>
      </div>
    </Modal.Body>
    <Modal.Footer className="instruction-modal-footer">
      <Button className="instruction-modal-btn" onClick={onResume}>
        {i18n.t("RESUME")}
      </Button>
    </Modal.Footer>
  </Modal>
);
