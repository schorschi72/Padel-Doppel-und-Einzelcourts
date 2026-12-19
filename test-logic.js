// Aufruf: node test-logic.js   (liest die Logik direkt aus index.html)
const fs=require("fs"),path=require("path"),assert=require("assert");
const html=fs.readFileSync(path.join(__dirname,"index.html"),"utf8");
const code=html.split("/* LOGIC START */")[1].split("/* LOGIC END */")[0];
const make=S=>new Function("S","PTS",code+";return{activeIds,leaveTournament,joinTournament,wcEff,tieList,calc,parseList,standings,drawRound,roundComplete,totalRounds,sortedStand,pickSingles,sgEff,courtName,T,MODE};")(S,{w:1,l:0});

let checks=0;const ok=(c,m)=>{checks++;assert.ok(c,m)};
const rnd=n=>Math.floor(Math.random()*n);
const configs=[[12,3,0],[14,3,0],[16,3,0],[16,4,0],[9,2,0],[20,4,0],[14,3,1],[16,3,1],[16,3,2],[18,3,2],[10,2,1],[11,2,1],[24,4,3],[6,1,1]];

function independentStandings(S){ // unabhängige Neuberechnung
  const st={};S.roster.forEach(id=>st[id]={pts:0,gf:0,ga:0});
  for(const r of S.rounds){if(!r.done)continue;
    r.wild.forEach(id=>st[id].pts+=1);
    for(const b of r.boxes){const[x,y]=b.score;
      [[b.teams[0],x,y],[b.teams[1],y,x]].forEach(([t,f,g])=>t.forEach(id=>{st[id].gf+=f;st[id].ga+=g;st[id].pts+=f>g?1:0}))}}
  return st;
}
const key=s=>[s.pts,s.gf-s.ga,s.gf];
const cmp=(a,b)=>{for(let i=0;i<3;i++)if(a[i]!==b[i])return a[i]-b[i];return 0};

for(const[n,boxes,sing]of configs){
  const gaps={};
  for(let rep=0;rep<30;rep++){
    const players=Array.from({length:n},(_,i)=>({id:i+1,name:"N"+(i+1),absent:false,g:["f","m",""][rep%3===2&&i%5===0?2:i%2]}));
    const S={players,roster:players.map(p=>p.id),nb:boxes,boxes,ns:sing,singles:sing,roundMin:12,total:105,buffer:5,rounds:[],finished:false,started:true};
    const L=make(S);
    const c=L.calc(n,boxes,sing,12,105,5);
    ok(c.nb===boxes&&c.ns===sing&&c.play===boxes*4+sing*2&&c.k===n-c.play,`calc ${n}/${boxes}`);
    const tot=L.totalRounds();ok(tot===8,"Rundenzahl 8");
    const wcCount={};S.roster.forEach(id=>wcCount[id]=0);
    for(let r=0;r<tot;r++){
      const rd=L.drawRound(S.rounds);S.rounds.push(rd);
      // jeder genau einmal
      const all=[...rd.wild,...rd.boxes.flatMap(b=>b.players)];
      ok(all.length===n&&new Set(all).size===n&&S.roster.every(id=>all.includes(id)),`einmal pro Runde ${n}/${boxes} r${r}`);
      const D=rd.boxes.filter(b=>!b.single),E=rd.boxes.filter(b=>b.single);
      ok(D.length===boxes&&E.length===sing&&D.every(b=>b.players.length===4)&&E.every(b=>b.players.length===2&&b.teams.length===2&&b.teams.every(t=>t.length===1)),"Courts voll");
      ok(rd.boxes.every((b,i)=>!b.single===(i<boxes)),"Doppel vor Einzel");
      if(sing)ok(L.courtName(rd,boxes)==="Einzelcourt 1","Courtname");
      if(r>0)E.forEach(b=>{const p=L.sortedStand().map(s=>s.id),x=b.players.map(id=>p.indexOf(id)+1).sort((a,b)=>a-b),g=x[1]-x[0];ok(x+""===b.places+"","Plätze angezeigt");gaps[g]=(gaps[g]||0)+1});
      ok(rd.wild.length===n-boxes*4-sing*2,"Wildcardzahl");
      // Wildcard-Fairness: niemand zweite, bevor alle eine hatten
      const before={...wcCount};
      const minBefore=Math.min(...Object.values(before));
      rd.wild.forEach(id=>{ok(before[id]===minBefore,"Wildcard nur an Personen mit Minimum");});
      rd.wild.forEach(id=>wcCount[id]++);
      const vals=Object.values(wcCount);ok(Math.max(...vals)-Math.min(...vals)<=1,"Wildcard fair");
      // Teams in Box: jedes Paar aus der Box, 2 Teams
      D.forEach(b=>{
        ok(new Set(b.teams.flat()).size===4&&b.teams.flat().every(id=>b.players.includes(id)),"Teams aus Box");
        const g=b.players.map(id=>players[id-1].g),isMix=g.filter(x=>x==="f").length===2&&g.filter(x=>x==="m").length===2;
        ok(b.mixed===isMix,"mixed-Flag");
        if(isMix)ok(b.teams.every(t=>players[t[0]-1].g!==players[t[1]-1].g),"Mixed wirklich gemixt");
      });
      // Einteilung nach Rangliste (ab Runde 2)
      if(r>0){
        const st=independentStandings(S);
        for(let i=0;i<boxes-1;i++){
          const lo=Math.min(...rd.boxes[i].players.map(id=>0)),a=rd.boxes[i].players.map(id=>key({pts:st[id].pts,gf:st[id].gf,ga:st[id].ga})),bb=rd.boxes[i+1].players.map(id=>key(st[id]));
          const minA=a.reduce((m,x)=>cmp(x,m)<0?x:m),maxB=bb.reduce((m,x)=>cmp(x,m)>0?x:m);
          ok(cmp(minA,maxB)>=0,`Box ${i+1} stärker als Box ${i+2}`);
        }
      }
      ok(!L.roundComplete(rd),"nicht ausgefüllt");
      rd.boxes.forEach(b=>{b.score=[3,3]});ok(!L.roundComplete(rd),"Gleichstand blockiert");ok(L.tieList(S.rounds).length===boxes+sing,"tieList");rd.boxes.forEach(b=>{let x=rnd(8),y=rnd(8);if(x===y)y=x+1;b.score=[x,y]});
      ok(L.roundComplete(rd),"ausgefüllt");rd.done=true;
      // Ranking stimmt
      const st=independentStandings(S),mine=L.standings();
      S.roster.forEach(id=>ok(mine[id].pts===st[id].pts&&mine[id].gf===st[id].gf&&mine[id].ga===st[id].ga,"standings"));
      const ss=L.sortedStand();for(let i=1;i<ss.length;i++)ok(cmp(key(ss[i-1]),key(ss[i]))>=0,"sortiert");
    }
    // Einzel gleichmässig verteilt, Spalte in der Rangliste stimmt
    const sc=L.sgEff(S.roster,S.rounds),sv=Object.values(sc),sd=L.standings();
    ok(Math.max(...sv)-Math.min(...sv)<=2,"Einzel gleichmässig: "+sv);
    S.roster.forEach(id=>ok(sd[id].sg===sc[id],"Einzelzähler"));
    // Nachträgliche Änderung
    const rr=S.rounds[rnd(S.rounds.length)];rr.boxes[0].score=[rnd(10)+1,0];
    const st=independentStandings(S),mine=L.standings();
    S.roster.forEach(id=>ok(mine[id].pts===st[id].pts&&mine[id].gf===st[id].gf&&mine[id].ga===st[id].ga,"standings nach Änderung"));
    // Nach 8 Runden: Wildcards pro Person plausibel
    const mn=Math.floor(tot*(n-boxes*4-sing*2)/n),mx=Math.ceil(tot*(n-boxes*4-sing*2)/n);
    Object.values(wcCount).forEach(v=>ok(v>=mn&&v<=mx,`WC-Verteilung ${v} in ${mn}..${mx}`));
  }
  console.log(`OK ${n} Spieler / ${boxes} Doppel + ${sing} Einzel`,sing?"Platzabstand Einzelgegner: "+JSON.stringify(gaps):"");
}

// Spieler raus-/reinnehmen während des Turniers
for(const[n0,boxes,sing]of[[14,3,0],[16,4,0],[12,3,0],[20,4,0],[14,3,1],[16,3,2],[18,3,2]]){
  for(let rep=0;rep<40;rep++){
    const players=Array.from({length:n0+6},(_,i)=>({id:i+1,name:"N"+(i+1),absent:i>=n0,g:i%2?"f":"m"}));
    const S={players,roster:players.slice(0,n0).map(p=>p.id),out:[],base:{},baseS:{},nb:boxes,boxes,ns:sing,singles:sing,roundMin:12,total:105,buffer:5,rounds:[],finished:false,started:true};
    const L=make(S);
    for(let r=0;r<8;r++){
      if(r===0)S.rounds.push(L.drawRound([]));
      else{
        // zwischen den Runden zufällig raus/rein
        for(let m=0;m<rnd(3);m++){
          const act=L.activeIds(),spare=players.map(p=>p.id).filter(id=>!act.includes(id));
          if(Math.random()<.5){const id=act[rnd(act.length)],res=L.leaveTournament(id);ok(res.ok===(act.length>4),"leave Regel")}
          else if(spare.length){ok(L.joinTournament(spare[rnd(spare.length)]).ok,"join")}
        }
        const before=L.activeIds(),cnt=L.wcEff(before,S.rounds),min=Math.min(...before.map(id=>cnt[id]));
        S.rounds.push(L.drawRound(S.rounds));
        const w=S.rounds[S.rounds.length-1].wild;
        if(w.length){const mx=Math.max(...w.map(id=>cnt[id]));before.filter(id=>!w.includes(id)).forEach(id=>ok(cnt[id]>=mx,"Wildcard geht an die mit den wenigsten (inkl. Beitritt)"))}
      }
      let rd=S.rounds[S.rounds.length-1];
      // Runde ohne Resultate: Austritt/Beitritt -> sofort neu ausgelost
      if(Math.random()<.4){
        const act=L.activeIds(),spare=players.map(p=>p.id).filter(id=>!act.includes(id));
        if(act.length>4&&Math.random()<.5){const id=act[rnd(act.length)];ok(L.leaveTournament(id).redrawn,"Neuauslosung (raus)");rd=S.rounds[S.rounds.length-1];ok(![...rd.wild,...rd.boxes.flatMap(b=>b.players)].includes(id),"Person nicht mehr in Runde")}
        else if(spare.length){ok(L.joinTournament(spare[0]).redrawn,"Neuauslosung (rein)");rd=S.rounds[S.rounds.length-1]}
      }
      const act=L.activeIds(),all=[...rd.wild,...rd.boxes.flatMap(b=>b.players)];
      ok(all.length===act.length&&new Set(all).size===act.length&&act.every(id=>all.includes(id)),"alle Aktiven genau einmal");
      ok(all.every(id=>!S.out.includes(id)),"Ausgeschiedene nicht eingeteilt");
      const eS=Math.max(0,Math.min(sing,Math.floor((act.length-4*Math.max(1,Math.min(boxes,Math.floor(act.length/4))))/2)));
      ok(S.ns===eS&&rd.boxes.length===S.nb+S.ns&&S.nb===Math.max(1,Math.min(boxes,Math.floor(act.length/4))),"Boxenzahl angepasst");
      ok(rd.wild.length===act.length-S.nb*4-S.ns*2,"Wildcardzahl");
      rd.boxes.forEach(b=>{b.score=[rnd(5)+1,0]});
      // Austritt nach Resultaten: Runde bleibt unverändert
      if(Math.random()<.3&&L.activeIds().length>4){const keep=JSON.stringify(rd.boxes.map(b=>b.players));const res=L.leaveTournament(L.activeIds()[0]);ok(res.ok&&!res.redrawn&&JSON.stringify(rd.boxes.map(b=>b.players))===keep,"Runde mit Resultaten bleibt")}
      rd.done=true;
      const st=independentStandings(S),mine=L.standings();
      S.roster.forEach(id=>ok(mine[id].pts===st[id].pts&&mine[id].gf===st[id].gf,"standings inkl. Ausgeschiedene"));
    }
  }
}
console.log("OK Spieler raus/rein");
{ // gezielt: Gegner nebeneinander, wenn alle gleich viele Einzel hatten; sonst zuerst die ohne Einzel
  const ids=[1,2,3,4,5,6,7,8],S={players:[],roster:ids,rounds:[],baseS:{}},L=make(S);
  for(let i=0;i<200;i++){
    const p=L.pickSingles(ids,2,[]);ok(p.length===2&&new Set(p.flat()).size===4&&p.every(([a,b])=>b-a===1),"benachbart");
    const prev=[{boxes:[[1,2],[3,4],[5,6]].map(x=>({single:true,players:x}))}];
    ok(L.pickSingles(ids,1,prev)+""==="7,8","zuerst wer noch kein Einzel hatte");
  }
  ok(L.pickSingles(ids,0,[]).length===0,"ohne Einzelcourts");
}

// Parser
const L=make({players:[],roster:[],rounds:[]});
const sample=`
1. Sundin Aron
 2)  Forrer   Sara ; w

• Konak Feyza ♀
- Maric Sofija,
Schnyder Shania\tw\t
(3) Züst Colin; m;
Sara Forrer   m
Forrer Sara
Fuchs Tomke (w)
Klarer Máté;

Sundin Aron
Valentino Lorenzo , ♂
Villarnovo Lucero Noa
`;
const r=L.parseList(sample,[]);
const by=Object.fromEntries(r.players.map(p=>[p.name,p.g]));
console.log(JSON.stringify(r));
ok(by["Sundin Aron"]==="","Aron ohne"),ok(by["Forrer Sara"]==="f","Sara w");
ok(by["Konak Feyza"]==="f"&&by["Maric Sofija"]===""&&by["Schnyder Shania"]==="f"&&by["Züst Colin"]==="m","Geschlechter");
ok(by["Fuchs Tomke"]==="f"&&by["Klarer Máté"]===""&&by["Valentino Lorenzo"]==="m"&&by["Villarnovo Lucero Noa"]==="","mehr");
ok(r.dups.length===3,"3 Duplikate: Sara Forrer, Forrer Sara, Sundin Aron -> "+r.dups);
ok(r.players.length===10,"10 Namen, ist "+r.players.length);
const r2=L.parseList("Sundin Aron\nNeu Person",["Sundin Aron"]);
ok(r2.players.length===1&&r2.dups.length===1,"add-Modus Duplikat");

// Text-Beispiel aus Aufgabe
const T=L.T,c14=L.calc(14,3,0,12,105,5);
console.log(T.wertung(),"|",T.wildcard(c14));
ok(T.wertung().startsWith("Sieg = 1 Punkt, Niederlage = 0 Punkte"),"Wertungstext");
console.log(T.beispiel(c14));
ok(T.beispiel(c14)==="Mit 14 Spielern und 3 Doppelcourts spielen 12 pro Runde, 2 bekommen eine Wildcard, es gibt 8 Runden.","Beispieltext");
ok(T.beispiel(L.calc(16,3,1,12,105,5))==="Mit 16 Spielern, 3 Doppelcourts und 1 Einzelcourt spielen 14 pro Runde, 2 bekommen eine Wildcard, es gibt 8 Runden.","Beispiel mit Einzel");
ok(L.calc(9,2,0,12,105,5).k===1&&L.calc(9,2,1,12,105,5).ns===0&&L.calc(10,2,1,12,105,5).k===0,"9/2");
console.log(`Alle ${checks} Prüfungen bestanden.`);
