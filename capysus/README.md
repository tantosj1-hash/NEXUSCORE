# CapySus: Refúgio da Lagoa

Jogo 2D de **dedução social** para 6 a 12 jogadores, ambientado em um santuário de lagoa ao entardecer onde todas as personagens são capivaras. As Capivaras Pacíficas cuidam do Refúgio; as Capis da Névoa, corrompidas por uma seiva escura, tentam colapsá-lo por dentro sem serem descobertas.

> **Status:** protótipo beta single-player — você joga com capivaras controladas pelo computador (IA com memória, suspeitas, mentiras e votos). O multiplayer online é o próximo marco.

## Jogar agora

Abra **`dist/index.html`** no navegador (duplo clique). Funciona offline, sem instalar nada.

| Ação | Teclado | Celular |
|---|---|---|
| Mover | WASD / setas | Joystick na tela |
| Usar / tarefa / sino / túnel | E ou Espaço | USAR |
| Reportar corpo | R | REPORTAR |
| Enevoar (Traidora) | Q | ENEVOAR |
| Sabotar (Traidora) | F | SABOTAR |
| Mapa / Pausa | M ou Tab / Esc | toque no minimapa / ⏸ |

No lobby, escolha seu papel e ative **Modo teste: revelar papéis** para observar a IA.

## Estrutura do projeto

```
src/
  index.html                 Estrutura das telas (lobby, HUD, reunião, minigames…)
  styles.css                 Visual
  js/
    01-utilidades-dados.js   Utilidades, pelagens, padrões, acessórios, tarefas
    02-mapa-navegacao.js     Mapa, colisão, visão (raycasting) e A* dos bots
    03-estado-ia.js          Estado da partida, sabotagens, eliminação e IA das capivaras
    04-entrada-render.js     Controles (teclado/toque) e renderização do mapa e personagens
    05-hud-minigames.js      HUD, painel de sabotagem e os 8 minigames
    06-reuniao-lobby.js      Reuniões, chat, votação, fim de jogo e lobby
tools/build.mjs              Gera dist/index.html (arquivo único) e a CSP
dist/index.html              Jogo pronto para jogar/publicar (gerado — não edite à mão)
docs/                        Mudanças de design, segurança e prompt mestre
```

## Desenvolvimento

Requer Node.js 18+ (sem dependências).

```bash
npm run build    # gera dist/index.html a partir de src/
```

Edite sempre os arquivos em `src/` e rode o build: ele confere a sintaxe e recalcula o hash da Content-Security-Policy. Os arquivos de `src/js/` compartilham um único escopo e são concatenados em ordem alfabética — mantenha o prefixo numérico.

## Segurança

- Arquivo final autocontido: nenhum script, fonte ou imagem externa.
- Content-Security-Policy com hash SHA-256: só o script do jogo executa, e `connect-src 'none'` impede qualquer envio de dados.
- Texto digitado (nome, chat) é inserido apenas como texto, limpo e com limite de tamanho; configurações salvas são validadas ao carregar.

Detalhes e recomendações para o multiplayer em [`docs/MUDANCAS.md`](docs/MUDANCAS.md).

## Documentos

- [`docs/MUDANCAS.md`](docs/MUDANCAS.md) — o que mudou em relação ao GDD original e por quê.
- [`docs/PROMPT-MESTRE.md`](docs/PROMPT-MESTRE.md) — prompt mestre revisado do jogo.
