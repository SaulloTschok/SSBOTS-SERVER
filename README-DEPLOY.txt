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

ATUALIZAÇÃO V2.0 — CORREÇÕES NA LOJA + MÚSICA ALEATÓRIA
- Botão LOJA: não cobre mais o contador de moedas. As moedas ficam ao lado do botão; o botão ficou um pouco menor e mais alto, e os cards da loja começam logo abaixo dele.
- Portal vermelho da Espada Viva: enquanto o som de fúria do portal toca, a música da caixa de som (rádio) da loja fica em silêncio e a rádio para de dançar. Quando o som termina, a música volta sozinha.
- Caixa de som (rádio) da loja: agora toca de forma aleatória a música original ou a shop.mp3 (embutida no index.html). Ao terminar uma música, sorteia a próxima.
- Só o index.html mudou (ficou ~3,7 MB maior por causa da shop.mp3); o servidor (ssbots-server.js) continua o mesmo.
