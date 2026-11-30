import React from 'react';

interface RulesModalProps {
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ onClose }) => {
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
            <h2 id="rules-modal-title">Como Jogar Wall Go</h2>
            <p className="modal-subtitle">
              Regras oficiais para 2 jogadores — estilo The Devil&apos;s Plan
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Fechar"
          >
            ✕
          </button>
        </div>

        <div className="rules-body">
          <div className="rule-block">
            <span className="rule-num">01</span>
            <div>
              <h3>Objetivo</h3>
              <p>
                Cercar a maior área possível no tabuleiro <strong>7×7</strong> usando
                paredes permanentes. As bordas externas do tabuleiro já funcionam
                como paredes.
              </p>
            </div>
          </div>

          <div className="rule-block">
            <span className="rule-num">02</span>
            <div>
              <h3>Posicionamento Inicial</h3>
              <p>
                Cada jogador controla <strong>4 peças</strong>. No modo{' '}
                <em>Devil&apos;s Plan</em>, 2 peças de cada jogador já começam nas
                diagonais (<code>B2/F6</code> e <code>F2/B6</code>) e as 4 peças
                restantes são posicionadas em ordem serpente (<strong>J1 → J2 → J2 → J1</strong>).
                No modo <em>Livre</em>, todas as 8 peças entram em ordem serpente.
              </p>
            </div>
          </div>

          <div className="rule-block">
            <span className="rule-num">03</span>
            <div>
              <h3>Estrutura do Turno (2 Passos Obrigatórios)</h3>
              <ol>
                <li>
                  <strong>Mover uma peça (0, 1 ou 2 casas):</strong> avance na
                  horizontal ou vertical (inclusive em &ldquo;L&rdquo;). Você pode
                  clicar novamente na própria peça para ficar parado (0 passos). Não
                  é permitido atravessar paredes nem outras peças.
                </li>
                <li>
                  <strong>Construir 1 parede:</strong> coloque uma parede em uma das
                  arestas livres imediatamente adjacentes à posição final da peça
                  movida. Paredes são permanentes e bloqueiam <em>ambos</em> os
                  jogadores.
                </li>
              </ol>
            </div>
          </div>

          <div className="rule-block">
            <span className="rule-num">04</span>
            <div>
              <h3>Fim de Jogo e Pontuação</h3>
              <p>
                A partida termina assim que todas as peças dos dois jogadores
                estiverem completamente separadas por paredes. Cada área fechada
                contendo peças de <strong>apenas um jogador</strong> soma 1 ponto
                por casa. Áreas fechadas sem nenhuma peça são neutras (0 pontos).
                Em caso de empate no total, vence quem tiver o{' '}
                <strong>maior território único contínuo</strong>.
              </p>
            </div>
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn-primary" onClick={onClose}>
            Entendi, vamos jogar!
          </button>
        </div>
      </div>
    </div>
  );
};
