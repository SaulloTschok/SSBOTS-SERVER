#!/usr/bin/env node
/* SSBOTS V2.3 — servidor do multiplayer online (correspondência, portais, transferência de itens e VERME XBOX controlável/invasões).
   Node 18+, SEM dependências e SEM chaves/segredos. Serve o jogo (HTML) e o WebSocket (/ws) no MESMO endereço:
   todos que abrirem esse link entram na mesma sala pública.
   Uso:      node ssbots-server.js            (PORT=3000; GAME_FILE=caminho/do/jogo.html; RATE_MS=5000)
   Hospedagem: qualquer serviço Node com WebSocket (Render, Railway, Fly.io, VPS...). Comando de início: node ssbots-server.js
   Regras validadas AQUI (o cliente é tratado como não confiável): destinatário sorteado e fixado pelo servidor, limites e
   anti-spam, transferência em duas fases (o remetente só perde o item depois que o servidor confirma), id único por transferência. */
'use strict';
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=+process.env.PORT||3000,ITEMS=8;
const CFG={lead:450,sOpen:3200,rOpen:3400,enter:5400,exit:5800,land:8600,win:22000,maxText:240,maxItems:2,perMin:+process.env.PER_MIN||6,xTimeout:9000,grace:+process.env.GRACE_MS||40000,rate:+process.env.RATE_MS||5000,rageLink:40000,rageMax:6};
let GAME=process.env.GAME_FILE||'';
if(!GAME){try{const f=fs.readdirSync(__dirname).filter(x=>/^(Ssbots.*|index)\.html$/i.test(x)).map(x=>[x,fs.statSync(path.join(__dirname,x)).mtimeMs]).sort((a,b)=>b[1]-a[1]);if(f[0])GAME=path.join(__dirname,f[0][0])}catch(e){}}
const players=new Map(),msgs=new Map(),xfers=new Map(),ipc=new Map(),now=()=>Date.now(),rid=()=>crypto.randomBytes(8).toString('hex');
/* ---------- WebSocket mínimo (RFC 6455) ---------- */
const GUID='258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const frame=(op,d)=>{const n=d.length;let h;if(n<126)h=Buffer.from([128|op,n]);else if(n<65536){h=Buffer.alloc(4);h[0]=128|op;h[1]=126;h.writeUInt16BE(n,2)}else{h=Buffer.alloc(10);h[0]=128|op;h[1]=127;h.writeBigUInt64BE(BigInt(n),2)}return Buffer.concat([h,d])};
const send=(c,o)=>{if(c&&c.sock&&c.sock.writable&&!c.sock.destroyed)c.sock.write(frame(1,Buffer.from(JSON.stringify(o))))};
const toP=(pid,o)=>{const p=players.get(pid);if(p&&p.c)send(p.c,o)};
const online=()=>[...players.values()].filter(p=>p.c);
const presence=()=>{const m={t:'pres',n:online().length,names:online().map(p=>p.name)};online().forEach(p=>send(p.c,m))};
function parse(c){
  c.rx=now();for(;;){const b=c.buf;if(b.length<2)return;const fin=b[0]&128,op=b[0]&15,mk=b[1]&128;let len=b[1]&127,off=2;
    if(len===126){if(b.length<4)return;len=b.readUInt16BE(2);off=4}else if(len===127){if(b.length<10)return;len=Number(b.readBigUInt64BE(2));off=10}
    if(!mk||len>8192){c.sock.destroy();return}                       // cliente deve mascarar; quadros grandes são recusados
    if(b.length<off+4+len)return;const key=b.slice(off,off+4),pl=Buffer.from(b.slice(off+4,off+4+len));for(let i=0;i<pl.length;i++)pl[i]^=key[i&3];c.buf=b.slice(off+4+len);
    if(op===8){c.sock.end(frame(8,Buffer.alloc(0)));return}
    if(op===9){c.sock.write(frame(10,pl));continue}
    if(op===10){c.alive=true;continue}
    if(op===1||op===0){c.frag=op===1?pl:Buffer.concat([c.frag||Buffer.alloc(0),pl]);if(c.frag.length>8192){c.sock.destroy();return}if(fin){const s=c.frag.toString('utf8');c.frag=null;onMsg(c,s)}}}}
/* ---------- validações ---------- */
const clean=t=>typeof t==='string'?t.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').replace(/\r\n?/g,'\n').replace(/\n{3,}/g,'\n\n').trim().slice(0,CFG.maxText):'';
const cname=(n,pid)=>String(n||'').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,16)||'Visitante-'+pid.slice(0,4).toUpperCase();
/* ---------- estado das entregas ---------- */
function closeMsg(m,why){if(m.closed)return;m.closed=true;clearTimeout(m.timer);
  for(const x of xfers.values())if(x.mid===m.mid&&x.state==='pending')xfEnd(x,'fail','portal_fechou');
  toP(m.from,{t:'pclose',mid:m.mid,why});toP(m.to,{t:'pclose',mid:m.mid,why});setTimeout(()=>{msgs.delete(m.mid)},600000)}
function xfEnd(x,kind,why){if(x.state!=='pending')return;clearTimeout(x.timer);const m=msgs.get(x.mid);x.state=kind==='commit'?'committed':'failed';x.why=why;x.acks=new Set();
  if(kind==='commit'){const o={t:'xcommit',tid:x.tid,mid:x.mid,item:x.item};toP(x.from,o);toP(x.to,o);
    if(m&&!m.closed){m.closeAt=Math.min(m.closeAt,now()+5000);clearTimeout(m.timer);m.timer=setTimeout(()=>closeMsg(m,'fim'),5050)}}
  else{if(m){m.items.delete(x.item);m.n--}const o={t:'xfail',tid:x.tid,mid:x.mid,why};toP(x.from,o);toP(x.to,o)}
  setTimeout(()=>xfers.delete(x.tid),600000)}
function resume(p){                                               // reconexão: reenvia o que ficou pendente (idempotente no cliente)
  const open=[];
  for(const m of msgs.values()){
    if(m.to===p.pid&&!m.seen&&!m.closed){const f=players.get(m.from);send(p.c,{t:'in',mid:m.mid,t0:now(),from:f?f.name:'?',text:m.text,late:true})}
    if(!m.closed&&(m.from===p.pid||m.to===p.pid)&&now()>m.t0)open.push(m.mid)}
  for(const x of xfers.values()){
    if(x.to===p.pid&&x.state==='pending'){const f=players.get(x.from);send(p.c,{t:'xprep',tid:x.tid,mid:x.mid,item:x.item,from:f?f.name:'?'})}
    if(x.state==='committed'&&(x.from===p.pid||x.to===p.pid)&&!x.acks.has(p.pid))send(p.c,{t:'xcommit',tid:x.tid,mid:x.mid,item:x.item})}
  return open}
const qlinks=new Map();
function drop(c){const p=c.p;if(!p||p.c!==c)return;p.c=null;presence();XW.dropped(p);for(const q of players.values())if(q.c&&q!==p)send(q.c,{t:'pleft',pid:p.pid});
  for(const m of [...msgs.values()]){if(m.closed)continue;
    if(m.from===p.pid&&now()>m.t0+CFG.enter-500)closeMsg(m,'saiu');              // remetente saiu com o portal aberto
    else if(m.to===p.pid){if(m.seen)closeMsg(m,'saiu');                            // destinatário saiu depois de ler
      else setTimeout(()=>{const q=players.get(m.to);if(!m.seen&&!m.closed&&!(q&&q.c)){toP(m.from,{t:'mfail',mid:m.mid,why:'destinatario_saiu'});closeMsg(m,'saiu')}},CFG.grace)}}}
/* ===== V2.3 — VERME XBOX: controle remoto + invasão multiplayer =====
   Papéis de cada sessão:  owner = jogador que CONTROLA o verme (invasor)   |   host = jogador cuja loja está sendo visitada.
   O host é a autoridade da cena invadida (itens, Espada Viva, física); o owner é a autoridade do movimento do verme.
   O servidor NÃO confia no cliente: valida propriedade da sessão, destinatário (o outro jogador da mesma mensagem do aviãozinho),
   janela do portal, formato/tamanho de cada campo, frequências (balde PRÓPRIO, separado do limite geral de 3 msg/s) e transferências
   de item (o owner só recebe um item se o host o confirmou na boca do verme). Sessão = 1 por owner, no máx. 2 por host. */
const XW={sess:new Map(),GRACE:+process.env.XW_GRACE_MS||8000,LIFE:+process.env.XW_LIFE_MS||900000,LEAVE_MS:15000,MAXHOST:2,
  MOVE_GAP:55,SNAP_GAP:90,CHAT_GAP:1500,CHAT_MAX:80,ACT_GAP:350,HIT_GAP:220,ENTER_GAP:4000};
const xnum=(v,lo,hi,d)=>{v=+v;return Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):d};
const xr=(v,n)=>{const k=n===2?100:10;return Math.round(v*k)/k};
const xname=n=>String(n||'').normalize('NFKC').replace(/[^\p{L}\p{N} _-]/gu,'').replace(/\s+/g,' ').trim().slice(0,14)||'Verme';
const xtext=t=>typeof t==='string'?t.normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff<>`]/g,'').replace(/\s+/g,' ').trim().slice(0,XW.CHAT_MAX):'';
XW.bucket=c=>{const t=now();c.xt=Math.min(40,(c.xt??40)+(t-(c.xtt||t))/33);c.xtt=t;if(c.xt<1)return false;c.xt--;return true};   // ~30 msg/s sustentado, rajada 40 (só eventos xw*)
XW.get=(o,p,role)=>{const s=XW.sess.get(String(o.sid||''));if(!s||s.st==='ended')return null;
  if(role==='owner'&&s.owner!==p.pid)return null;if(role==='host'&&s.host!==p.pid)return null;
  if(!role&&s.owner!==p.pid&&s.host!==p.pid)return null;return s};
XW.hosting=pid=>{let n=0;for(const s of XW.sess.values())if(s.host===pid&&s.st!=='ended')n++;return n};
XW.gap=(s,k,ms)=>{const t=now();if(t-(s.g[k]||0)<ms)return false;s.g[k]=t;return true};
XW.enter=(c,p,o)=>{                                                   // o verme entra no portal do aviãozinho (mid) rumo ao OUTRO jogador da mensagem
  const fail=why=>send(c,{t:'xwerr',k:'enter',why});const tn=now();
  const m=msgs.get(String(o.mid||''));if(!m||(m.from!==p.pid&&m.to!==p.pid))return fail('mensagem');
  if(m.closed||tn<m.t0+CFG.enter-300||tn>m.closeAt+2000)return fail('portal_fechado');
  if(p.xo&&XW.sess.get(p.xo)&&XW.sess.get(p.xo).st!=='ended')return fail('ja_invadindo');
  if(tn-(p.xwt||0)<XW.ENTER_GAP)return fail('rapido');
  const hid=m.from===p.pid?m.to:m.from,h=players.get(hid);if(!h||!h.c)return fail('destinatario_offline');
  if(XW.hosting(hid)>=XW.MAXHOST)return fail('ocupado');
  p.xwt=tn;const skin=xnum(o.skin,0,2,0)|0,name=xname(o.name);
  const s={sid:rid(),mid:m.mid,owner:p.pid,host:hid,ownerName:p.name,hostName:h.name,skin,name,t0:tn,st:'live',held:null,off:{},g:{},lastM:0,lastS:0,lastC:0,lastH:0};
  XW.sess.set(s.sid,s);p.xo=s.sid;s.life=setTimeout(()=>XW.end(s,'timeout'),XW.LIFE);
  send(c,{t:'xwb',sid:s.sid,mid:s.mid,host:h.name,skin,name});
  send(h.c,{t:'xwi',sid:s.sid,mid:s.mid,skin,name,owner:p.name})};
XW.end=(s,why,x)=>{if(s.st==='ended')return;s.st='ended';clearTimeout(s.life);clearTimeout(s.lt);for(const k in s.off)clearTimeout(s.off[k]);
  const ow=players.get(s.owner);if(ow&&ow.xo===s.sid)ow.xo=null;
  const m={t:'xwend',sid:s.sid,mid:s.mid,why,loot:(x&&x.loot>=0)?x.loot:-1};toP(s.owner,m);toP(s.host,m);   // cada lado sabe QUEM saiu pelo motivo (owner_left / host_left)
  setTimeout(()=>XW.sess.delete(s.sid),20000)};
XW.dropped=p=>{for(const s of XW.sess.values()){if(s.st==='ended')continue;                  // socket de p caiu: carência para reconexão e depois encerra
  const role=s.owner===p.pid?'owner':s.host===p.pid?'host':null;if(!role)continue;
  toP(role==='owner'?s.host:s.owner,{t:'xwoff',sid:s.sid,who:role,on:1});clearTimeout(s.off[p.pid]);
  s.off[p.pid]=setTimeout(()=>XW.end(s,role==='owner'?'owner_left':'host_left'),XW.GRACE)}};
XW.resume=p=>{for(const s of XW.sess.values()){if(s.st==='ended'||s.off[p.pid]===undefined)continue;clearTimeout(s.off[p.pid]);delete s.off[p.pid];
  const role=s.owner===p.pid?'owner':'host';toP(role==='owner'?s.host:s.owner,{t:'xwoff',sid:s.sid,who:role,on:0});
  toP(p.pid,{t:'xwres',sid:s.sid,mid:s.mid,role,skin:s.skin,name:s.name,peer:role==='owner'?s.hostName:s.ownerName,st:s.st})}};
XW.on=(c,p,o)=>{
  switch(o.t){
    case'xwe':if(XW.bucket(c)&&XW.bucket(c))XW.enter(c,p,o);return;
    case'xwm':{const s=XW.get(o,p,'owner');if(!s)return;const t=now();if(t-s.lastM<XW.MOVE_GAP)return;s.lastM=t;         // movimento: só a CABEÇA + estado (o corpo é reconstruído no receptor)
      const mv={t:'xwm',sid:s.sid,q:xnum(o.q,0,1e9,0)|0,x:xr(xnum(o.x,-8,108,50)),y:xr(xnum(o.y,-12,64,30)),a:xr(xnum(o.a,-7,7,0),2),s:xnum(o.s,0,9,0)|0,m:xr(xnum(o.m,0,1,0)),v:xr(xnum(o.v,0,1,0))};
      s.pos={x:mv.x,y:mv.y,a:mv.a,s:mv.s};toP(s.host,mv);return}                     // o servidor guarda a última posição/direção/estado (0 parado,1 anda,2 escava,3 morde,4 atingido,5 entra,6 sai,7 morto)
    case'xws':{const s=XW.get(o,p,'host');if(!s)return;const t=now();if(t-s.lastS<XW.SNAP_GAP)return;s.lastS=t;            // instantâneo da loja visitada (host -> owner): itens, vermes, portais e moedas
      const arr=(a,n,m)=>Array.isArray(a)?a.slice(0,n).filter(r=>Array.isArray(r)&&r.length>=m):[];const wn=v=>typeof v==='string'&&v?xname(v):'';
      const it=arr(o.i,28,4).map(r=>r.slice(0,7).map(v=>Number.isFinite(+v)?Math.round(+v):0));
      const w=arr(o.w,8,7).map(r=>[xnum(r[0],0,1e6,0)|0,xnum(r[1],0,1,0)|0,xnum(r[2],0,30,0)|0,xr(xnum(r[3],-10,110,50)),xr(xnum(r[4],-12,64,30)),xr(xnum(r[5],-7,7,0),2),xnum(r[6],0,9,0)|0,xr(xnum(r[7],0,1,0)),wn(r[8]),xtext(r[9])]);
      const pr=arr(o.p,4,4).map(r=>[xr(xnum(r[0],-10,110,50)),xr(xnum(r[1],-10,70,30)),xnum(r[2],1,3,1)|0,xnum(r[3],0,2,0)|0]);
      const co=arr(o.c,10,3).map(r=>[xr(xnum(r[0],-10,110,50)),xr(xnum(r[1],-10,70,30)),xnum(r[2],0,1,0)|0]);
      const pt=Array.isArray(o.pt)&&o.pt.length>=2?[xr(xnum(o.pt[0],-10,110,50)),xr(xnum(o.pt[1],-10,70,30))]:null;
      toP(s.owner,{t:'xws',sid:s.sid,i:it,w,p:pr,c:co,pt,g:o.g?1:0});return}
    case'xwa':{const s=XW.get(o,p,'owner');if(!s||!XWbk(c,2))return;const k=String(o.k);                                  // ações do owner -> host (o host valida e responde)
      if(k==='grab'){const uid=o.uid|0;if(uid<=0||uid>1e9||s.held||!XW.gap(s,'grab',XW.ACT_GAP))return;toP(s.host,{t:'xwa',sid:s.sid,k:'grab',uid})}
      else if(k==='drop'){if(!XW.gap(s,'drop',XW.ACT_GAP))return;toP(s.host,{t:'xwa',sid:s.sid,k:'drop'})}return}
    case'xwr':{const s=XW.get(o,p,'host');if(!s)return;const k=String(o.k);                                              // resposta do host (validação da posse do item)
      if(k==='grab'){const ok=o.ok===true&&Number.isInteger(o.idx)&&o.idx>=-1&&o.idx<ITEMS&&!s.held;if(ok)s.held={uid:o.uid|0,idx:o.idx};      // idx -1 = item FIXO da loja (carregável, mas nunca transferível)
        toP(s.owner,{t:'xwr',sid:s.sid,k:'grab',ok,uid:o.uid|0,idx:ok?o.idx:-1})}
      else if(k==='drop'){s.held=null;toP(s.owner,{t:'xwr',sid:s.sid,k:'drop',uid:o.uid|0,why:String(o.why||'').replace(/[^\w]/g,'').slice(0,12)})}return}
    case'xwh':{const s=XW.get(o,p,'host');if(!s)return;const k=['sword','poke','item'].includes(o.k)?o.k:'poke';if(!XW.gap(s,'h'+k,XW.HIT_GAP))return;   // impacto/toque no verme (host -> owner)
      toP(s.owner,{t:'xwh',sid:s.sid,k,j:xnum(o.j,0,13,0)|0,x:xr(xnum(o.x,-10,110,50)),y:xr(xnum(o.y,-10,70,30)),sk:xnum(o.sk,0,40,0)|0,d:xr(xnum(o.d,-1,1,0))});return}
    case'xwc':{const s=XW.get(o,p,'owner');if(!s)return;const text=xtext(o.text);if(!text)return;                      // balão de fala: sanitizado, limitado e com intervalo
      if(!XW.gap(s,'chat',XW.CHAT_GAP))return send(c,{t:'xwerr',k:'chat',why:'rapido'});
      s.lastC=now();s.lastText=text;const m={t:'xwc',sid:s.sid,text,from:s.name};toP(s.owner,m);toP(s.host,m);return}          // estado de comunicação
    case'xwx':{const s=XW.get(o,p,'owner');if(!s||s.st!=='live')return;s.st='leaving';                                    // owner pede para voltar pelo portal
      s.lt=setTimeout(()=>XW.end(s,'returned',{}),XW.LEAVE_MS);toP(s.host,{t:'xwl',sid:s.sid});return}
    case'xwd':{const s=XW.get(o,p,'host');if(!s||s.st!=='leaving')return;                                                // host confirma a saída; item só é entregue se coincide com o confirmado na boca
      const idx=Number.isInteger(o.loot)?o.loot:-1,loot=(s.held&&idx>=0&&idx===s.held.idx)?idx:-1;s.held=null;XW.end(s,'returned',{loot});return}
    case'xwbye':{const s=XW.get(o,p);if(!s)return;XW.end(s,s.owner===p.pid?'owner_left':'host_left');return}              // fechou a aba/página: encerra na hora (sem carência)
    case'xwq':{for(const s of XW.sess.values())if(s.st!=='ended'&&(s.owner===p.pid||s.host===p.pid))return send(c,{t:'xwres',sid:s.sid,mid:s.mid,role:s.owner===p.pid?'owner':'host',skin:s.skin,name:s.name,peer:s.owner===p.pid?s.hostName:s.ownerName,st:s.st});
      return send(c,{t:'xwres',sid:'',role:'',st:'none'})}
  }};
const XWbk=(c,n)=>{while(n-->0)if(!XW.bucket(c))return false;return true};

function onMsg(c,s){
  if(s.length>4096)return c.sock.destroy();
  if(s.charCodeAt(1)===34&&s.startsWith('{"t":"xw')){                                       // V2.3: eventos do Verme Xbox têm balde de frequência PRÓPRIO (não consomem os 3 msg/s gerais)
    if(!c.p||s.length>2800||!XW.bucket(c))return;let q;try{q=JSON.parse(s)}catch(e){return}if(q&&typeof q==='object')XW.on(c,c.p,q);return}
  const tk=now();c.tok=Math.min(30,(c.tok??30)+(tk-(c.tt||tk))/330);c.tt=tk;if(--c.tok<0)return;      // ~3 msgs/s sustentado (rajada 30)
  let o;try{o=JSON.parse(s)}catch(e){return}if(!o||typeof o!=='object')return;
  if(o.t==='hello'){
    if(c.p)return;const pid=String(o.pid||'');if(!/^[a-f0-9]{16,32}$/.test(pid)){send(c,{t:'err',why:'pid'});return c.sock.destroy()}
    let p=players.get(pid);if(p&&p.c&&p.c!==c){send(p.c,{t:'err',why:'outra_sessao'});const old=p.c;p.c=null;old.sock.destroy()}
    if(!p){p={pid,name:'',c:null,times:[],lastText:'',lastAt:0};players.set(pid,p)}
    p.name=cname(o.name,pid);p.c=c;c.p=p;const open=resume(p);
    send(c,{t:'welcome',pid,name:p.name,now:now(),n:online().length,cfg:CFG,open});presence();XW.resume(p);return}
  const p=c.p;if(!p)return;
  switch(o.t){
    case'ping':send(c,{t:'pong',c:o.c,s:now()});break;
    case'send':{
      const text=clean(o.text);if(!text)return send(c,{t:'err',why:'vazio'});
      const tn=now();p.times=p.times.filter(x=>tn-x<60000);
      if(p.times.length&&tn-p.times[p.times.length-1]<CFG.rate)return send(c,{t:'err',why:'rapido'});
      if(p.times.length>=CFG.perMin)return send(c,{t:'err',why:'muitas'});
      if(text===p.lastText&&tn-p.lastAt<60000)return send(c,{t:'err',why:'repetida'});
      const list=online().filter(x=>x.pid!==p.pid);if(!list.length)return send(c,{t:'nor'});
      const dst=list[crypto.randomInt(list.length)];p.times.push(tn);p.lastText=text;p.lastAt=tn;
      const m={mid:rid(),from:p.pid,to:dst.pid,text,t0:tn+CFG.lead,closeAt:tn+CFG.lead+CFG.exit+CFG.win,seen:false,closed:false,items:new Set(),n:0};
      msgs.set(m.mid,m);m.timer=setTimeout(()=>closeMsg(m,'tempo'),m.closeAt-tn+50);
      send(c,{t:'ack',mid:m.mid,t0:m.t0,to:dst.name});send(dst.c,{t:'in',mid:m.mid,t0:m.t0,from:p.name,text});break}
    case'seen':{const m=msgs.get(String(o.mid));if(m&&m.to===p.pid)m.seen=true;break}
    case'pdone':{const m=msgs.get(String(o.mid));if(m&&m.from===p.pid)closeMsg(m,'fim');break}
    case'xreq':{
      const tid=String(o.tid||'');if(!/^[a-f0-9]{8,32}$/.test(tid))return send(c,{t:'err',why:'tid'});
      const ex=xfers.get(tid);if(ex){if(ex.from!==p.pid)return send(c,{t:'err',why:'tid'});return send(c,{t:'xst',tid,st:ex.state,why:ex.why})}   // repetição: não cria outra transferência
      const m=msgs.get(String(o.mid)),item=o.item,fail=why=>send(c,{t:'xfail',tid,mid:o.mid,why});
      if(!m||m.from!==p.pid)return fail('mensagem');
      const tn=now();if(m.closed||tn<m.t0+CFG.enter-300||tn>m.closeAt)return fail('portal_fechado');
      if(!Number.isInteger(item)||item<0||item>=ITEMS)return fail('item');
      if(m.n>=CFG.maxItems)return fail('limite');
      const dst=players.get(m.to);if(!dst||!dst.c)return fail('destinatario_offline');
      m.items.add(item);m.n++;const x={tid,mid:m.mid,from:p.pid,to:m.to,item,state:'pending',ts:tn,acks:new Set()};xfers.set(tid,x);
      send(dst.c,{t:'xprep',tid,mid:m.mid,item,from:p.name});x.timer=setTimeout(()=>xfEnd(x,'fail','tempo'),CFG.xTimeout);break}
    case'xready':{const x=xfers.get(String(o.tid));if(!x||x.to!==p.pid||x.state!=='pending')return;
      if(o.ok===true)xfEnd(x,'commit');else xfEnd(x,'fail',String(o.why||'recusado').replace(/[^\w]/g,'').slice(0,20));break}
    case'wsend':{const m=msgs.get(String(o.mid));if(!m||(m.from!==p.pid&&m.to!==p.pid))return;const tn=now();   // verme visitante: repassa ao outro jogador da mesma mensagem
      if(tn-(p.wt||0)<3000||tn>m.closeAt+20000)return send(c,{t:'wlost',mid:m.mid});p.wt=tn;
      const q=players.get(m.from===p.pid?m.to:m.from);if(!q||!q.c)return send(c,{t:'wlost',mid:m.mid});
      send(q.c,{t:'wrecv',mid:m.mid,skin:(o.skin|0)&31,own:(Array.isArray(o.own)?o.own:[]).filter(Number.isInteger).slice(0,8),from:p.name});break}
    case'wsteal':{const m=msgs.get(String(o.mid));if(!m||(m.from!==p.pid&&m.to!==p.pid))return;const q=players.get(m.from===p.pid?m.to:m.from),it=Number.isInteger(o.item)&&o.item>=0&&o.item<ITEMS?o.item:-1;
      if(q&&q.c)send(q.c,{t:'wret',mid:m.mid,item:it,skin:(o.skin|0)&31});break}
    case'ssend':{const m=msgs.get(String(o.mid));if(!m||(m.from!==p.pid&&m.to!==p.pid))return;const tn=now();   // espada viva atravessa o portal: repassa ao outro jogador
      if(tn-(p.stt||0)<3000||tn>m.closeAt+20000)return send(c,{t:'slost',mid:m.mid});p.stt=tn;
      const q=players.get(m.from===p.pid?m.to:m.from);if(!q||!q.c)return send(c,{t:'slost',mid:m.mid});
      send(q.c,{t:'srecv',mid:m.mid,own:String(o.own||'').slice(0,24),skin:o.skin|0,name:String(o.name||'').slice(0,16)});break}
    case'rsend':{const tn2=now();if(tn2-(p.rst||0)<4000)return send(c,{t:'slost',mid:''});p.rst=tn2;   // espada furiosa: portal vermelho para um jogador aleatório
      const cs=[...players.values()].filter(q=>q!==p&&q.c);if(!cs.length)return send(c,{t:'slost',mid:''});
      const v=cs[Math.random()*cs.length|0],own=String(o.own||'').slice(0,24),lid=String(o.id||'');let id='',peer='';
      if(/^[a-f0-9]{6,12}$/.test(lid)){   // V2.1: o portal vermelho liga o jogador sorteado ao dono da espada (ou a quem abriu o portal) por rageLink ms; o sorteado manda itens com 'qitem' (até rageMax)
        const ow=players.get(own),dst=(ow&&ow.c&&ow!==v)?ow:p;
        if(dst!==v){qlinks.set(lid,{a:dst.pid,b:v.pid,exp:tn2+CFG.rageLink,r:1,n:0});id=lid;peer=dst.pid;for(const [k,l] of qlinks)if(l.exp<tn2)qlinks.delete(k)}}
      send(v.c,{t:'rrecv',own,skin:o.skin|0,name:String(o.name||'').slice(0,16),id,peer});break}
    case'qopen':{const tn=now(),id=String(o.id||'').slice(0,12);if(tn-(p.qt||0)<1200)return send(c,{t:'qfail',id});p.qt=tn;let q=null;   // portal roxo da codorna: liga dois jogadores por 18 s
      if(o.to){const t=players.get(String(o.to));if(!t||!t.c||t===p)return send(c,{t:'qfail',id});q=t}
      else{const cs=[...players.values()].filter(x=>x!==p&&x.c);if(cs.length)q=cs[Math.random()*cs.length|0]}
      if(!q)return send(c,{t:'qfail',id});qlinks.set(id,{a:p.pid,b:q.pid,exp:tn+26000});for(const [k,v] of qlinks)if(v.exp<tn)qlinks.delete(k);
      send(c,{t:'qlink',id,peer:q.pid});send(q.c,{t:'qin',id,peer:p.pid,name:p.name});break}
    case'qgo':case'qitem':{const id=String(o.id||''),l=qlinks.get(id);if(!l||l.exp<now()||(l.a!==p.pid&&l.b!==p.pid))return;const q=players.get(l.a===p.pid?l.b:l.a);if(!q||!q.c)return send(c,{t:'qfail',id});
      if(l.r&&(o.t==='qgo'||p.pid!==l.b))return;                                   // V2.1: ligação do portal vermelho só leva itens, e só do jogador sorteado para o dono da espada
      if(o.t==='qgo'){const d=o.data||{};send(q.c,{t:'qarr',id,kind:String(o.kind||'').slice(0,8),data:{own:String(d.own||'').slice(0,24),name:String(d.name||'').slice(0,16),skin:d.skin|0,ex:d.ex?1:0,aff:d.aff|0}})}
      else{let it=(Array.isArray(o.items)?o.items:[]).filter(i=>Number.isInteger(i)&&i>=0&&i<ITEMS).slice(0,8);
        if(l.r){it=it.slice(0,Math.max(0,CFG.rageMax-l.n));if(!it.length)return;l.n+=it.length}   // portal vermelho: no máximo rageMax itens por ligação
        send(q.c,{t:'qitems',id,items:it,r:l.r?1:0})}break}
    case'xack':{const x=xfers.get(String(o.tid));if(x&&x.acks&&(x.from===p.pid||x.to===p.pid))x.acks.add(p.pid);break}
    case'xstat':{const x=xfers.get(String(o.tid));send(c,{t:'xst',tid:String(o.tid),st:x&&x.from===p.pid?x.state:'desconhecida',why:x&&x.why});break}
    default:if(typeof o.t==='string'&&o.t.startsWith('xw'))XW.on(c,p,o)
  }}
/* ---------- HTTP + upgrade ---------- */
const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0];
  if(u==='/health'){r.writeHead(200,{'content-type':'text/plain'});return r.end('ok '+online().length)}
  if((u==='/'||u==='/index.html')&&GAME&&fs.existsSync(GAME)){r.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-cache'});return fs.createReadStream(GAME).pipe(r)}
  r.writeHead(404,{'content-type':'text/plain; charset=utf-8'});r.end(u==='/'?'Coloque o HTML do jogo (Ssbots*.html ou index.html) ao lado deste arquivo, ou use GAME_FILE=caminho.':'404')});
srv.on('upgrade',(q,sock)=>{
  if(q.url.split('?')[0]!=='/ws'||!q.headers['sec-websocket-key']||String(q.headers.upgrade).toLowerCase()!=='websocket'){return sock.destroy()}
  const ip=String(q.headers['x-forwarded-for']||sock.remoteAddress).split(',')[0].trim();if((ipc.get(ip)||0)>=12){sock.write('HTTP/1.1 429 Too Many Requests\r\n\r\n');return sock.destroy()}
  ipc.set(ip,(ipc.get(ip)||0)+1);
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+crypto.createHash('sha1').update(q.headers['sec-websocket-key']+GUID).digest('base64')+'\r\n\r\n');
  const c={sock,buf:Buffer.alloc(0),alive:true,p:null};sock.setNoDelay(true);
  sock.on('data',d=>{c.buf=Buffer.concat([c.buf,d]);parse(c)});
  sock.on('end',()=>sock.destroy());   // V2.3
  sock.on('close',()=>{ipc.set(ip,Math.max(0,(ipc.get(ip)||1)-1));drop(c)});sock.on('error',()=>{})});
setInterval(()=>{for(const p of online()){if(!p.c.alive){p.c.sock.destroy();continue}p.c.alive=false;p.c.sock.write(frame(9,Buffer.alloc(0)))}},15000).unref();
setInterval(presence,10000).unref();
setInterval(()=>{const tn=now();for(const s of XW.sess.values()){if(s.st==='ended')continue;for(const pid of [s.owner,s.host]){const p=players.get(pid);if(!p||!p.c||!p.c.sock.writable)continue;if(tn-(p.c.rx||tn)>10000){p.c.sock.destroy();continue}p.c.sock.write(frame(9,Buffer.alloc(0)))}}},3000).unref();   // V2.3
srv.listen(PORT,()=>console.log('SSBOTS multiplayer em http://localhost:'+PORT+'  (jogo: '+(GAME?path.basename(GAME):'NÃO ENCONTRADO')+')'));
