// Padel Doppel- und Einzelcourts – Server – keine Abhängigkeiten.  Start:  node server.js   (Port: PORT, Standard 8081)
// Liefert index.html aus und speichert Turnierstände pro Turnier-Code als JSON-Datei in ./data
const http=require("http"),fs=require("fs"),path=require("path"),os=require("os");
const PORT=+process.env.PORT||8081,DIR=path.join(__dirname,"data"),MAX=1024*1024;
const CODE=/^[A-Za-z0-9]{4,32}$/;
fs.mkdirSync(DIR,{recursive:true});
const file=c=>path.join(DIR,c.toUpperCase()+".json");
const send=(res,st,obj,type="application/json; charset=utf-8")=>{res.writeHead(st,{"Content-Type":type,"Cache-Control":"no-store"});res.end(typeof obj==="string"?obj:JSON.stringify(obj))};
const read=c=>{try{return JSON.parse(fs.readFileSync(file(c),"utf8"))}catch(e){return null}};
const write=(c,o)=>{const f=file(c),t=f+".tmp";fs.writeFileSync(t,JSON.stringify(o));fs.renameSync(t,f)};

http.createServer((req,res)=>{
  const url=new URL(req.url,"http://x"),p=url.pathname;
  if(req.method==="GET"&&(p==="/"||p==="/index.html"))
    return send(res,200,fs.readFileSync(path.join(__dirname,"index.html"),"utf8"),"text/html; charset=utf-8");
  const m=p.match(/^\/api\/t\/([^/]+)$/);
  if(!m||!CODE.test(m[1]))return send(res,404,{error:"not found"});
  const code=m[1];
  if(req.method==="GET"){const d=read(code);return d?send(res,200,d):send(res,404,{error:"unbekannter Code"})}
  if(req.method==="PUT"){
    let body="",big=false;
    req.on("data",ch=>{body+=ch;if(body.length>MAX){big=true;req.destroy()}});
    req.on("end",()=>{
      if(big)return;
      let j;try{j=JSON.parse(body)}catch(e){return send(res,400,{error:"ungültiges JSON"})}
      if(!j||typeof j.state!=="object"||j.state===null||!Array.isArray(j.state.players))return send(res,400,{error:"ungültiger Stand"});
      const cur=read(code);
      if(cur&&cur.rev!==j.rev)return send(res,409,cur);          // jemand war schneller
      const next={rev:(cur?cur.rev:0)+1,state:j.state,updated:new Date().toISOString()};
      try{write(code,next)}catch(e){return send(res,500,{error:"Speichern fehlgeschlagen"})}
      send(res,200,{rev:next.rev});
    });
    return;
  }
  send(res,405,{error:"method not allowed"});
}).listen(PORT,"0.0.0.0",()=>{
  console.log(`Padel Doppel- und Einzelcourts läuft:\n  lokal:  http://localhost:${PORT}`);
  Object.values(os.networkInterfaces()).flat().filter(i=>i.family==="IPv4"&&!i.internal).forEach(i=>console.log(`  WLAN:   http://${i.address}:${PORT}   (für Handy/Tablet im gleichen Netz)`));
  console.log("Daten liegen in: "+DIR);
});
