SSBOTS V2.3.1 — PACOTE PARA PUBLICAÇÃO

Arquivos:
- index.html: seu jogo (cópia integral do HTML enviado)
- ssbots-server.js: servidor HTTP + WebSocket do multiplayer
- package.json: comando de inicialização Node

PUBLICAR NO RENDER
1. Extraia este ZIP.
2. Envie os 3 arquivos para a raiz de um repositório GitHub.
3. No Render, escolha New > Web Service e conecte o repositório.
4. Configure:
   Runtime: Node
   Build Command: npm install
   Start Command: npm start
   Health Check Path: /health
5. Para testar, abra a URL HTTPS que o Render gerar.
6. Compartilhe esse mesmo link com outros jogadores. Todos entram na mesma sala.

OBSERVAÇÕES
- O servidor usa a variável PORT fornecida pela hospedagem.
- Não é necessário preencher MP_URL no HTML quando jogo e servidor estão no mesmo serviço.
- Escolha Web Service, não Static Site: o multiplayer exige Node.js e WebSocket.
- No plano gratuito do Render, o serviço pode dormir após 15 minutos sem tráfego recebido e demora para acordar. Para ficar disponível continuamente, é necessário um plano pago.
- O estado atual dos jogadores/mensagens fica na memória do processo; reinícios desconectam jogadores e limpam as sessões temporárias.
- Mantenha uma única instância do serviço, pois este servidor não compartilha o estado entre múltiplas instâncias.

ATUALIZAÇÃO DA LOJA
- Itens comprados ficam no chão (sem inventário); arraste qualquer um até o portal do aviãozinho para enviá-lo a outro jogador.
- Vermes do Luck block viajam pelos portais: o servidor (ssbots-server.js) agora repassa 'wsend'/'wsteal' entre os dois jogadores. Faça o deploy dos DOIS arquivos.

ATUALIZAÇÃO V1.7 — NOVA TELA DE CARREGAMENTO
- Tela rara "Dolly e a codorna": a Dolly segura a codorna na palma da mão e as duas dançam e rebolam juntas ao som de kwik_trip.mp3 (embutido no index.html).
- Aparece por sorteio (cerca de 8%). Para testar sempre: abra o jogo com #codorna no final do endereço.
- Só o index.html mudou; o servidor (ssbots-server.js) continua o mesmo.

ATUALIZAÇÃO V1.8 — BOTÃO COMPRAR E ENGRENAGEM
- O botão "Comprar" da janela do item agora é a imagem "COMPRA" (moldura escura com a Dolly). Fica escurecido quando o item já foi comprado.
- Os botões do canto superior (Jogar manual, Reiniciar, Música, Abertura clássica) ficam escondidos; só aparecem ao clicar na engrenagem ⚙.
- Só o index.html mudou; o servidor (ssbots-server.js) continua o mesmo.

ATUALIZAÇÃO V1.9 — BOTÃO LOJA
- Novo botão "LOJA" no topo, ao lado da engrenagem ⚙ (sempre visível). Ao clicar toca a animação do GIF (3 s) e, no final, abre a loja para comprar os itens.
- Se a abertura automática estiver rodando, o clique assume o controle (igual ao "Jogar manual"). Se a loja já estiver aberta no modo manual, o clique é ignorado.
- Só o index.html mudou; o servidor (ssbots-server.js) continua o mesmo.

ATUALIZAÇÃO V2.0 — LOJA, MÚSICAS E PORTAL VERMELHO
- Botão LOJA: agora ele some enquanto a loja está aberta (antes ficava por cima das moedas) e volta quando a loja fecha. A engrenagem ⚙ continua sempre visível.
- Caixa de som da loja: a música agora é sorteada entre a original e a nova shop.mp3 (embutida no index.html). Quando uma música termina, sorteia de novo (nunca repete a mesma mais de 2 vezes seguidas). O volume das duas foi igualado e o silêncio do final da shop.mp3 é cortado.
- Portal vermelho da espada viva: enquanto o portal vermelho / som "furioso" toca, a música da loja abaixa quase a zero e volta sozinha no fim (antes as duas tocavam juntas). Se o evento Prismático estiver tocando, o som furioso não entra por cima da música dele.
- Correção de áudio: se o navegador deixar o som do jogo suspenso (comum no celular), o primeiro toque ou tecla religa o som.
- Só o index.html mudou (ficou cerca de 3,7 MB maior por causa da shop.mp3); o servidor (ssbots-server.js) continua o mesmo.

ATUALIZAÇÃO V2.1 — MODO FURIOSO, PORTAL VERMELHO E ITENS TELEPORTADOS
- IMPORTANTE: mudaram DOIS arquivos (index.html e ssbots-server.js). Faça o deploy dos dois. Com o servidor antigo o portal vermelho abre por 30 s, mas não teleporta itens.
- Portal vermelho: agora fica aberto por 30 segundos, tanto na loja de quem tem a espada quanto na loja do jogador sorteado.
- Sucção: o portal vermelho do jogador sorteado puxa itens dele em espiral (Poké Ball, Cubo, Bloco, Avião de Papel e Alma de Codorna; no máximo 5 por portal) e os teleporta para a loja do dono da espada, onde aparecem saindo do portal vermelho. Se o dono sair do jogo ou a conexão cair, a sucção para e o item que estava sendo puxado é devolvido.
- Servidor: a ligação do portal vermelho dura 40 s e só leva itens (no máximo 6) do jogador sorteado para o dono da espada; o servidor recusa qualquer outro uso.
- Modo furioso mais raro: antes, quase toda espada visitante ficava furiosa depois de 10 s sem portal para voltar. Agora ela espera 25 s e só tem 20% de chance de ficar furiosa a cada espera (se não ficar, volta a explorar a loja), com intervalo mínimo de 3 minutos entre duas fúrias.
- Correção: a espada que atravessava o portal vermelho continuava contada no inventário e podia aparecer duplicada quando a espada voltava. Agora ela sai do inventário ao atravessar o portal.
- Ajustes rápidos (no início do bloco "Modo furioso" do index.html, ou no console com Loja2.cfg): rageMs (duração do portal, em ms), furyStuck (segundos de espera), furyRoll (chance), furyCool (intervalo, em s) e raidMax (itens por portal).

ATUALIZAÇÃO V2.2 — NOVA TELA DE CARREGAMENTO RARA "CAFÉ NA JANELA"
- Só o index.html mudou (ficou cerca de 2 MB maior). O servidor (ssbots-server.js) continua o mesmo da V2.1.
- A tela aparece em cerca de 5% das aberturas do jogo (as outras telas de carregamento continuam como antes). Para ver na hora, abra o jogo com #calmo no fim do endereço (ex.: https://seusite/#calmo).
- Dura cerca de 55 segundos (a barra enche até 52 s e depois a tela escurece) e toca o carregamento_calmo.mp3, repetido com fusão suave para completar o tempo.
- A cena: a janela (recortada dos seus GIFs, sem a parede) fica atrás da Dolly, na tela preta, com chuva fina. A Dolly olha pela janela, o vento entra e bate no cabelo dela, ela toma café (a fumaça sai da caneca), escorrega e derrama um pouco (as gotas caem e respingam no parapeito), fica triste, volta a olhar pela janela, vê os passarinhos e relaxa. No fim, outro vento bate no cabelo dela.
- Os 3 GIFs: o da chuva fica em repetição, o dos passarinhos e o do vento tocam uma vez, nos momentos certos. A caneca e as gotas usam as imagens que você enviou.
- Teste rápido: com #calmo aberto, digite __ldSeek(30) no console do navegador para pular 30 segundos.
- Para mudar a frequência, procure R()<.05 no index.html (5%).

ATUALIZAÇÃO V2.3.1 — VERME XBOX CONTROLÁVEL E INVASÕES MULTIPLAYER
- IMPORTANTE: mudaram DOIS arquivos (index.html e ssbots-server.js). Faça o deploy dos dois; sem o servidor novo a invasão não funciona (o resto do jogo segue normal). Limpe o cache do navegador/aparelho se o jogo antigo continuar aparecendo.
- Nada de dependências novas: continua "npm start" (node ssbots-server.js, Node 18+). Publicação no Render exatamente como antes.
- Novo item da loja: Controle Verme Xbox (750 Dolly Coins, 1 por vez). Ele cai no chão da loja como objeto físico: clique/toque nele para escolher a skin (3), dar nome e controlar o verme.
- Controles: Xbox (analógico esq., A pegar/soltar, B sair, X escavar, Y falar) | PC (WASD/setas, E, Espaço, ESC, Enter) | celular (joystick e botões virtuais).
- Invasão: lance o aviãozinho como sempre e leve o verme até o portal aberto; ele aparece na loja do outro jogador e você a vê por inteiro (itens, vermes e portais) controlando o verme em tempo real.
- V2.3.1: visão da loja do outro completa (itens fixos, moedas, todos os vermes), portais com o modelo real do aviãozinho (inclusive o de retorno e o vermelho) e carregar qualquer objeto físico.
- Variáveis opcionais do servidor: XW_GRACE_MS (carência de reconexão, padrão 8000 ms) e XW_LIFE_MS (duração máxima de uma invasão, padrão 900000 ms).
- Documentação completa: LEIA-ME_V2.3.md. Cópia de segurança da V2.2: pasta backup-V2.2 (e o ZIP original não foi alterado). Fontes legíveis do módulo, scripts de build e testes: pasta fontes-V2.3.

