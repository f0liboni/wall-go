import React from 'react';
import { Translations } from '../utils/i18n';

interface RulesModalProps {
  t: Translations;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ t, onClose }) => {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card modal-rules"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="rules-modal-title"
      >
        <div className="modal-header">
          <div>
            <h2 id="rules-modal-title">{t.rulesTitle}</h2>
            <p className="modal-subtitle">{t.rulesSubtitle}</p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label={t.close}
          >
            ✕
          </button>
        </div>

        <div className="rules-body">
          <div className="rule-block">
            <span className="rule-num">01</span>
            <div>
              <h3>{t.rulesGoalTitle}</h3>
              <p>{t.rulesGoalBody}</p>
            </div>
          </div>

          <div className="rule-block">
            <span className="rule-num">02</span>
            <div>
              <h3>{t.rulesSetupTitle}</h3>
              <p>
                {t.rulesSetupBody1}
                <code>{t.rulesSetupBody3}</code>
                {t.rulesSetupBody2}
              </p>
            </div>
          </div>

          <div className="rule-block">
            <span className="rule-num">03</span>
            <div>
              <h3>{t.rulesTurnTitle}</h3>
              <ol>
                <li>
                  <strong>{t.rulesTurnStep1Title}</strong> {t.rulesTurnStep1Body}
                </li>
                <li>
                  <strong>{t.rulesTurnStep2Title}</strong> {t.rulesTurnStep2Body}
                </li>
              </ol>
            </div>
          </div>

          <div className="rule-block">
            <span className="rule-num">04</span>
            <div>
              <h3>{t.rulesEndTitle}</h3>
              <p>{t.rulesEndBody}</p>
            </div>
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn-primary" onClick={onClose}>
            {t.rulesGotIt}
          </button>
        </div>
      </div>
    </div>
  );
};
