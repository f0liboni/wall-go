import React, { useState } from 'react';
import { Translations } from '../utils/i18n';

interface RulesModalProps {
  t: Translations;
  onClose: () => void;
}

type RulesTab = 'quick' | 'complete' | 'strategy';

const MoveMiniDiagram: React.FC = () => (
  <svg
    viewBox="0 0 132 132"
    className="rules-diagram-svg"
    aria-hidden="true"
  >
    {/* Moldura madeira */}
    <rect x="2" y="2" width="128" height="128" rx="12" fill="#9a6634" stroke="#6e451e" strokeWidth="2" />
    <rect x="10" y="10" width="112" height="112" rx="7" fill="#9e6e3e" />
    {/* 3x3 casas */}
    {[0, 1, 2].map((r) =>
      [0, 1, 2].map((c) => {
        const x = 14 + c * 36;
        const y = 14 + r * 36;
        const isReach =
          (r === 1 && c === 0) ||
          (r === 0 && c === 1) ||
          (r === 1 && c === 2) ||
          (r === 2 && c === 1) ||
          (r === 0 && c === 2);
        return (
          <rect
            key={`${r}-${c}`}
            x={x}
            y={y}
            width="32"
            height="32"
            rx="4"
            fill={isReach ? '#f2dcb6' : '#e1c08b'}
            stroke="#8a5a2b"
            strokeOpacity="0.35"
          />
        );
      }),
    )}
    {/* Seta em L: (2,1) -> (1,1) -> (1,2) -> (0,2) */}
    <path
      d="M 66 66 L 102 66 L 102 30"
      fill="none"
      stroke="#c84b36"
      strokeWidth="3"
      strokeDasharray="4 3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Pontos de destino */}
    <circle cx="30" cy="66" r="4.5" fill="#c84b36" opacity="0.65" />
    <circle cx="66" cy="30" r="4.5" fill="#c84b36" opacity="0.65" />
    <circle cx="66" cy="102" r="4.5" fill="#c84b36" opacity="0.65" />
    <circle cx="102" cy="66" r="4.5" fill="#c84b36" opacity="0.65" />
    {/* Peça origem (centro) */}
    <circle cx="66" cy="66" r="10.5" fill="#c84b36" stroke="#fffaf0" strokeWidth="2" opacity="0.45" />
    {/* Peça destino (canto superior direito) */}
    <circle cx="102" cy="30" r="10.5" fill="#c84b36" stroke="#fffaf0" strokeWidth="2" />
    {/* Parede colocada adjacente à peça movida */}
    <rect x="83" y="13" width="5" height="34" rx="2.5" fill="#a93624" stroke="#fff7eb" strokeWidth="1" />
  </svg>
);

const TerritoryMiniDiagram: React.FC = () => (
  <svg
    viewBox="0 0 132 132"
    className="rules-diagram-svg"
    aria-hidden="true"
  >
    <rect x="2" y="2" width="128" height="128" rx="12" fill="#9a6634" stroke="#6e451e" strokeWidth="2" />
    <rect x="10" y="10" width="112" height="112" rx="7" fill="#9e6e3e" />
    {[0, 1, 2].map((r) =>
      [0, 1, 2].map((c) => {
        const x = 14 + c * 36;
        const y = 14 + r * 36;
        // Território terracota (2x2 topo-esquerda), índigo (coluna direita 2 casas), neutro (canto inferior esquerdo)
        let fill = '#e1c08b';
        if (r <= 1 && c <= 1) fill = '#dea28e';
        else if (c === 2 && r >= 1) fill = '#9eb6c4';
        else if (r === 2 && c <= 1) fill = '#c7b08e';
        return (
          <rect
            key={`${r}-${c}`}
            x={x}
            y={y}
            width="32"
            height="32"
            rx="4"
            fill={fill}
            stroke="#8a5a2b"
            strokeOpacity="0.35"
          />
        );
      }),
    )}
    {/* Paredes separando territórios */}
    <rect x="83" y="13" width="5" height="70" rx="2.5" fill="#a93624" />
    <rect x="13" y="83" width="70" height="5" rx="2.5" fill="#a93624" />
    <rect x="87" y="47" width="34" height="5" rx="2.5" fill="#20496c" />
    <rect x="83" y="87" width="5" height="34" rx="2.5" fill="#20496c" />
    {/* Peças */}
    <circle cx="30" cy="30" r="10" fill="#c84b36" stroke="#fffaf0" strokeWidth="2" />
    <circle cx="102" cy="102" r="10" fill="#2c5f8a" stroke="#fffaf0" strokeWidth="2" />
    {/* Rótulos de pontos */}
    <text x="66" y="70" textAnchor="middle" fontSize="11" fontWeight="800" fill="#7c2315">4</text>
    <text x="102" y="70" textAnchor="middle" fontSize="11" fontWeight="800" fill="#173854">2</text>
    <text x="48" y="106" textAnchor="middle" fontSize="10" fontWeight="700" fill="#5e4730">0</text>
  </svg>
);

export const RulesModal: React.FC<RulesModalProps> = ({ t, onClose }) => {
  const [activeTab, setActiveTab] = useState<RulesTab>('quick');

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card modal-rules-guide"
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

        {/* Abas do Guia */}
        <div className="segmented-control rules-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'quick'}
            className={activeTab === 'quick' ? 'active' : ''}
            onClick={() => setActiveTab('quick')}
          >
            {t.rulesTabQuick}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'complete'}
            className={activeTab === 'complete' ? 'active' : ''}
            onClick={() => setActiveTab('complete')}
          >
            {t.rulesTabComplete}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'strategy'}
            className={activeTab === 'strategy' ? 'active' : ''}
            onClick={() => setActiveTab('strategy')}
          >
            {t.rulesTabStrategy}
          </button>
        </div>

        {/* Conteúdo rolável */}
        <div className="rules-scroll-area">
          {activeTab === 'quick' && (
            <div className="rules-quick-view">
              <div className="rules-diagrams-row">
                <figure className="rules-diagram-card">
                  <MoveMiniDiagram />
                  <figcaption>{t.rulesDiagramMoveCaption}</figcaption>
                </figure>
                <figure className="rules-diagram-card">
                  <TerritoryMiniDiagram />
                  <figcaption>{t.rulesDiagramTerritoryCaption}</figcaption>
                </figure>
              </div>

              <div className="quick-cards-list">
                {t.rulesQuickCards.map((card) => (
                  <div key={card.badge} className="quick-card">
                    <span className="quick-badge">{card.badge}</span>
                    <div>
                      <h3>{card.title}</h3>
                      <p>{card.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'complete' && (
            <div className="rules-body">
              {t.rulesSections.map((sec) => (
                <div key={sec.num} className="rule-block">
                  <span className="rule-num">{sec.num}</span>
                  <div>
                    <h3>{sec.title}</h3>
                    <ul className="rule-list">
                      {sec.items.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'strategy' && (
            <div className="strategy-grid">
              {t.rulesTips.map((tip, idx) => (
                <div key={idx} className="strategy-card">
                  <span className="strategy-num">0{idx + 1}</span>
                  <h3>{tip.title}</h3>
                  <p>{tip.body}</p>
                </div>
              ))}
            </div>
          )}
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
