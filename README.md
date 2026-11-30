# WALL GO

Implementação web para **2 jogadores** do jogo de estratégia de território **Wall Go** (popularizado em *The Devil's Plan*), feita com React, TypeScript e Vite.

## Funcionalidades

- **Tabuleiro 7×7 (`A–G`, `1–7`)** com canais dedicados para paredes e visualização em tempo real de territórios garantidos, zonas em disputa e zonas neutras.
- **Modos de jogo (2 jogadores):**
  - **1 vs IA** com 3 níveis de dificuldade (**Fácil**, **Médio** e **Difícil** com busca 2-ply + avaliação de Voronoi e território).
  - **2 Jogadores (Local)** no mesmo dispositivo.
- **Posicionamento inicial:** modo *Devil's Plan* (2 peças pré-posicionadas nas diagonais + 2 em draft serpente) ou *Livre* (4 peças cada em draft serpente).
- **Regras oficiais completas:** movimento de 0, 1 ou 2 casas (reto ou em "L"), construção obrigatória de 1 parede permanente adjacente, detecção automática de fim de partida e critério de desempate pelo maior território único contínuo.
- **Extras:** temporizador por turno opcional (`60s` / `90s`), desfazer jogada, histórico de movimentos, modal de regras e áudio sintetizado via Web Audio API.

## Como executar localmente

```bash
npm install
npm run dev
```

## Testes e build

```bash
npm test
npm run build
```
