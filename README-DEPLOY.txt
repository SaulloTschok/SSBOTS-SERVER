SSBOTS — PACOTE PARA PUBLICAÇÃO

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
