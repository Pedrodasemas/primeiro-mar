// Servidor do Primeiro Mar: serve o jogo e sincroniza os jogadores por sala (ID). Sem dependências: só o Node.js (v16+).
// Uso:  node server.js        (porta 3000, ou a variável PORT)
'use strict';
const http=require('http'),fs=require('fs'),path=require('path');
const PORT=+process.env.PORT||3000,ROOT=__dirname,MAX_ROOM=64,MAX_BODY=4096,STALE=30000;
const rooms=new Map(); // nome -> Map(id -> {p, res, seen, dirty})
const RN=/^[a-z0-9][a-z0-9_.-]{0,47}$/,ID=/^[a-z0-9]{6,32}$/;
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml','.css':'text/css'};
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
const send=(res,code,body,h={})=>{res.writeHead(code,{...cors,...h});res.end(body)};
function room(n){let r=rooms.get(n);if(!r){r=new Map();rooms.set(n,r)}return r}
function drop(n,id,why){const r=rooms.get(n);if(!r||!r.has(id))return;const c=r.get(id);r.delete(id);try{c.res.end()}catch(e){}
  for(const[,o]of r){(o.left||(o.left=[])).push(id)}if(!r.size)rooms.delete(n)}
http.createServer((req,res)=>{
  const u=new URL(req.url,'http://x');
  if(req.method==='OPTIONS')return send(res,204,'');
  if(u.pathname==='/health')return send(res,200,JSON.stringify({ok:'primeiro-mar',rooms:rooms.size}),{'Content-Type':'application/json'});
  if(u.pathname==='/events'){const n=u.searchParams.get('room')||'',id=u.searchParams.get('id')||'';
    if(!RN.test(n)||!ID.test(id))return send(res,400,'bad');const r=room(n);
    if(!r.has(id)&&r.size>=MAX_ROOM)return send(res,429,'sala cheia');
    res.writeHead(200,{...cors,'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform',Connection:'keep-alive','X-Accel-Buffering':'no'});
    const peers={};for(const[k,c]of r)peers[k]=c.p;res.write('retry: 1500\nevent: snap\ndata: '+JSON.stringify({peers})+'\n\n');
    r.set(id,{p:{},res,seen:Date.now(),dirty:false,left:[]});
    res.on('close',()=>drop(n,id));return}
  if(u.pathname==='/presence'&&req.method==='POST'){const n=u.searchParams.get('room')||'',id=u.searchParams.get('id')||'';
    if(!RN.test(n)||!ID.test(id))return send(res,400,'bad');let b='';
    req.on('data',d=>{b+=d;if(b.length>MAX_BODY){b='';req.destroy()}});
    req.on('end',()=>{const r=rooms.get(n),c=r&&r.get(id);if(!c)return send(res,404,'sem conexão');
      try{const p=JSON.parse(b);if(!p||typeof p!=='object'||Array.isArray(p))throw 0;c.p=p;c.seen=Date.now();c.dirty=true;send(res,204,'')}catch(e){send(res,400,'json')}});return}
  /* arquivos estáticos (o jogo) */
  let f=u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname);f=path.normalize(f).replace(/^(\.\.[\/\\])+/,'');
  const full=path.join(ROOT,f);if(!full.startsWith(ROOT)||path.basename(full)==='server.js')return send(res,404,'não encontrado');
  fs.readFile(full,(e,d)=>e?send(res,404,'não encontrado'):send(res,200,d,{'Content-Type':TYPES[path.extname(full)]||'application/octet-stream','Cache-Control':'no-cache'}));
}).listen(PORT,()=>console.log('Primeiro Mar rodando em http://localhost:'+PORT));
/* envia as mudanças em lote (10x por segundo) e limpa quem sumiu */
setInterval(()=>{const now=Date.now();
  for(const[n,r]of rooms){for(const[id,c]of r)if(now-c.seen>STALE)drop(n,id);
    const u={};let any=false;for(const[id,c]of r)if(c.dirty){u[id]=c.p;c.dirty=false;any=true}
    for(const[id,c]of r){const l=c.left;c.left=[];const own=any?Object.fromEntries(Object.entries(u).filter(([k])=>k!==id)):{};
      if(Object.keys(own).length||l.length)try{c.res.write('event: upd\ndata: '+JSON.stringify({u:own,l})+'\n\n')}catch(e){}}}
},100);
setInterval(()=>{for(const r of rooms.values())for(const c of r.values())try{c.res.write(': ping\n\n');}catch(e){}},15000);
