# Prompt Mestre — CapySus: Refúgio da Lagoa (versão revisada)

Versão pública do prompt do GDD, revisada: sem referência a jogos ou marcas de terceiros e com as correções de design aplicadas no protótipo (ver [`MUDANCAS.md`](MUDANCAS.md)).

---

Crie um jogo 2D de dedução social, para partidas de 6 a 12 jogadores, ambientado em um santuário de lagoa ao entardecer onde todas as personagens são capivaras ("CapySus: Refúgio da Lagoa").

**1. História e temática**
- O jogo se passa no Refúgio da Lagoa, um santuário pacífico sustentado pelo calor e pela energia das Fontes Termais Ancestrais.
- Uma seiva escura e mineral brotou nas camadas profundas perto das fontes e corrompeu algumas capivaras, despertando instintos antigos de escassez e domínio territorial.
- Essas "Capis da Névoa" mantêm a aparência calma para se infiltrar no bando e buscam destruir o Refúgio semeando desconfiança nas reuniões, apagando os lampiões e forçando o superaquecimento das Fontes Termais.
- Ninguém morre: capivaras atingidas pela névoa adormecem e seguem como Espíritos da Lagoa (podem continuar fazendo tarefas); Capis da Névoa expulsas são levadas às Fontes da Purificação, onde se libertam da seiva.
- Telas de papel: "Proteja o Refúgio da Lagoa" (Pacíficas) e "Corrompa e Colapse o Santuário" (Traidoras), com mensagens temáticas de vitória e derrota.

**2. Mapa "Lagoa do Entardecer"**
- Mapa aberto e interconectado com 7 zonas: Pedra Central (reuniões, sino de bambu), Deck de Madeira, Praia da Areia, Ponte de Bambu, Quiosque de Frutas, Estufa e Fontes Termais.
- Água rasa atravessável por todas, com velocidade 20% menor e névoa leve na margem (pontos cegos à distância).
- Túneis de raízes exclusivos das Traidoras; quem as vê entrar passa a saber quem são.
- Campo de visão dinâmico (raycasting 2D) bloqueado por árvores, pedras, arbustos, cercas e paredes da Estufa.

**3. Identificação visual (4 camadas, acessível a daltônicos)**
- Pelagem (12): Caramelo Clássico, Castanho Avermelhado, Areia Dourada, Café Escuro, Creme Albino, Musgo Cinzento, Terracota, Azul Névoa, Mel, Oliva, Malva Suave, Ardósia Noturna.
- Padrões: Focinho Escuro, Mancha Dorsal, Listras de Filhote, Patas de Meia, Sardas na Bochecha, Barriga Clara.
- Lenço colorido + número e forma únicos, exibidos no mapa, no HUD e na votação.
- Acessórios: Tangerina, Patinho Amarelo, Broto de Folha, Chapéu de Palha, Tiara Floral, Gorro de Aviador, Boia de Cintura, Cachecol de Folha.

**4. Papéis e vitória**
- Pacíficas (maioria): vencem ao encher a barra coletiva de Preservação (tarefas) ou ao expulsar todas as Traidoras.
- Traidoras (1 em salas de 6–8; 2 em salas de 9–12): vencem ao igualar o número de Pacíficas (recarga de eliminação de 25 s / 30 s) ou se o Superaquecimento Termal não for contido.

**5. Tarefas (8 minigames, 5–12 s)**
Distribuição: 3 rápidas, 2 médias e 1 longa (6–8 jogadores); 3 rápidas, 3 médias e 1 longa (9–12). Tarefas reais soltam faíscas visíveis (álibi); Traidoras podem fingir, mas sem faíscas.
1. Equilibrar Tangerinas (Quiosque, 5 s): barra de tempo para empilhar 3 frutas.
2. Limpar Vitória-Régia (Praia, 5 s): arrastar 4 folhas e galhos para o cesto.
3. Acender Lampiões (Deck, 6 s): alinhar 3 válvulas de óleo e acender os postes.
4. Temperatura Termal (Fontes, 8 s): equilibrar água fria e vapor na faixa verde por 2 s.
5. Organizar Caixas (Deck, 8 s): encaixar 4 caixas numa grade 3×3 (com rotação).
6. Regar Brotos de Bambu (Estufa, 7 s): encher 4 vasos sem transbordar.
7. Corda da Ponte (Ponte, 7 s): ligar 4 pares de nós da mesma cor.
8. Colheita e Entrega (Estufa → Quiosque, 12 s): colher 3 frutas maduras e entregar a cesta.

**6. Sabotagens (recarga global de 30 s, nunca durante reuniões)**
1. Apagar Lampiões: visão das Pacíficas −65% até religarem 3 interruptores no Deck.
2. Névoa Densa da Margem: oculta nomes e lenços no centro e na água por 20 s (ou até ligarem o ventilador da Estufa).
3. Bloqueio de Cipós: fecha até 2 passagens estreitas por 12 s.
4. Superaquecimento Termal (crítica, 35 s): 2 capivaras precisam segurar válvulas nas Fontes e na Estufa ao mesmo tempo por 3 s. O cronômetro pausa durante reuniões e o sino fica bloqueado enquanto ela durar.

**7. Reuniões na Pedra Central**
Sino (1 uso por jogador, espera de 15 s após cada reunião) ou relato de corpo. Painel com discussão e votação temporizadas, chat de texto, cartões com cor + padrão + acessório + número e o registro da última zona onde cada capivara foi vista.

**8. Arquitetura**
Cliente-servidor autoritativo via WebSockets seguros (wss), 15–20 Hz, previsão de movimento no cliente. O servidor decide eliminações, tarefas e vitória, nunca envia papéis alheios nem posições fora da visão de cada jogador, valida velocidade e cooldowns e limita a taxa do chat.
