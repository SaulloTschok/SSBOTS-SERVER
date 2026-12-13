# SSBOTS V2.3.1 — Verme Xbox controlável e invasões multiplayer

## 0. O que mudou na V2.3.1 (correções do seu teste com jogadores reais)
Você relatou: vermes Xbox de outros jogadores invisíveis, itens que não dava para carregar, a loja do outro "bugada" e o portal de volta fora do modelo do aviãozinho. Reproduzi e corrigi:
- **Loja do outro jogador (visão do invasor) agora completa**: antes só apareciam os itens *comprados*; os **itens fixos** (câmera, fada, mola, pendrive, quadro, espada) nunca eram espelhados (bug: eu lia uma propriedade que só existe nos itens comprados). Agora vêm **todos os itens**, com o quadro certo da bola rolando, **as moedas do chão** e **os portais**.
- **Todos os vermes visíveis para todos**: o invasor agora vê **o verme Xbox do próprio anfitrião, os vermes de outros invasores e os vermes tradicionais** da loja visitada (cada cliente reconstrói o corpo a partir da cabeça + nome + balão). O anfitrião já via todos os invasores.
- **Portais com o modelo REAL do aviãozinho** (a mesma classe `Portal`, com o mesmo desenho e som) em todos os lugares: o portal da loja visitada (espelho dos portais reais do anfitrião, inclusive o portal de retorno que ele abre), o **portal de retorno na sua ilha** (se o original já fechou, abre um novo) e o **portal vermelho** (o mesmo modelo, tingido de vermelho, com sucção).
- **Carregar qualquer objeto físico**: além de Poké Ball, Cubo, Bloco e Avião, agora **câmera, mola e pendrive** (itens fixos podem ser carregados e soltos; ao sair o verme os devolve ao lugar; só itens *comprados* podem ser levados para a sua loja). O dono da loja pode **arrancar o item da boca** do verme arrastando-o (mecânica original de "roubar" item).
- Corrigido um bug que só apareceu no reteste: a entrega do item ao sair pelo portal falhava (um comentário no código do servidor "engolia" a linha que registra o item na boca); agora há um teste positivo disso.
- **Bug real encontrado no reteste de longa duração (corrigido)**: um verme *tradicional* visitante (mecânica original) podia **roubar o Controle Xbox do chão**, apagando o controle e derrubando a invasão. Agora os vermes tradicionais ignoram o controle (item pessoal).
- Dica ao abrir um portal enquanto você controla o verme; a bandeja "arraste um item" some durante a invasão; o limite artificial de 2 invasores por cliente foi removido (o servidor continua limitando a 2 por loja).

**Não é espelhado** (continua local em cada tela): os personagens ambientais (Dolly, Smiley, Floppa), codornas, nomes das espadas e partículas. Cada loja continua privada para o dono e seus visitantes (como no jogo original); jogadores que não estão naquela invasão não a veem.

Construído **sobre a V2.2, de forma incremental**: nada foi removido nem refeito. Prova: das 3.816 linhas do `index.html` da V2.2, só **14 pontos** mudaram (ganchos pequenos), as **36 linhas gigantes** (todas as imagens/áudios base64) continuam byte a byte idênticas, e entraram +5 imagens e +3 áudios.

## 1. Como executar
- Requisito: Node 18+ (sem dependências; `npm install` não baixa nada).
- Local: `node ssbots-server.js` → abra `http://localhost:3000` em duas abas/aparelhos (variável `PORT` muda a porta).
- Render/GitHub: igual à V2.2 (README-DEPLOY.txt). **Mudaram DOIS arquivos: `index.html` e `ssbots-server.js` — publique os dois.**
- Variáveis opcionais: `XW_GRACE_MS` (carência para reconectar, padrão 8000 ms) e `XW_LIFE_MS` (duração máxima de uma invasão, padrão 15 min).

## 2. Arquivos
| Arquivo | O que é |
|---|---|
| `index.html` | **Modificado**: V2.2 + módulo do Verme Xbox (bloco único `V2.3 — VERME XBOX`, antes de `sync();requestAnimationFrame(tick)`) + ganchos mínimos + dados (`<script id="xwd">`: 3 skins, controle, ícone e os 3 áudios) |
| `ssbots-server.js` | **Modificado**: módulo `XW` (sessões de invasão) + 6 pontos de integração (balde próprio de frequência, queda de conexão, reconexão, FIN abrupto, liveness, `default` do switch) |
| `package.json` | versão 2.3.0 (resto igual) |
| `README-DEPLOY.txt` | original + seção V2.3 |
| `backup-V2.2/` | cópia do servidor/package/README da V2.2 + SHA-256 (o `index.html` original está no `ssbots_V2_2_BACKUP.zip`, cópia exata do seu ZIP) |
| `fontes-V2.3/` | módulo em partes legíveis, scripts que geram o V2.3 a partir da V2.2 (cada âncora é conferida), assets, capturas e **todos os testes** |

## 3. Como se joga
1. Junte 750 Dolly Coins → Loja → **Controle Verme Xbox** → Comprar. A compra desconta exatamente 750 e só é possível **1 por vez** (o botão fica "Comprado" e o vendedor recusa a duplicata). Saldo inicial e economia dos outros itens ficam como estavam.
2. O controle **cai no chão** como objeto físico (mesma camada, física, colisão e arrastar dos outros itens). **Clique/toque** nele → menu.
3. Menu: 3 skins com prévia animada → *Selecionar* → nome (até 14 caracteres, só letras/números/espaço/_/-) → *Confirmar e controlar* (ou *← Trocar skin*). ESC/✕ fecha.
4. Controles (os virtuais só aparecem no modo toque; somem com teclado/mouse ou controle físico):

| Ação | Xbox | PC | Celular |
|---|---|---|---|
| Mover | analógico esq. (ou direcional) | WASD / setas | joystick virtual |
| Pegar / soltar com a boca | A | E | PEGAR/SOLTAR |
| Escavar | X | Espaço | ESCAVAR |
| Falar (balão) | Y | Enter | FALAR |
| Sair / voltar | B | ESC | SAIR |

5. **Invadir**: lance o aviãozinho normalmente (o servidor sorteia o destinatário como sempre) e, quando o portal estiver aberto (~5 s), leve o verme até ele. Funciona nas duas direções (remetente → portal à direita; destinatário → portal à esquerda).
6. Do outro lado você **vê a loja do outro jogador** (os itens dele, espelhados em tempo real) e controla o verme. Pode pegar Poké Ball, Cubo, Bloco e Avião de Papel com a boca, carregar e soltar. Se sair pelo portal segurando um item, **o item muda de dono** (sai da loja visitada e entra no seu inventário/chão; nunca fica nas duas).
7. O dono da loja vê o verme (nome, skin, balão), pode **tocar/clicar** nele (o verme reage nos dois lados, sem roubar o controle) e a **Espada Viva** o ataca.

## 4. Sistemas novos (onde estão)
- **Loja/controle físico**: `IT[8]`, `IM[8]`, `SP[8]` (tipo `xctl`) + gancho em `__shopDrop` (clique abre o menu; o controle **não** atravessa portais: é item pessoal e o servidor mantém `ITEMS=8`).
- **Vermes**: reaproveitam `hatch()` (opção `xbox`), a corrente `W.p`, a lista `WS`, `ragStep`, `mouth()` e `drawW()` (ganhou contexto opcional `G` e abertura da garra `W.xm`; para os tradicionais o resultado é idêntico). Skins ficam em `XSK`, **separadas** de `WSK`: vermes tradicionais nunca sorteiam skin Xbox.
- **Animações**: repouso (ondulação lateral), movimento (cabeça segue a direção, corpo segue), escavação (mergulha, poeira/faíscas, lança itens próximos para cima), mordida (garra abre/fecha), impacto (flash, faíscas, recuo, atordoamento), entrada/saída pelo portal (encolhe e some), morte mecânica, brilho neon na cabeça, partículas e sons.
- **Sons**: `xbox_worms1.mp3` → portal/surgir/desativar; `xbox_Worms_2.mp3` → zumbido mecânico de movimento (trecho 4,2–9,6 s em loop, volume pela velocidade); `xbox_Worms_som3.mp3` → mordida/impacto/escavação — atribuídos pela análise das formas de onda (não consegui ouvir; trocar é mudar as chamadas `xplay('portal'|'move'|'bite')`), mais tons sintetizados.
- **Rede (dono)**: envia só **cabeça + estado** a ~12 Hz (4 Hz parado). **Rede (anfitrião)**: interpola com 120 ms de atraso, reconstrói o corpo com a mesma corrente e manda ao dono um instantâneo dos itens (~9 Hz, ≤26 itens, <1 KB).
- **Anfitrião = autoridade da cena**: valida a captura (item livre, tipo permitido, distância da boca), faz o item seguir a boca (`it.holder = W.H`, o mesmo mecanismo dos vermes tradicionais), empurra itens com o corpo, recebe itens arremessados com força como impacto, e remove o item do inventário só quando o verme o leva pelo portal.
- **Espada Viva**: o verme remoto entra como `kind:'visit'`, logo a espada **já o reconhece**; `strike()` ganhou um gancho: o verme Xbox sofre impacto (não morre), solta o que tinha na boca e ganha 2,6 s de invulnerabilidade para não ficar preso em stun. Vermes tradicionais seguem morrendo normalmente (testado).
- **Balões**: DOM com `textContent` (nunca interpreta HTML), 80 caracteres, 1 mensagem/1,5 s, sanitizado no cliente **e** no servidor.
- **Desconexões** (servidor decide quem saiu e avisa o outro):
  - *Situação A* — dono do verme sai: o verme **morre/desativa** na loja visitada (faíscas, desmonta, some), o objeto preso à boca é **liberado** e permanece na loja, a sessão encerra.
  - *Situação B* — dono da loja sai: no dono do verme aparece o **portal vermelho** com sucção; o verme atravessa e **reaparece na ilha original**; a sessão encerra.
  - Queda de rede: carência de 8 s; se reconectar nesse prazo a invasão **continua**; aba fechada (`pagehide`) encerra na hora; conexão morta é detectada em ≤10 s durante invasões (ping a cada 3 s); FIN abrupto derruba o socket na hora.

## 5. Protocolo WebSocket novo (todos começam com `xw`)
`xwe` (dono pede entrada: `mid`,`skin`,`name`) → `xwb` (dono) + `xwi` (anfitrião) | `xwm` movimento dono→anfitrião | `xws` itens anfitrião→dono | `xwa` ação (`grab`/`drop`) dono→anfitrião | `xwr` resposta do anfitrião (posse do item) | `xwh` impacto/toque anfitrião→dono | `xwc` balão (ecoa aos dois) | `xwx` dono pede para voltar → `xwl` ao anfitrião → `xwd` (anfitrião confirma saída + item) | `xwend` (`returned`, `owner_left`, `host_left`, `timeout`) | `xwoff` sinal perdido/voltou | `xwres`/`xwq` retomada | `xwbye` | `xwerr`.

**Validação no servidor**: a sessão nasce só de uma mensagem do aviãozinho (`mid`) em que o jogador é parte e com portal aberto; dono ≠ anfitrião; `xwm` só do dono, `xws/xwr/xwh/xwd` só do anfitrião, terceiros e `sid` falsos são ignorados; números limitados/arredondados; **balde próprio** de ~30 msg/s (rajada 40) só para `xw*`, **sem consumir** o limite geral de 3 msg/s dos eventos tradicionais; intervalos mínimos (movimento 55 ms, snapshot 90 ms, ações 350 ms, balão 1,5 s, nova invasão 4 s); 1 sessão por dono, máx. 2 por anfitrião; o item só é entregue ao dono se coincide com o que o anfitrião confirmou na boca. A sessão guarda dono, anfitrião, `sid`, skin, nome, última posição/direção/estado, item preso, estado de retorno e de comunicação.

## 6. Ganchos no código existente (todos conferidos como âncora única)
`has()` (1 controle por vez) · `hatch()` (opções `xbox` e `free`) · `portal()` (ignora portais-espelho) · filtro de alvos dos vermes tradicionais visitantes (ignora o controle) · `stepW()` · `drawW()` · `worms()` (brilho) · `strike()` · filtro de alvos da Espada (`!(W.inv>0)`) · `__shopDrop` (3 pontos) · `<script id="xwd">` · módulo antes de `sync();requestAnimationFrame(tick)`.

## 7. Testes feitos (navegador real + servidor real, dois jogadores)
Rodei o servidor e **dois Chromium reais** (Playwright) conectados a ele, guiados por teclado/mouse/toque reais, sem bots e sem dados falsos:

| Teste | Resultado |
|---|---|
| Servidor (WebSocket cru, 32 checagens): propriedade, sid falso, terceiro, loot forjado **e entrega válida**, instantâneo completo, item fixo, limites, sanitização, chat, saída | **32/32** |
| 1 jogador: compra (−750 exatos, sem duplicata), controle físico, clique abre menu, skin/nome, teclado, escavar, balão sem HTML, ESC | **12/12** |
| T1 dois jogadores: compra → menu → aviãozinho → portal → B vê verme (nome/skin) → movimento sincronizado (diferença ≈0,1 u) → pega bola → balão → toque de B → volta com item (A 0→1, B 1→0, sem duplicar) | **19/19** |
| T2: Espada Viva ataca o verme (impacto nos dois lados, solta a bola, não morre) + **Situação A** (dono sai → verme morre em ~0,1 s, bola liberada, sessão e tag removidos) | **11/11** |
| T3: queda de B + reconexão dentro da carência (invasão continua) + **Situação B** (B sai → portal vermelho → verme volta à ilha de A e segue controlável) | **8/8** |
| T4: celular emulado (toque no controle, joystick, 4 botões, tamanhos), teclado esconde controles virtuais, **Gamepad API simulada** (analógico, A/B/X/Y), vermes tradicionais (nunca sorteiam skin Xbox; Espada ainda os derrota) | **19/19** |
| T5: transferência de itens pelo portal (sistema original) intacta, moedas intactas, controle não atravessa | **4/4** |
| T6: dono do verme como **destinatário** + retorno com o portal original já fechado (anfitrião abre portal de retorno) | **7/7** |
| T7 (V2.3.1): loja completa do outro (itens fixos+comprados), verme Xbox do anfitrião e verme tradicional visíveis para o invasor, portal espelho com a classe `Portal`, carregar item **fixo** (pendrive), portal de retorno em casa | **10/10** |
| T3 reexecutado: portal vermelho é um `Portal` real tingido de vermelho | **9/9** |
| T8: resistência — invasão de ~92 s com os dois jogadores parados e vermes tradicionais indo e vindo (reproduzia o roubo do controle antes da correção) | **1/1** |

Como repetir: `fontes-V2.3/tests/` (precisa do pacote `playwright` e do `ws`; veja `lib.js`).

### O que NÃO consegui testar (faça uma rodada rápida)
- **Celular físico (iOS/Android) e controle Xbox físico**: usei toque emulado (CDP) e uma Gamepad API simulada. Vale conferir: toque no controle, joystick, vibração, o gamepad ser reconhecido após apertar um botão (regra dos navegadores).
- **Internet real**: tudo em localhost (latência ≈0). A interpolação de 120 ms e a carência de 8 s foram pensadas para internet, mas não medidas.
- O ambiente de teste tinha **1 CPU**, então os tempos de animação ficaram em câmera lenta; em aparelhos normais deve ser mais rápido.
- **Áudio**: não consigo ouvir; verifique se os 3 sons estão nos momentos certos.

## 8. Decisões e observações
- **Skin 3**: usei a **terceira imagem que você anexou** (verme verde "Tóxico") em vez de inventar outra. Skins: 1 Neon (escura), 2 Prata, 3 Tóxico — todas extraídas das suas imagens para pixel art limpo (grade de 26 px, fundo removido, cabeça à direita).
- **Controle**: ícone/objeto desenhados a partir da silhueta e posições da foto de referência (Xbox 360), no estilo cartoon dos itens, com botão guia verde.
- Escavar é só mecânica/visual (empurra itens): **não gera moedas**.
- O verme só pega Poké Ball, Cubo, Bloco e Avião de Papel (não espada, codorna nem o controle).
- Se o jogo for reiniciado (Reiniciar), o controle some junto com o inventário e o verme é desativado.
- Ajustes rápidos: `XSPD`, `XTURN`, `XGRAB`, `XRD` no topo do módulo; constantes `XW.*` no servidor.
