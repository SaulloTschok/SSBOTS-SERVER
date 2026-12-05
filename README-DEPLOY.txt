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
