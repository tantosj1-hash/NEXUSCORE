# CapySus: Refúgio da Lagoa — Protótipo Beta

Um único arquivo: **`capysus/index.html`**. Abra no navegador (duplo clique) — funciona offline, sem instalar nada.

Beta single-player: você + 5 a 11 capivaras controladas pelo computador (IA com memória, suspeitas, mentiras e votos).

## Controles
| Ação | Teclado | Celular |
|---|---|---|
| Mover | WASD / setas | Joystick na tela |
| Usar / tarefa / sino / túnel | E ou Espaço | Botão USAR |
| Reportar corpo | R | REPORTAR |
| Enevoar (Traidora) | Q | ENEVOAR |
| Sabotar (Traidora) | F | SABOTAR |
| Mapa / Pausa | M ou Tab / Esc | toque no minimapa / ⏸ |

No lobby: escolha seu papel (sorteado, Pacífica ou Traidora) e ative **Modo teste: revelar papéis** para ver quem é Traidora enquanto testa a IA.

## O que foi implementado do GDD
- Mapa aberto com as 7 zonas, água rasa (−20% velocidade + névoa na margem com pontos cegos), lagoa funda, ponte, túneis de raízes exclusivos das Traidoras.
- Campo de visão por raycasting 2D bloqueado por árvores, pedras, arbustos, cercas e paredes da Estufa.
- 4 camadas de identificação: 12 pelagens, 6 padrões, lenço + número + forma únicos, 8 acessórios.
- 8 minigames jogáveis, 4 sabotagens (incluindo a crítica com 2 válvulas simultâneas), reuniões com chat, registro "visto por último" e votação.
- Equilíbrio por sala (1 Traidora em 6–8; 2 em 9–12; recarga 25 s / 30 s).

## Alterações em relação ao documento (e por quê)

### História
1. **Ninguém morre.** Capivaras atingidas são "envolvidas pela névoa" e viram **Espíritos da Lagoa**; Traidoras expulsas são levadas às **Fontes da Purificação**. Mantém o tom acolhedor (público amplo/classificação livre) e cria um gancho de redenção para expansões.
2. **O vapor das Fontes também cura** — amarra a punição (expulsão) ao mesmo elemento que as Traidoras querem destruir.

### Jogabilidade
3. **Espíritos continuam fazendo tarefas** — quem é eliminado segue jogando em vez de esperar.
4. **Álibi visual:** tarefas reais soltam faíscas; a Traidora pode "fingir", mas sem faíscas — quem a observar por muito tempo desconfia. Cria dedução por observação.
5. **Distribuição de tarefas corrigida:** o GDD pede 4 rápidas e 2 longas, mas só existem 3 rápidas e 1 longa. Ficou 3R/2M/1L (6–8) e 3R/3M/1L (9–12). Para manter a ideia original, crie mais tarefas rápidas/longas.
6. **"Corda da Ponte" sem a regra de não cruzar fios:** com os nós da direita embaralhados, cruzar é inevitável — a regra era impossível de cumprir.
7. **Sino:** 1 uso por jogador, 15 s de espera após cada reunião, bloqueado durante o Superaquecimento (senão a reunião anula a sabotagem crítica). O cronômetro do Superaquecimento pausa durante reuniões.
8. Após cada reunião: névoa e cipós são limpos, a recarga de eliminação volta a ser no mínimo 12 s (evita eliminação logo após o respawn).
9. Arbustos escondem quem está dentro (bloqueiam visão, mas dá para atravessar).
10. Bots Pacíficos são mais lentos nas tarefas que um humano, para a Traidora humana ter tempo de agir.

### Segurança do arquivo e do jogo
11. **Arquivo autocontido:** sem CDNs, fontes ou imagens externas — nada pode ser trocado por terceiros.
12. **Content-Security-Policy estrita** com hash SHA-256 do script: só o script do jogo roda; `connect-src 'none'` impede o arquivo de enviar dados para qualquer lugar. **Se editar o JavaScript, rode `node capysus/tools/atualizar-csp.mjs`** — senão o navegador bloqueia o script (de propósito).
13. **Sem injeção de HTML:** todo texto digitado (nome, chat) entra via `textContent`, é limpo de caracteres de controle/invisíveis e tem tamanho limitado; o chat tem limite de envio.
14. **Configurações salvas validadas** por lista branca ao carregar (nada do `localStorage` é confiado cegamente).

## Para a versão multiplayer (recomendações — não fazem parte deste beta)
- Servidor autoritativo (como no GDD): o cliente envia só intenções (mover, usar, votar); o servidor decide eliminações, tarefas e vitória.
- **Nunca enviar o papel de outros jogadores** ao cliente de uma Pacífica, nem posições fora da visão (filtragem de visibilidade no servidor) — caso contrário, um "wallhack" é trivial.
- Validar velocidade/teleporte, cooldowns e distância de eliminação no servidor; limitar taxa de mensagens; filtro de palavrões e denúncia no chat; códigos de sala aleatórios e longos.
- WebSocket só via `wss://`, com autenticação por token de sessão de curta duração.

## Observações sobre o projeto
- O GDD descreve o jogo como "estilo Among Us". Recomendo tirar esse nome do material público/prompt (é marca registrada) e descrever como "dedução social". Vale também consultar o INPI antes de registrar "CapySus".
- Este repositório é do site da igreja; o jogo está isolado em `capysus/` e não altera o site. Para evoluir o jogo, o ideal é um repositório próprio.
