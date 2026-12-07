#!/usr/bin/env node
/* SSBOTS — servidor do multiplayer online (correspondência, portais e transferência de itens).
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
  for(;;){const b=c.buf;if(b.length<2)return;const fin=b[0]&128,op=b[0]&15,mk=b[1]&128;let len=b[1]&127,off=2;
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
function drop(c){const p=c.p;if(!p||p.c!==c)return;p.c=null;presence();for(const q of players.values())if(q.c&&q!==p)send(q.c,{t:'pleft',pid:p.pid});
  for(const m of [...msgs.values()]){if(m.closed)continue;
    if(m.from===p.pid&&now()>m.t0+CFG.enter-500)closeMsg(m,'saiu');              // remetente saiu com o portal aberto
    else if(m.to===p.pid){if(m.seen)closeMsg(m,'saiu');                            // destinatário saiu depois de ler
      else setTimeout(()=>{const q=players.get(m.to);if(!m.seen&&!m.closed&&!(q&&q.c)){toP(m.from,{t:'mfail',mid:m.mid,why:'destinatario_saiu'});closeMsg(m,'saiu')}},CFG.grace)}}}
function onMsg(c,s){
  if(s.length>4096)return c.sock.destroy();
  const tk=now();c.tok=Math.min(30,(c.tok??30)+(tk-(c.tt||tk))/330);c.tt=tk;if(--c.tok<0)return;      // ~3 msgs/s sustentado (rajada 30)
  let o;try{o=JSON.parse(s)}catch(e){return}if(!o||typeof o!=='object')return;
  if(o.t==='hello'){
    if(c.p)return;const pid=String(o.pid||'');if(!/^[a-f0-9]{16,32}$/.test(pid)){send(c,{t:'err',why:'pid'});return c.sock.destroy()}
    let p=players.get(pid);if(p&&p.c&&p.c!==c){send(p.c,{t:'err',why:'outra_sessao'});const old=p.c;p.c=null;old.sock.destroy()}
    if(!p){p={pid,name:'',c:null,times:[],lastText:'',lastAt:0};players.set(pid,p)}
    p.name=cname(o.name,pid);p.c=c;c.p=p;const open=resume(p);
    send(c,{t:'welcome',pid,name:p.name,now:now(),n:online().length,cfg:CFG,open});presence();return}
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
  sock.on('close',()=>{ipc.set(ip,Math.max(0,(ipc.get(ip)||1)-1));drop(c)});sock.on('error',()=>{})});
setInterval(()=>{for(const p of online()){if(!p.c.alive){p.c.sock.destroy();continue}p.c.alive=false;p.c.sock.write(frame(9,Buffer.alloc(0)))}},15000).unref();
setInterval(presence,10000).unref();
srv.listen(PORT,()=>console.log('SSBOTS multiplayer em http://localhost:'+PORT+'  (jogo: '+(GAME?path.basename(GAME):'NÃO ENCONTRADO')+')'));
