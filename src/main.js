"use strict";
/* ============================ state ============================ */
const LS="asm-seating-autosave-v3";   // sessionStorage: one draft per browser tab
let S=null, sel=null, mode="assign", showLabels=true, SZ=24;
let painting=false, eraseMode=false, curVenue=null, armed=null;
SZ=24;
let history=[], hIndex=-1, dirty=false, fileHandle=null, fileName="", compareDoc=null, alphaWin=null;
let dirHandle=null, dirName="";
const canPickFolder=(()=>{try{return typeof window.showDirectoryPicker==="function";}catch(e){return false;}})();
async function chooseFolder(){
  if(!canPickFolder){
    alert("This browser can\u2019t name a working folder. Chrome and Edge can.");return;}
  try{
    const d=await window.showDirectoryPicker({mode:"readwrite"});
    dirHandle=d;dirName=d.name;paintChrome();
    status("Working folder set to \u201c"+esc(dirName)+"\u201d. Save As will put files there.");
  }catch(e){}
}
let activePlan="A";                      // "A" = Kemper, "B" = John Barry (alternate for Kemper only)
function venuePlan(v){return v.plan||"shared";}
function planVenues(p){return S.venues.filter(v=>venuePlan(v)==="shared"||venuePlan(v)===(p||activePlan));}
function planHasAlternate(){return S.venues.some(v=>venuePlan(v)==="B");}
function areaInPlan(id,p){
  const a=S.areas[id];if(!a)return false;
  const v=S.venues.find(x=>x.id===a.group);
  const pl=v?venuePlan(v):"shared";
  return pl==="shared"||pl===(p||activePlan);
}
function seatsInPlan(id,p){
  let n=0;
  for(const k in S.assignments)
    if(S.assignments[k]===id&&areaInPlan(k.split("|")[0],p))n++;
  return n;
}
function sharedSeats(id){
  let n=0;
  for(const k in S.assignments){
    if(S.assignments[k]!==id)continue;
    const a=S.areas[k.split("|")[0]];if(!a)continue;
    const v=S.venues.find(x=>x.id===a.group);
    if(!v||venuePlan(v)==="shared")n++;
  }
  return n;
}
function planLabel(p){
  const v=S.venues.find(x=>venuePlan(x)===(p||activePlan));
  return v?v.name:(p||activePlan);
}
const HISTORY_CAP=120;
const canWriteFiles = (()=>{try{return typeof window.showSaveFilePicker==="function";}catch(e){return false;}})();
const LS_THEME="asm-theme";
function applyTheme(t){
  if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t);
  else document.documentElement.removeAttribute("data-theme");
  try{localStorage.setItem(LS_THEME,t);}catch(e){}
}
function currentTheme(){try{return localStorage.getItem(LS_THEME)||"system";}catch(e){return "system";}}
applyTheme(currentTheme());
function gradeRank(g){
  g=String(g||"").trim();
  if(!g)return 95;
  if(/^p\.?g/i.test(g))return 13;          // PG on its own sorts after 12
  const m=g.match(/(\d+)/);
  if(m)return parseInt(m[1],10);            // 9, 10, 11, 12 — "12th/PG" sorts as 12
  if(/post\s*grad/i.test(g))return 13;
  return 90;
}
function gradeCmp(a,b){return gradeRank(a)-gradeRank(b)||String(a).localeCompare(String(b));}

/* ---------- color: Andover hues by grade, shaded so neighbors never match ---------- */
const BRAND={"12":"#0031A7","11":"#F37021","10":"#98CB52","9":"#44B8F3",
             "mixed":"#FFD400","none":"#8A94A6"};
const BRAND_NAME={"12":"PA Blue","11":"Orange Accent","10":"Green Accent","9":"Abbot Blue",
                  "mixed":"Yellow Accent","none":"Grey"};
const GRADE_LABEL={"9":"9th","10":"10th","11":"11th","12":"12th / PG","mixed":"Mixed grades","none":"Other"};
function gradeKey(a){
  if(!a||a.type==="reserved")return "none";
  const nums=[...new Set(gradesOf(a).map(g=>{
    const m=g.match(/(\d+)/); if(m)return m[1];
    return /^p\.?g/i.test(g)?"12":null;}).filter(Boolean))];
  if(nums.length>1)return "mixed";
  return nums[0]&&BRAND[nums[0]]?nums[0]:"none";
}
function hexToHsl(hex){
  hex=hex.replace("#","");
  const r=parseInt(hex.slice(0,2),16)/255,g=parseInt(hex.slice(2,4),16)/255,b=parseInt(hex.slice(4,6),16)/255;
  const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2;let s=0,hh=0;
  if(mx!==mn){const d=mx-mn;s=l>.5?d/(2-mx-mn):d/(mx+mn);
    hh=mx===r?((g-b)/d+(g<b?6:0)):mx===g?((b-r)/d+2):((r-g)/d+4);hh*=60;}
  return [hh,s,l];
}
function hslToHex(hh,s,l){
  const c=(1-Math.abs(2*l-1))*s, x=c*(1-Math.abs((hh/60)%2-1)), m=l-c/2;
  let r,g,b;
  if(hh<60)[r,g,b]=[c,x,0];else if(hh<120)[r,g,b]=[x,c,0];else if(hh<180)[r,g,b]=[0,c,x];
  else if(hh<240)[r,g,b]=[0,x,c];else if(hh<300)[r,g,b]=[x,0,c];else[r,g,b]=[c,0,x];
  const t=v=>("0"+Math.round((v+m)*255).toString(16)).slice(-2);
  return "#"+t(r)+t(g)+t(b);
}
function luminance(hex){
  hex=hex.replace("#","");
  const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);};
  return .2126*f(parseInt(hex.slice(0,2),16))+.7152*f(parseInt(hex.slice(2,4),16))+.0722*f(parseInt(hex.slice(4,6),16));
}
function inkOn(hex){return luminance(hex)>0.42?"#10151f":"#ffffff";}
// Every grade is shaded inside the same lightness band, so a PA Blue advisory reads
// exactly as easily as a Yellow one. The legend shows the true brand color.
const SHADE_L=[0.37,0.49,0.61,0.73,0.85];
function shadesFor(key){
  const [hh,s]=hexToHsl(BRAND[key]||BRAND.none);
  const sat=Math.min(0.92,Math.max(0.30,s));
  return SHADE_L.map((l,i)=>hslToHex(hh,sat*(1-i*0.035),l));
}
let COLORS={};
function adjacency(){
  const adj={};
  const add=(x,y)=>{if(x===y)return;(adj[x]=adj[x]||new Set()).add(y);(adj[y]=adj[y]||new Set()).add(x);};
  Object.entries(S.areas).forEach(([id,a])=>{
    const perRow=a.rows.map(r=>runsOf(id,r));
    perRow.forEach((runs,ri)=>{
      for(let i=1;i<runs.length;i++)add(runs[i-1].id,runs[i].id);   // side by side
      const below=perRow[ri+1];                                      // and stacked
      if(below)runs.forEach(M=>below.forEach(N=>{
        if(M.start<=N.end&&N.start<=M.end)add(M.id,N.id);
      }));
    });
  });
  return adj;
}
function assignColors(){
  const adj=adjacency();
  const byGrade={};
  S.advisories.forEach(a=>{const k=gradeKey(a);(byGrade[k]=byGrade[k]||[]).push(a);});
  COLORS={};
  Object.keys(byGrade).forEach(k=>{
    const shades=shadesFor(k), lum=shades.map(c=>luminance(c));
    const list=byGrade[k].slice().sort((x,y)=>
      ((adj[y.id]||{size:0}).size||0)-((adj[x.id]||{size:0}).size||0));
    const used={};
    list.forEach(a=>{
      const near=[];
      (adj[a.id]||new Set()).forEach(n=>{
        if(COLORS[n]&&COLORS[n].grade===k)near.push(luminance(COLORS[n].bg));});
      let pick=shades[0],bestScore=-1;
      shades.forEach((c,i)=>{
        // furthest from any neighbour already placed; least-used breaks the tie
        const d=near.length?Math.min.apply(null,near.map(L=>Math.abs(L-lum[i]))):1;
        const score=d-0.0004*(used[c]||0);
        if(score>bestScore){bestScore=score;pick=c;}
      });
      used[pick]=(used[pick]||0)+1;
      COLORS[a.id]={bg:pick,fg:inkOn(pick),grade:k};
    });
  });
}
function colorFor(id){return (COLORS[id]||{}).bg||"#9aa3b2";}
function inkFor(id){return (COLORS[id]||{}).fg||"#10151f";}
function key(a,r,i){return a+"|"+r+"|"+i;}
function advById(id){return S.advisories.find(a=>a.id===id)||null;}
function slug(s){return s.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");}
function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;")
  .replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function gradesOf(a){return String(a.grade||"").split(";").map(s=>s.trim()).filter(Boolean);}
function bundled(id){try{return JSON.parse(document.getElementById(id).textContent);}catch(e){return null;}}

function freshState(){
  const v=bundled("venue-default")||{venues:[],areas:{}};
  const r=bundled("roster-default")||{advisories:[],assignments:{}};
  return {version:2,title:v.title||"ASM Seating",
    venues:v.venues||[],areas:v.areas||{},docColors:v.docColors||{},docColorNames:v.docColorNames||{},
    advisories:r.advisories||[],assignments:r.assignments||{},
    changeSets:[],currentSet:null};
}
function boot(){
  const cached=sessionStorage.getItem(LS);
  if(cached){try{const c=JSON.parse(cached);S=c.doc;fileName=c.fileName||"";dirty=!!c.dirty;}catch(e){S=null;}}
  if(!S||!S.areas)S=freshState();
  resetHistory("Opened");
  renderAll();
  status(canWriteFiles
    ? "Ready. Save As\u2026 names a file; Save writes straight back to it."
    : "Ready. This browser can\u2019t write back to a file, so every save downloads a fresh copy.");
}
function autosave(){
  try{sessionStorage.setItem(LS,JSON.stringify({doc:S,fileName,dirty}));}catch(e){}
}

/* ---------- undo / redo ---------- */
const DOC_KEYS=["version","title","venues","areas","docColors","docColorNames",
  "advisories","assignments","changeSets","currentSet"];
function snapshot(){const o={};DOC_KEYS.forEach(k=>o[k]=S[k]);return JSON.stringify(o);}
function resetHistory(label){
  history=[{label,snap:snapshot(),at:Date.now()}];hIndex=0;
}
function pushHistory(label){
  if(hIndex<history.length-1)history=history.slice(0,hIndex+1);
  history.push({label:label||"Edit",snap:snapshot(),at:Date.now()});
  if(history.length>HISTORY_CAP)history.shift();
  hIndex=history.length-1;
}
function restoreTo(i){
  if(i<0||i>=history.length)return;
  const o=JSON.parse(history[i].snap);
  DOC_KEYS.forEach(k=>{if(k in o)S[k]=o[k];});
  hIndex=i;
  if(sel&&!advById(sel))sel=null;
  if(curVenue&&!S.venues.some(v=>v.id===curVenue))curVenue=null;
  markDirty();renderAll();autosave();
}
function undo(){
  if(hIndex<=0){status("Nothing left to undo.");return;}
  const undone=history[hIndex].label;
  restoreTo(hIndex-1);
  status("Undid: "+undone+'  <span class="pill">Shift+\u2318Z to redo</span>');
}
function redo(){
  if(hIndex>=history.length-1){status("Nothing to redo.");return;}
  restoreTo(hIndex+1);
  status("Redid: "+history[hIndex].label);
}
function showHistory(){
  const box=document.getElementById("modalBox");
  box.innerHTML='<div class="closeRow"><h2 style="margin:0">History</h2><button id="mClose">Close</button></div>'+
    '<p class="sethint">Every change you\u2019ve made in this tab, oldest first. Click any step to jump back to how '+
    'things looked right after it. Steps below the current one are redo steps and are undone again if you then make '+
    'an edit.</p><div class="histlist" id="hList"></div>'+
    '<p class="sethint">History lives in this tab only \u2014 it starts fresh when you reload or open a file.</p>';
  document.getElementById("mClose").onclick=closeHelp;
  const L=document.getElementById("hList");
  history.forEach((s,i)=>{
    const d=document.createElement("div");
    d.className="histrow"+(i===hIndex?" now":"")+(i>hIndex?" future":"");
    d.innerHTML='<span>'+esc(s.label)+'</span><span class="t">'+
      new Date(s.at).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})+'</span>';
    d.onclick=()=>{restoreTo(i);showHistory();status("Jumped to: "+s.label);};
    L.appendChild(d);
  });
  document.getElementById("modal").classList.add("open");
  const now=L.querySelector(".now");if(now)now.scrollIntoView({block:"center"});
}

/* ---------- document title, file name, dirty flag ---------- */
function markDirty(){dirty=true;paintChrome();}
function markClean(){dirty=false;paintChrome();}
function paintChrome(){
  const t=document.getElementById("docTitle");
  if(t&&document.activeElement!==t)t.value=S.title||"";
  document.title=(dirty?"\u2022 ":"")+(S.title||"ASM Seating Builder");
  const fi=document.getElementById("fileInfo");
  if(fi)fi.innerHTML=(dirty?'<span class="dot" title="Unsaved changes"></span>':"")+
    (dirName&&fileName?'<span class="dim">'+esc(dirName)+'/</span>':"")+
    esc(fileName|| "not saved yet")+(dirty?" \u2014 unsaved changes":"");
  const u=document.getElementById("bUndo"),r=document.getElementById("bRedo");
  if(u)u.disabled=(hIndex<=0);
  if(r)r.disabled=(hIndex>=history.length-1);
}

/* ============================ rows & runs ============================ */
function rowOf(areaId,label){const a=S.areas[areaId];return a&&a.rows.find(r=>String(r.label)===String(label));}
function isChair(row,i){return Array.isArray(row.chairs)&&row.chairs.indexOf(i)>=0;}
function rowHasChairs(row){return Array.isArray(row.chairs)&&row.chairs.length>0;}
function runsOf(areaId,row){
  const out=[];let cur=null;
  for(let i=0;i<row.seats;i++){
    const o=S.assignments[key(areaId,row.label,i)]||null;
    if(cur&&cur.id===o){cur.n++;cur.end=i;if(isChair(row,i))cur.chairs++;}
    else{cur={id:o,n:1,start:i,end:i,chairs:isChair(row,i)?1:0};out.push(cur);}
  }
  return out.filter(r=>r.id);
}
function seatNote(row,run){
  if(!rowHasChairs(row))return "";
  const pew=run.n-run.chairs;
  if(run.chairs===0)return "(pew)";
  if(pew===0)return run.chairs===1?"(chair)":"(chairs)";
  return "("+pew+" pew + "+run.chairs+(run.chairs===1?" chair)":" chairs)");
}

/* ============================ sidebar ============================ */
function pendingFromReqs(){
  const ren={},delta={};
  (typeof reqs!=="undefined"?reqs:[]).forEach(r=>{
    if(r.kind==="rename")ren[r.id]=r.to;
    if(r.kind==="move"){delta[r.from]=(delta[r.from]||0)-r.n;delta[r.to]=(delta[r.to]||0)+r.n;}
    if(r.kind==="size")delta[r.id]=(delta[r.id]||0)+r.delta;
  });
  return {ren,delta,any:Object.keys(ren).length||Object.keys(delta).length};
}
function renderSide(){
  const q=document.getElementById("search").value.trim().toLowerCase();
  const gf=document.getElementById("gradeFilter").value;
  const sf=document.getElementById("statusFilter").value;
  const gs=[...new Set(S.advisories.flatMap(gradesOf))].sort(gradeCmp);
  const selG=document.getElementById("gradeFilter");
  const want='<option value="">All grades</option>'+gs.map(g=>`<option value="${esc(g)}">${esc(g)}</option>`).join("");
  if(selG.innerHTML!==want){selG.innerHTML=want;selG.value=gs.indexOf(gf)>=0?gf:"";}
  const pend=pendingFromReqs();
  const counts={};
  for(const k in S.assignments){
    if(!areaInPlan(k.split("|")[0]))continue;
    const v=S.assignments[k];counts[v]=(counts[v]||0)+1;}
  const list=document.getElementById("list");list.innerHTML="";
  let shown=0;
  S.advisories
    .filter(a=>!q||a.display.toLowerCase().includes(q))
    .filter(a=>!gf||gradesOf(a).indexOf(gf)>=0)
    .filter(a=>{const n=counts[a.id]||0,need=a.count||0;
      if(sf==="short")return need>0&&n<need;
      if(sf==="none")return n===0;
      if(sf==="over")return need>0&&n>need;
      if(sf==="done")return need>0&&n===need;
      return true;})
    .forEach(a=>{
      shown++;
      const n=counts[a.id]||0;
      const pd=pend.delta[a.id]||0;
      const need=(a.count||0)+pd;
      const cls=need?(n===need?"done":(n>need?"over":"")):"";
      const newName=pend.ren[a.id];
      const d=document.createElement("div");
      d.className="adv"+(sel===a.id?" sel":"")+((newName||pd)?" staged":"");
      d.innerHTML=`<span class="chip" style="background:${colorFor(a.id)}"></span>
        <span class="nm">${newName?`<s>${esc(a.display)}</s> ${esc(newName)}`:esc(a.display)}<span class="gr"> ${
          a.type==="reserved"?"reserved":esc(a.grade||"")}</span></span>
        <span class="ct ${cls}">${n}${need?"/"+need:""}${pd?`<span class="stg">${pd>0?"+":""}${pd}</span>`:""}</span>`;
      d.onclick=()=>{sel=(sel===a.id?null:a.id);renderSide();renderMap();focusSelection();};
      list.appendChild(d);
    });
  document.getElementById("selActions").style.display=sel?"flex":"none";
  if(!shown){
    const d=document.createElement("div");
    d.style.cssText="padding:14px 12px;font-size:12.5px;color:var(--muted)";
    d.textContent=S.advisories.length?"No advisories match these filters.":
      "No advisories loaded yet. Click \u201cLoad roster (CSV)\u201d above.";
    list.appendChild(d);
  }
}

/* ============================ seat map ============================ */
function venueAreas(vid){
  return Object.entries(S.areas).filter(([id,a])=>a.group===vid)
    .sort((a,b)=>(a[1].col||0)-(b[1].col||0));
}
const MODEHELP={
  assign:"Pick an advisory on the left, then drag across seats. Right-drag clears.",
  seats:"\u2212, +pew and +chair change how many seats a row has. Clicking a seat switches it between "+
        "pew and chair. The last button sets whether that row\u2019s card clips to a pew end or hangs on a seat."
};
function renderMap(){
  const main=document.getElementById("main");
  if(!curVenue&&S.venues.length)curVenue=S.venues[0].id;
  main.innerHTML="";
  const tabs=document.createElement("div");tabs.className="venueTabs";
  const seg=document.createElement("div");seg.className="segmented";
  const shared=S.venues.filter(v=>venuePlan(v)==="shared");
  const vA=S.venues.find(v=>venuePlan(v)==="A"), vB=S.venues.find(v=>venuePlan(v)==="B");
  const slotVenue=(activePlan==="B"&&vB)?vB:vA;
  const inSlot=slotVenue&&curVenue===slotVenue.id;
  if(!curVenue||!(shared.some(v=>v.id===curVenue)||inSlot))
    curVenue=shared.length?shared[0].id:(slotVenue?slotVenue.id:null);
  shared.forEach(v=>{
    const b=document.createElement("button");b.textContent=v.name;
    if(v.id===curVenue)b.className="on";
    b.onclick=()=>{curVenue=v.id;renderMap();updateWire();};
    seg.appendChild(b);
  });
  if(slotVenue){
    const b=document.createElement("button");b.textContent=slotVenue.name;
    if(curVenue===slotVenue.id)b.className="on";
    b.onclick=()=>{curVenue=slotVenue.id;renderMap();updateWire();};
    seg.appendChild(b);
  }
  tabs.appendChild(seg);
  main.appendChild(tabs);

  if(mode!=="assign"){
    const ban=document.createElement("div");ban.className="modebanner";
    const t=document.createElement("span");
    t.innerHTML="<b>Edit seats mode.</b> "+MODEHELP[mode];
    const b=document.createElement("button");b.textContent="Back to assigning seats";
    b.onclick=()=>{mode="assign";renderMap();};
    ban.appendChild(t);ban.appendChild(b);main.appendChild(ban);
  }

  if(slotVenue&&vB&&curVenue===slotVenue.id){
    const w=document.createElement("div");w.className="modebar";
    w.innerHTML='<span class="lbl">This room</span>';
    const ps=document.createElement("div");ps.className="segmented";
    [["A",vA],["B",vB]].forEach(([p,v])=>{
      if(!v)return;
      const b=document.createElement("button");b.textContent=v.name;
      if(activePlan===p)b.className="on";
      b.onclick=()=>{activePlan=p;curVenue=v.id;renderAll();};
      ps.appendChild(b);
    });
    w.appendChild(ps);
    const note=document.createElement("span");note.className="modehelp";
    note.textContent="The same students sit in whichever of these two rooms is free. The chapel is unaffected.";
    w.appendChild(note);
    main.appendChild(w);
  }
  const st=document.createElement("div");st.className="stage";st.textContent="STAGE / FRONT";
  main.appendChild(st);

  const areas=venueAreas(curVenue);
  if(!areas.length){
    const p=document.createElement("p");p.style.color="var(--muted)";
    p.textContent="This room has no seating defined.";main.appendChild(p);return;
  }
  const bands=[...new Set(areas.map(a=>a[1].band||"blocks"))];
  const order=["wings","blocks","back","backrow","benches"];
  bands.sort((a,b)=>order.indexOf(a)-order.indexOf(b));
  // bands that occupy the same columns share one set of widths, so their aisles line up;
  // bands with a different shape (Kemper's back blocks, say) are sized on their own
  const sig=bn=>areas.filter(a=>(a[1].band||"blocks")===bn)
    .map(a=>a[1].col||0).sort((x,y)=>x-y).join(",");
  const widthsFor={};
  bands.forEach(bn=>{
    const s=sig(bn);
    if(!widthsFor[s])widthsFor[s]={};
    areas.filter(a=>(a[1].band||"blocks")===bn).forEach(([id,a])=>{
      const c=a.col||0;
      widthsFor[s][c]=Math.max(widthsFor[s][c]||0,Math.max.apply(null,a.rows.map(r=>r.seats)));
    });
  });
  bands.forEach(bn=>{
    const row=document.createElement("div");row.className="band";
    const w=widthsFor[sig(bn)];
    areas.filter(a=>(a[1].band||"blocks")===bn)
      .forEach(([id,a])=>row.appendChild(blockEl(id,a,w[a.col||0])));
    main.appendChild(row);
  });
  const lg=document.createElement("div");lg.className="legend";
  lg.innerHTML='<span class="sq"></span> pew seat &nbsp;&nbsp; <span class="ci"></span> chair &nbsp;&nbsp; '+
    'a thick inner border marks the seat a card hangs on';
  main.appendChild(lg);
  document.documentElement.style.setProperty("--sz",SZ+"px");
}
function blockEl(id,a,colSeats){
  const w=document.createElement("div");w.className="block";
  w.innerHTML=`<h3>${esc(a.name)}</h3>`;
  const maxSeats=Math.max(...a.rows.map(r=>r.seats),1);
  // reserve headroom while editing so adding or removing a seat never shifts the buttons
  const boxW=(maxSeats+(mode==="seats"?4:0))*(SZ+2);
  const colW=Math.max(boxW,(colSeats||maxSeats)*(SZ+2));
  a.rows.forEach(r=>{
    const line=document.createElement("div");
    line.className="rowline"+(r.gapAfter?" gapAfter":"");
    const lab=document.createElement("div");lab.className="rowlab";lab.textContent=r.label;
    line.appendChild(lab);
    const col=document.createElement("div");col.className="seatcol";
    col.style.width=colW+"px";
    const box=document.createElement("div");box.className="seatbox";
    box.style.width=boxW+"px";
    box.style.justifyContent=(a.align==="right")?"flex-end":(a.align==="center"?"center":"flex-start");
    const sc=document.createElement("div");sc.className="seats";
    for(let i=0;i<r.seats;i++){
      const s=document.createElement("div");
      s.className="seat"+(isChair(r,i)?" chair":"")+(r.seatCard&&r.anchor===i?" anchor":"");
      const owner=S.assignments[key(id,r.label,i)];
      if(owner){s.style.background=colorFor(owner);
        if(sel&&owner===sel)s.classList.add("ring");}
      s.dataset.a=id;s.dataset.r=r.label;s.dataset.i=i;s.dataset.own=owner||"";
      sc.appendChild(s);
    }
    addRunLabels(sc,id,r);
    box.appendChild(sc);col.appendChild(box);line.appendChild(col);
    if(mode==="seats"){
      const t=document.createElement("div");t.className="rowtools";
      t.appendChild(mk("\u2212",()=>changeSeats(id,r,-1)));
      t.appendChild(mk("+pew",()=>changeSeats(id,r,1,false)));
      t.appendChild(mk("+chair",()=>changeSeats(id,r,1,true)));
      const cb=mk(r.seatCard?"Card":"Pew end",()=>{
        r.seatCard=!r.seatCard;
        if(r.seatCard){
          if(typeof r.anchor!=="number"){
            const runs=runsOf(id,r);
            r.anchor=runs.length?runs[0].start:0;
          }
          armed={a:id,r:String(r.label)};
          status("Click the seat this card hangs on in row "+r.label+".");
        }else{armed=null;}
        commit("Row "+r.label+": card "+(r.seatCard?"hangs on a seat":"clips to the pew end"));
      });
      if(r.seatCard)cb.className="on";
      t.appendChild(cb);
      if(r.seatCard){
        const pick=mk("Choose seat",()=>{
          armed={a:id,r:String(r.label)};
          status("Click the seat this card hangs on in row "+r.label+".");
          renderMap();
        });
        pick.title="Pick the seat this card hangs on";
        if(armed&&armed.a===id&&armed.r===String(r.label))pick.className="on";
        t.appendChild(pick);
      }
      line.insertBefore(t,col);
    }
    w.appendChild(line);
  });
  return w;
}
function mk(label,fn){const b=document.createElement("button");b.textContent=label;b.onclick=fn;return b;}
function addRunLabels(sc,areaId,row){
  runsOf(areaId,row).forEach(run=>{
    const a=advById(run.id);if(!a)return;
    const el=document.createElement("div");
    el.className="runlabel"+(sel===run.id?" sel":"");
    el.style.color=inkFor(run.id);
    el.style.left=(run.start*(SZ+2))+"px";
    el.style.width=(run.n*(SZ+2)-2)+"px";
    if(showLabels)el.textContent=shortName(a.display)+" "+run.n;
    sc.appendChild(el);
  });
}
function shortName(s){return s.replace(/^[A-Z][a-z]?\.\s*/,"").slice(0,9);}
function changeSeats(areaId,row,d,asChair){
  if(d<0){
    if(row.seats<=0)return;
    let at=-1;
    for(let i=row.seats-1;i>=0;i--)
      if(!S.assignments[key(areaId,row.label,i)]){at=i;break;}   // the blank nearest the end
    if(at<0){
      at=row.seats-1;
      if(!confirm("Every seat in row "+row.label+" is taken. Remove the last one anyway?"))return;
    }
    removeSeatAt(areaId,row,at);
  }else{
    if(asChair){row.chairs=row.chairs||[];row.chairs.push(row.seats);}
    row.seats++;
  }
  commit("Row "+row.label+": "+(d<0?"removed a seat (blanks first)":("added a "+(asChair?"chair":"pew seat"))));
}
function removeSeatAt(areaId,row,at){
  delete S.assignments[key(areaId,row.label,at)];
  for(let i=at+1;i<row.seats;i++){
    const from=key(areaId,row.label,i), to=key(areaId,row.label,i-1);
    if(S.assignments[from])S.assignments[to]=S.assignments[from];
    else delete S.assignments[to];
    delete S.assignments[from];
  }
  if(Array.isArray(row.chairs))
    row.chairs=row.chairs.filter(i=>i!==at).map(i=>i>at?i-1:i);
  if(row.seatCard&&typeof row.anchor==="number"&&row.anchor>at)row.anchor--;
  row.seats--;
  if(row.seatCard&&row.anchor>=row.seats)row.anchor=Math.max(0,row.seats-1);
}
function toggleChair(areaId,row,i){
  row.chairs=row.chairs||[];
  const at=row.chairs.indexOf(i);
  if(at>=0)row.chairs.splice(at,1); else row.chairs.push(i);
  row.chairs.sort((x,y)=>x-y);
  commit("Row "+row.label+": seat "+(i+1)+" is now a "+(row.chairs.indexOf(i)>=0?"chair":"pew seat"));
}

/* ============================ interaction ============================ */
let strokeSet=0, strokeCleared=0, strokeWho=null, pendingSelect=null;
function paint(el){
  if(!el||!el.classList.contains("seat"))return;
  const k=key(el.dataset.a,el.dataset.r,el.dataset.i);
  if(eraseMode){if(S.assignments[k])strokeCleared++;
    delete S.assignments[k];el.style.background="";el.classList.remove("ring");}
  else{
    if(!sel){status("Pick an advisory in the left panel first.");return;}
    if(S.assignments[k]!==sel)strokeSet++;
    S.assignments[k]=sel;strokeWho=sel;el.style.background=colorFor(sel);el.classList.add("ring");
  }
}
document.addEventListener("contextmenu",e=>{
  if(e.target.classList&&e.target.classList.contains("seat"))e.preventDefault();});
document.addEventListener("mousedown",e=>{
  const t=e.target;
  if(!t.classList||!t.classList.contains("seat"))return;
  e.preventDefault();
  const areaId=t.dataset.a, row=rowOf(areaId,t.dataset.r), i=+t.dataset.i;
  if(mode==="seats"){
    if(armed&&armed.a===areaId&&armed.r===String(row.label)){
      row.anchor=i;armed=null;commit("Row "+row.label+": card placed on seat "+(i+1));
      status("Card for row "+row.label+" hangs on seat "+(i+1)+" from the left.");
      return;
    }
    toggleChair(areaId,row,i);return;
  }
  painting=true;eraseMode=(e.button===2);strokeSet=0;strokeCleared=0;strokeWho=null;
  const owner=S.assignments[key(areaId,row.label,i)];
  // a plain click on somebody else's seat picks that advisory; dragging still paints
  pendingSelect=(!eraseMode&&owner&&owner!==sel)?{id:owner,el:t}:null;
  if(!pendingSelect)paint(t);
});
document.addEventListener("mouseover",e=>{
  if(!painting)return;
  if(!e.target.classList||!e.target.classList.contains("seat"))return;
  if(pendingSelect){
    if(e.target===pendingSelect.el)return;     // still on the seat we pressed: not a drag yet
    paint(pendingSelect.el);pendingSelect=null;
  }
  paint(e.target);
});
document.addEventListener("mouseup",()=>{
  if(!painting)return;
  painting=false;
  if(pendingSelect){
    sel=pendingSelect.id;pendingSelect=null;
    renderSide();renderMap();updateStatus();focusSelection();
    status("Selected "+esc((advById(sel)||{}).display||"")+
      '. <span class="pill">drag across seats to assign</span>');
    return;
  }
  if(!strokeSet&&!strokeCleared){renderSide();renderMap();return;}
  const who=strokeWho?(advById(strokeWho)||{}).display:"";
  commit(strokeSet? ("Seated "+plural(strokeSet,"seat")+" for "+who)
                  : ("Cleared "+plural(strokeCleared,"seat")));
});

function commit(label){
  if(label!==false)pushHistory(label);
  markDirty();autosave();assignColors();renderSide();renderMap();updateStatus();renderSelCard();
}
function updateStatus(){
  let tot=0,over=0,short=0;
  const counts={};for(const k in S.assignments){
    if(!areaInPlan(k.split("|")[0]))continue;
    counts[S.assignments[k]]=(counts[S.assignments[k]]||0)+1;tot++;}
  S.advisories.forEach(a=>{const n=counts[a.id]||0;if(a.count){if(n>a.count)over++;else if(n<a.count)short++;}});
  let alt="";
  if(planHasAlternate()){
    const inA=S.advisories.reduce((s,a)=>s+seatsInPlan(a.id,"A"),0);
    const inB=S.advisories.reduce((s,a)=>s+seatsInPlan(a.id,"B"),0);
    const onlyA=inA-S.advisories.reduce((s,a)=>s+sharedSeats(a.id),0);
    const onlyB=inB-S.advisories.reduce((s,a)=>s+sharedSeats(a.id),0);
    if(onlyA!==onlyB){
      const nameA=(S.venues.find(v=>venuePlan(v)==="A")||{}).name||"Plan A";
      const nameB=(S.venues.find(v=>venuePlan(v)==="B")||{}).name||"Plan B";
      alt=`<span class="pill" style="background:rgba(212,63,63,.18)">`+
        `${esc(nameB)}: ${onlyB} of ${onlyA} seated \u2014 incomplete</span>`;
    }
  }
  status(`<span class="pill">${tot} seats assigned</span>
    <span class="pill">${short} not yet full</span>
    <span class="pill">${over} over</span>${alt}
`);
}
function status(h){document.getElementById("statusText").innerHTML=h;}
function plural(n,w){return n+" "+w+(n===1?"":"s");}

/* ---------- selection card, connector, and jump-to-room ---------- */
const LS_JUMP="asm-jump-to-room";
function jumpEnabled(){try{return localStorage.getItem(LS_JUMP)!=="0";}catch(e){return true;}}
function setJump(v){try{localStorage.setItem(LS_JUMP,v?"1":"0");}catch(e){}}
function venueOfAdvisory(id){
  for(const k in S.assignments){
    if(S.assignments[k]!==id)continue;
    const a=S.areas[k.split("|")[0]];
    if(a&&areaInPlan(k.split("|")[0]))return a.group;
  }
  return null;
}
function renderSelCard(){
  const card=document.getElementById("selCard");
  if(!card)return;
  const a=sel?advById(sel):null;
  if(!a){card.className="";card.innerHTML="";updateWire();return;}
  const c=COLORS[a.id]||{bg:"#9aa3b2"};
  const n=seatsInPlan(a.id), need=a.count||0;
  const pct=need?Math.min(100,Math.round(100*n/need)):(n?100:0);
  const over=need&&n>need;
  card.className="on";
  card.style.background=c.bg+"22";
  card.style.borderColor=c.bg;
  card.innerHTML=
    '<div id="selSwatch" style="background:'+c.bg+'"></div>'+
    '<div style="min-width:0">'+
      '<div id="selName">'+esc(a.display)+'</div>'+
      '<div id="selMeta">'+(a.grade?esc(a.grade)+" \u00b7 ":"")+
        (need? (n+" of "+need+" seated"+(over?" \u2014 "+(n-need)+" too many":
               (n<need?" \u2014 "+(need-n)+" to go":""))) : plural(n,"seat"))+'</div>'+
      '<div class="fill"><i style="width:'+pct+'%;background:'+
        (over?"var(--over)":c.bg)+'"></i></div>'+
    '</div>';
  updateWire();
}
function updateWire(){
  const svg=document.getElementById("wire"), line=document.getElementById("wireLine");
  const card=document.getElementById("selCard");
  if(!svg||!line||!card||!sel||!card.classList.contains("on")){if(svg)svg.className.baseVal="";return;}
  const seat=document.querySelector('#main .seat[data-own="'+(window.CSS&&CSS.escape?CSS.escape(sel):sel)+'"]');
  if(!seat){svg.className.baseVal="";return;}
  const m=document.getElementById("main").getBoundingClientRect();
  const r=seat.getBoundingClientRect();
  if(r.bottom<m.top||r.top>m.bottom||r.right<m.left||r.left>m.right){svg.className.baseVal="";return;}
  const c=card.getBoundingClientRect();
  line.setAttribute("x1",c.left+c.width/2);line.setAttribute("y1",c.top);
  line.setAttribute("x2",r.left+r.width/2);line.setAttribute("y2",r.bottom);
  svg.className.baseVal="on";
}
function focusSelection(){
  if(!sel)return renderSelCard();
  if(jumpEnabled()){
    const g=venueOfAdvisory(sel);
    if(g&&g!==curVenue&&planVenues().some(v=>v.id===g)){curVenue=g;renderMap();}
  }
  renderSelCard();
  const seat=document.querySelector('#main .seat[data-own="'+(window.CSS&&CSS.escape?CSS.escape(sel):sel)+'"]');
  if(seat&&jumpEnabled())seat.scrollIntoView({block:"center",inline:"center",behavior:"smooth"});
  setTimeout(updateWire,420);
}
window.addEventListener("resize",updateWire);
document.addEventListener("scroll",updateWire,true);

/* ============================ roster CSV ============================ */
function parseCSV(t){
  const rows=[];let row=[],f="",q=false;
  for(let i=0;i<t.length;i++){const c=t[i];
    if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++;}else q=false;}else f+=c;}
    else if(c==='"')q=true;
    else if(c===","){row.push(f);f="";}
    else if(c==="\n"){row.push(f);f="";rows.push(row);row=[];}
    else if(c!=="\r")f+=c;
  }
  row.push(f);if(row.some(x=>x!==""))rows.push(row);
  return rows;
}
function importRoster(text){
  if(text.charCodeAt(0)===0xFEFF)text=text.slice(1);
  const rows=parseCSV(text).filter(r=>r.length&&r.join("").trim());
  if(!rows.length)return;
  const head=rows[0].map(h=>h.trim().toLowerCase());
  const find=(...n)=>head.findIndex(h=>n.some(x=>h.includes(x)));
  const iN=find("advisor","last","name"), iI=find("initial","first"),
        iG=find("grade","class"), iC=find("count","advisee","number","size");
  if(iN<0||iC<0){alert("That file needs at least an advisor-name column and a count column. Click \u201cSettings, then Download blank template, to see the expected format.");return;}
  let added=0,updated=0;
  rows.slice(1).forEach(r=>{
    const nm=(r[iN]||"").trim();if(!nm)return;
    const ini=iI>=0?(r[iI]||"").trim():"";
    const disp=ini?(ini+". "+nm):nm;
    const id=slug(disp);
    const ex=S.advisories.find(a=>a.id===id||a.display.toLowerCase()===disp.toLowerCase());
    const cnt=parseInt((r[iC]||"0").replace(/[^0-9]/g,""),10)||0;
    const gr=iG>=0?(r[iG]||"").trim():"";
    if(ex){ex.count=cnt;if(gr)ex.grade=gr;if(ini)ex.initial=ini;updated++;}
    else{S.advisories.push({id,display:disp,initial:ini,type:"advisory",count:cnt,grade:gr});added++;}
  });
  sortAdv();commit("Loaded roster: "+added+" new, "+updated+" updated");
  alert(`Roster loaded: ${added} new, ${updated} updated. Seats already assigned were kept.`);
}
function sortAdv(){S.advisories.sort((a,b)=>a.display.toLowerCase().localeCompare(b.display.toLowerCase()));}
function csvTemplate(){
  const t=["Advisor,Initial,Grade,Count",
    "Alvarez,R,9th,8",
    "Okonkwo Baptiste,M,11th,9",
    "Chen-Whitfield,T,11th; 12th,7",
    "Delacroix,S,12th,7"].join("\r\n")+"\r\n";
  dl(new Blob(["\uFEFF"+t],{type:"text/csv;charset=utf-8"}),"advisory_roster_template.csv");
  status("Template downloaded. The Count column includes the advisor.");
}

function initialOf(a){
  if(a.initial)return a.initial;
  const m=String(a.display||"").match(/^([A-Za-z][a-z]?)\.\s/);
  return m?m[1]:"";
}
function csvCell(v){v=String(v==null?"":v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;}
function exportRosterCsv(){
  const rows=S.advisories.filter(a=>a.type!=="reserved")
    .slice().sort((a,b)=>gradeCmp(gradesOf(a)[0]||"",gradesOf(b)[0]||"")||
      lastName(a.display).localeCompare(lastName(b.display)))
    .map(a=>[lastName(a.display),initialOf(a),a.grade||"",a.count||0].map(csvCell).join(","));
  if(!rows.length){alert("There are no advisories to export yet.");return;}
  const t=["Advisor,Initial,Grade,Count"].concat(rows).join("\r\n")+"\r\n";
  dl(new Blob(["\uFEFF"+t],{type:"text/csv;charset=utf-8"}),
     (S.title||"roster").replace(/\s+/g,"_")+"_roster.csv");
  status(`Exported ${rows.length} advisories. Counts include the advisor. Seat assignments are not in this file.`);
}

/* ============================ alpha list ============================ */
function lastName(d){return d.replace(/^[A-Z][a-z]?\.\s*/,"");}
function alphaList(){
  const groups={};
  const push=(g,rec)=>{(groups[g]=groups[g]||[]).push(rec);};
  S.advisories.forEach(a=>{
    if(a.type==="reserved")return;
    const d=diffFor(a);
    if(!d.rows && !(compareDoc && d.oldRows))return;
    const gs=gradesOf(a);
    (gs.length?gs:["(no grade)"]).forEach(g=>push(g,{a,d,gs,state:d.rows?d.state:"removed"}));
  });
  if(compareDoc){
    const live=new Set(S.advisories.map(a=>a.id));
    compareDoc.advisories.forEach(p=>{
      if(p.type==="reserved"||live.has(p.id))return;
      const oldRows=rowsFor(p.id,compareDoc.assignments);
      if(!oldRows)return;
      const gs=String(p.grade||"").split(";").map(s=>s.trim()).filter(Boolean);
      (gs.length?gs:["(no grade)"]).forEach(g=>
        push(g,{a:p,d:{state:"removed",rows:"",oldRows,oldName:p.display},gs,state:"removed"}));
    });
  }
  const gnames=Object.keys(groups).sort(gradeCmp);
  if(!gnames.length){alert("Nothing is assigned yet, so there is no list to print.");return;}
  const sum=diffSummary();
  let html=`<!doctype html><html><head><meta charset="utf-8"><title>${esc(S.title)} \u2014 Alpha Guide</title>
  <style>@page{size:letter landscape;margin:.5in}
  body{font:11px/1.35 Arial,Helvetica,sans-serif;color:#111;margin:0}
  h1{font-size:19px;margin:0 0 2px} h2{font-size:12px;margin:0 0 12px;font-weight:400;color:#444}
  .cols{display:flex;gap:16px;align-items:flex-start}
  .col{flex:1 1 0;border:2px solid #1f3864;border-radius:6px;padding:8px 10px}
  .col h3{margin:0 0 6px;font-size:13px;color:#1f3864}
  table{width:100%;border-collapse:collapse} td{padding:1px 0;vertical-align:top}
  td.r{text-align:right;white-space:nowrap;padding-left:8px;font-variant-numeric:tabular-nums}
  .also{color:#666;font-size:9px}
  .foot{margin-top:10px;font-size:9px;color:#666}
  .noprint button{font:inherit;font-size:13px;padding:6px 12px;margin-right:8px;border-radius:7px;
    border:1px solid #c3c8d4;background:#fff;cursor:pointer}
  .note{font-size:12px;color:#555;max-width:52ch;display:inline-block;vertical-align:middle}
  del{color:#a33;text-decoration:line-through} .new{color:#0a5c36;font-weight:bold}
  tr.same td{color:#8b8b8b}
  tr.changed td,tr.added td,tr.removed td{color:#111}
  tr.added td:first-child::before{content:"+ ";color:#0a5c36;font-weight:bold}
  tr.removed td:first-child::before{content:"\u2212 ";color:#a33;font-weight:bold}
  tr.changed td:first-child::before{content:"\u25B8 ";color:#b26a00;font-weight:bold}
  body.changesonly tr.same{display:none}
  .legend2{font-size:11px;color:#444;margin:0 0 10px}
  @media print{.noprint{display:none}}</style></head><body>
  <h1>${esc(S.title)} \u2014 Advisory Seating</h1>
  <h2>Index by grade level: alphabetical by advisor last name</h2>
  <p class="noprint"><button onclick="window.print()">Print / Save as PDF</button>
  <button onclick="window.close()">Close window</button>`+
  (compareDoc?`<button onclick="document.body.classList.toggle('changesonly');syncCols();this.textContent=
    document.body.classList.contains('changesonly')?'Show all lines':'Show changes only'">Show changes only</button>`:"")+
  `<span class="note">This opened in a separate window. Closing it returns you to the seating builder \u2014
  nothing here is saved, so print or save as PDF before you close.</span></p>`+
  (compareDoc?`<p class="legend2"><b>Compared with ${esc(compareDoc.name)}.</b>
   \u25B8 changed (${sum.changed}) \u00b7 + added (${sum.added}) \u00b7 \u2212 removed (${sum.removed}).
   Old values are struck through; unchanged lines are grey. Use \u201cShow changes only\u201d for a correction list.</p>`:"")+
  `<div class="cols">`;
  gnames.forEach(g=>{
    html+=`<div class="col"><h3>${esc(g)}</h3><table>`;
    groups[g].sort((p,q)=>lastName(p.a.display).localeCompare(lastName(q.a.display)))
      .forEach(({a,d,gs,state})=>{
        const other=gs.filter(x=>x!==g);
        let name=esc(lastName(a.display))+(a.initial?", "+esc(a.initial):"");
        if(compareDoc&&d.renamed)
          name='<del>'+esc(lastName(d.oldName))+'</del> <span class="new">'+esc(lastName(a.display))+'</span>'+
               (a.initial?", "+esc(a.initial):"");
        let rows=esc(d.rows);
        if(compareDoc&&state==="changed"&&d.moved)
          rows='<del>'+esc(d.oldRows)+'</del> <span class="new">'+esc(d.rows)+'</span>';
        if(compareDoc&&state==="removed")rows='<del>'+esc(d.oldRows)+'</del>';
        html+=`<tr class="${compareDoc?state:"plain"}"><td>${name}`+
          (other.length?` <span class="also">(also ${esc(other.join(", "))})</span>`:"")+
          `</td><td class="r">${rows}</td></tr>`;
      });
    html+="</table></div>";
  });
  html+=`</div><div class="foot">Kmp = Kemper Auditorium \u00b7 rows 200\u2013223 = balcony \u00b7 F = front wing \u00b7 B = rear bench</div>
  <script>function syncCols(){document.querySelectorAll(".col").forEach(function(c){
    var any=Array.prototype.some.call(c.querySelectorAll("tr"),function(r){return r.offsetParent!==null;});
    c.style.display=any?"":"none";});}syncCols();<\/script></body></html>`;
  const w=window.open("","_blank");
  if(!w){alert("Your browser blocked the new window. Allow pop-ups for this page and try again.");return;}
  alphaWin=w;w.document.write(html);w.document.close();
}

function showCompare(){
  const sets=(S.changeSets||[]).filter(c=>c.snap&&c.snap.assignments);
  const box=document.getElementById("modalBox");
  box.innerHTML='<div class="closeRow"><h2 style="margin:0">Compare with an earlier version</h2>'+
    '<button id="mClose">Close</button></div>'+
    '<p class="sethint">Pick a version saved in this file. The alpha list will then mark what changed, '+
    'and the pew cards can be limited to the ones that differ.</p>'+
    (sets.length?'<div class="histlist" id="kList"></div>':
      '<p class="sethint">No versions saved yet. Use <b>Versions</b> or <b>Make changes</b> to save one.</p>');
  document.getElementById("mClose").onclick=closeHelp;
  const L=document.getElementById("kList");
  if(L)sets.forEach(cs=>{
    const d=document.createElement("div");d.className="histrow";
    d.innerHTML='<span><b>'+esc(cs.term||"(no term)")+'</b>'+(cs.detail?' \u2014 '+esc(cs.detail):'')+'</span>'+
      '<span class="t">'+new Date(cs.at).toLocaleDateString()+'</span>';
    d.onclick=()=>{
      compareDoc={name:cs.term||"earlier version",advisories:cs.snap.advisories,
                  assignments:cs.snap.assignments};
      paintCompareChip();closeHelp();
      const s=diffSummary();
      status("Comparing with \u201c"+esc(compareDoc.name)+"\u201d \u2014 "+s.changed+" changed, "+
        s.added+" added, "+s.removed+" removed.");
    };
    L.appendChild(d);
  });
  document.getElementById("modal").classList.add("open");
}

/* ============================ printable map ============================ */
function printMap(){
  const S_=14, GAP=2;                     // seat size on paper
  const live=planVenues();
  const diffOn=!!compareDoc;
  const changedIds=new Set();
  if(diffOn)S.advisories.forEach(a=>{const d=diffFor(a);if(d.state!=="same")changedIds.add(a.id);});

  const seen={};
  S.advisories.forEach(a=>{if(seatsInPlan(a.id))seen[gradeKey(a)]=true;});
  let legend='';
  ["12","11","10","9","mixed","none"].forEach(k=>{if(!seen[k])return;
    legend+=`<span class="lg"><i style="background:${BRAND[k]}"></i>`+
            `${esc(GRADE_LABEL[k])} \u2014 ${esc(BRAND_NAME[k])}</span>`;});
  legend+='<span class="lg"><i class="empty"></i>empty seat</span>';
  legend+='<span class="lg"><i class="chairlg"></i>loose chair</span>';
  if(diffOn)legend+=`<span class="lg"><i class="chg"></i>changed since ${esc(compareDoc.name)}</span>`;

  let body='';
  live.forEach(v=>{
    body+=`<section><h3>${esc(v.name)}</h3><div class="stageBar">STAGE / FRONT</div>`;
    const areas=Object.entries(S.areas).filter(([id,a])=>a.group===v.id)
      .sort((a,b)=>(a[1].col||0)-(b[1].col||0));
    const bandOf=a=>a[1].band||"blocks";
    const sig=bn=>areas.filter(a=>bandOf(a)===bn).map(a=>a[1].col||0)
      .sort((x,y)=>x-y).join(",");
    const widthsFor={};
    [...new Set(areas.map(bandOf))].forEach(bn=>{
      const s=sig(bn); if(!widthsFor[s])widthsFor[s]={};
      areas.filter(a=>bandOf(a)===bn).forEach(([id,a])=>{const c=a.col||0;
        widthsFor[s][c]=Math.max(widthsFor[s][c]||0,Math.max.apply(null,a.rows.map(r=>r.seats)));});
    });
    const bands=[...new Set(areas.map(a=>a[1].band||"blocks"))];
    const order=["wings","blocks","back","backrow","benches"];
    bands.sort((a,b)=>order.indexOf(a)-order.indexOf(b));
    bands.forEach(bn=>{
      body+='<div class="band">';
      areas.filter(a=>(a[1].band||"blocks")===bn).forEach(([id,a])=>{
        const widest=Math.max.apply(null,a.rows.map(r=>r.seats));
        const colSeats=(widthsFor[sig(bn)]||{})[a.col||0]||widest;
        body+=`<div class="block"><h4>${esc(a.name)}</h4>`;
        a.rows.forEach(r=>{
          const pad=widest-r.seats;
          const lead=a.align==="center"?Math.floor(pad/2):(a.align==="right"?pad:0);
          const colOff=(colSeats-widest)/2;   // .seats is already centred inside .seatcol by CSS
          body+=`<div class="rw${r.gapAfter?" gapAfter":""}"><span class="rl">${esc(r.label)}</span>`+
                `<span class="seatcol" style="width:${colSeats*(S_+GAP)}px">`+
                `<span class="seats" style="width:${widest*(S_+GAP)}px">`;
          if(lead)body+=`<span class="pad" style="width:${lead*(S_+GAP)-GAP}px"></span>`;
          for(let i=0;i<r.seats;i++){
            const owner=S.assignments[key(id,r.label,i)];
            const c=owner?(COLORS[owner]||{bg:"#ccc"}):null;
            const cls="s"+(isChair(r,i)?" ch":"")+(owner?"":" em")+
              (owner&&(COLORS[owner]||{}).grade==="11"?" d11":"");
            body+=`<span class="${cls}" style="${owner?"background:"+c.bg:""}"></span>`;
          }
          body+='</span></span><span class="runs">';
          runsOf(id,r).forEach(run=>{
            const a2=advById(run.id)||{display:"?"};
            const c=COLORS[run.id]||{bg:"#ccc",fg:"#111"};
            const left=(colOff+lead+run.start)*(S_+GAP);
            const w=run.n*(S_+GAP)-GAP;
            const full=shortName(a2.display)+" "+run.n;
            const fits=Math.floor((w-6)/4.5);
            let txt=full;
            if(full.length>fits){
              const keep=fits-String(run.n).length-1;
              txt=keep>=3?shortName(a2.display).slice(0,keep)+" "+run.n:String(run.n);
            }
            body+=`<span class="run${changedIds.has(run.id)?" chg":""}" style="left:${left}px;width:${w}px;`+
                  `background:${c.bg};color:${c.fg}">${esc(txt)}</span>`;
          });
          body+='</span></div>';
        });
        body+='</div>';
      });
      body+='</div>';
    });
    body+='</section>';
  });

  const css=`@page{size:letter landscape;margin:.35in}
  body{font:11px/1.25 Arial,Helvetica,sans-serif;color:#111;margin:0;padding:14px 16px;background:#fff;
    -webkit-print-color-adjust:exact;print-color-adjust:exact}
  *{-webkit-print-color-adjust:exact;print-color-adjust:exact;box-sizing:border-box}
  h1{font-size:20px;margin:0 0 1px} .sub{font-size:12px;color:#555;margin:0 0 10px}
  h3{font-size:14px;margin:16px 0 5px;color:#001D64;border-bottom:2px solid #001D64;padding-bottom:2px}
  h4{margin:0 0 4px;font-size:8.5px;letter-spacing:.8px;text-transform:uppercase;color:#888;font-weight:700}
  section{page-break-inside:avoid}
  .stageBar{background:#eef0f4;color:#6b7280;text-align:center;letter-spacing:3px;font-size:8px;
    font-weight:700;padding:4px;border-radius:4px;margin-bottom:8px}
  .band{display:flex;gap:22px;justify-content:center;align-items:flex-start;margin-bottom:12px}
  .block{border:1px solid #dfe3ec;border-radius:7px;padding:6px 7px;flex:0 0 auto}
  .rw.gapAfter{margin-bottom:12px;position:relative}
  .rw.gapAfter::after{content:"";position:absolute;left:27px;right:0;bottom:-6px;
    border-top:1px dashed #b9c0cc}
  .seatcol{display:flex;justify-content:center;flex:0 0 auto}
  .rw{display:flex;align-items:center;gap:5px;margin-bottom:2px;position:relative}
  .rl{width:22px;text-align:right;font-size:8px;color:#888;flex:0 0 auto}
  .seats{display:flex;gap:${GAP}px;flex:0 0 auto}
  .pad{flex:0 0 auto}
  .s{width:${S_}px;height:${S_}px;border-radius:2px;background:#e8ebf2;flex:0 0 auto}
  .s.ch{border-radius:50%}
  .s.em{background:#fff;border:1px dashed #ccd2e0}
  .s.d11{background-image:radial-gradient(rgba(10,20,40,.34) 1px,transparent 1.2px);background-size:5px 5px}
  .runs{position:absolute;left:27px;top:0;height:${S_}px}
  .run{position:absolute;top:0;height:${S_}px;line-height:${S_}px;font-size:8.5px;font-weight:700;
    padding-left:2px;white-space:nowrap;overflow:hidden;border:1px solid rgba(20,25,40,.5);
    border-radius:3px;box-sizing:border-box}
  .run.chg{border:1.6px solid #b8002e;box-shadow:0 0 0 1px #fff}
  .legend{display:flex;gap:14px;flex-wrap:wrap;font-size:9.5px;color:#444;margin:0 0 6px}
  .lg i{display:inline-block;width:11px;height:11px;border-radius:2px;vertical-align:-2px;margin-right:4px}
  .lg i.dot{background-image:radial-gradient(rgba(10,20,40,.4) 1px,transparent 1.2px);background-size:5px 5px}
  .lg i.empty{background:#fff;border:1px dashed #ccd2e0}
  .lg i.chairlg{background:#e8ebf2;border-radius:50%}
  .lg i.chg{background:#fff;border:1.6px solid #b8002e}
  .foot{margin-top:10px;font-size:8px;color:#888}
  .noprint button,.noprint select{font:inherit;font-size:13px;padding:6px 12px;margin-right:8px;
    border-radius:7px;border:1px solid #c3c8d4;background:#fff;cursor:pointer}
  #sheet{zoom:1;transform-origin:top left}
  @media print{.noprint{display:none} body{padding:0}}`;

  const html=`<!doctype html><html><head><meta charset="utf-8">
  <title>${esc(S.title)} \u2014 Seating Map</title><style id="pcss">${css}</style></head><body>
  <p class="noprint"><button onclick="window.print()">Print / Save as PDF</button>
  <button onclick="window.close()">Close window</button>
  <select onchange="setSize(this.value)">
    <option value="letter">Letter</option><option value="tabloid">Tabloid 11\u00d717</option>
    <option value="poster">Poster 24\u00d736</option></select></p>
  <div id="sheet"><h1>${esc(S.title)}</h1>
  <p class="sub">Advisory seating map \u00b7 ${esc(planLabel())}${
    diffOn?" \u00b7 changes since "+esc(compareDoc.name)+" outlined in red":""}</p>
  <div class="legend">${legend}</div>
  ${body}
  </div><div class="foot">Squares are fixed seats, circles are loose chairs, dashed outlines are unassigned.
  Each advisory is outlined and labeled with its count. Colors follow the Andover palette by grade;
  Each grade has its own color from the Andover palette.</div>
  <script>function setSize(v){
  var m={letter:"letter landscape",tabloid:"11in 17in landscape",poster:"24in 36in landscape"};
  var z={letter:1,tabloid:1.45,poster:2.4};
  var s=document.getElementById("pcss");
  s.textContent=s.textContent.replace(/@page\\{size:[^;]+;/,"@page{size:"+m[v]+";");
  document.getElementById("sheet").style.zoom=z[v];}<\/script>
  </body></html>`;
  const w=window.open("","_blank");
  if(!w){alert("Your browser blocked the new window. Allow pop-ups for this page and try again.");return;}
  w.document.write(html);w.document.close();
}

/* ============================ ZIP + DOCX ============================ */
const CRCT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;
  for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function crc32(u8){let c=0xFFFFFFFF;for(let i=0;i<u8.length;i++)c=CRCT[(c^u8[i])&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}
function zip(files){
  const enc=new TextEncoder();const chunks=[];const central=[];let off=0;
  files.forEach(f=>{
    const name=enc.encode(f.name), data=enc.encode(f.data), crc=crc32(data);
    const lh=new DataView(new ArrayBuffer(30));
    lh.setUint32(0,0x04034b50,true);lh.setUint16(4,20,true);lh.setUint16(6,0,true);
    lh.setUint16(8,0,true);lh.setUint16(10,0,true);lh.setUint16(12,0,true);
    lh.setUint32(14,crc,true);lh.setUint32(18,data.length,true);lh.setUint32(22,data.length,true);
    lh.setUint16(26,name.length,true);lh.setUint16(28,0,true);
    chunks.push(new Uint8Array(lh.buffer),name,data);
    const ch=new DataView(new ArrayBuffer(46));
    ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);
    ch.setUint16(8,0,true);ch.setUint16(10,0,true);ch.setUint16(12,0,true);ch.setUint16(14,0,true);
    ch.setUint32(16,crc,true);ch.setUint32(20,data.length,true);ch.setUint32(24,data.length,true);
    ch.setUint16(28,name.length,true);ch.setUint16(30,0,true);ch.setUint16(32,0,true);
    ch.setUint16(34,0,true);ch.setUint16(36,0,true);ch.setUint32(38,0,true);ch.setUint32(42,off,true);
    central.push(new Uint8Array(ch.buffer),name);
    off+=30+name.length+data.length;
  });
  let cs=0;central.forEach(c=>cs+=c.length);
  const eo=new DataView(new ArrayBuffer(22));
  eo.setUint32(0,0x06054b50,true);eo.setUint16(8,files.length,true);eo.setUint16(10,files.length,true);
  eo.setUint32(12,cs,true);eo.setUint32(16,off,true);eo.setUint16(20,0,true);
  return new Blob([...chunks,...central,new Uint8Array(eo.buffer)],
    {type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
}
function run(t,o){o=o||{};return `<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/>${o.b?"<w:b/>":""}`+
  `<w:sz w:val="${o.sz||24}"/><w:szCs w:val="${o.sz||24}"/>${o.c?`<w:color w:val="${o.c}"/>`:""}`+
  `${o.sp?`<w:spacing w:val="${o.sp}"/>`:""}</w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r>`;}
function para(runs,o){o=o||{};
  return `<w:p><w:pPr>${o.align?`<w:jc w:val="${o.align}"/>`:""}`+
  `<w:spacing w:before="${o.before||0}" w:after="${o.after||0}"/>`+
  `${o.shd?`<w:shd w:val="clear" w:color="auto" w:fill="${o.shd}"/>`:""}`+
  `${o.rule?`<w:pBdr><w:bottom w:val="single" w:sz="12" w:space="6" w:color="${o.rule}"/></w:pBdr>`:""}`+
  `</w:pPr>${runs}</w:p>`;}
const BRK=`<w:p><w:r><w:br w:type="page"/></w:r></w:p>`;
const PALETTE=["C0392B","1F5FA9","1E7D4F","6B3FA0","C2610A","0F7B8A","A8296B","4C5A2E"];
function docColor(name,i){
  const m=S.docColors||{};
  return String(m[name]||PALETTE[i%PALETTE.length]).replace("#","").toUpperCase();
}
function cardXml(c,last){
  const col=c.color||"1F3864", n=c.adv.length;
  const nameSz = n<=2 ? 96 : (n===3 ? 80 : 68);
  const noteSz = Math.round(nameSz*0.52);
  const est = 320+3450+400+(n>1||c.seatCard?350:0)+n*nameSz*12+500;
  const before = Math.max(200, Math.round((11100-est)/2));
  let x="";
  x+=para(run(c.header,{sz:26,b:true,c:"FFFFFF",sp:40}),{align:"center",shd:col,before:0,after:0});
  x+=para(run(c.row,{sz:300,b:true,c:col}),{align:"center",before:before,after:0});
  x+=para(run("",{sz:8}),{rule:col,before:0,after:(n>1||c.seatCard)?160:260});
  if(c.seatCard)
    x+=para(run("THIS CARD HANGS HERE \u2014 FOLLOW THE ARROWS",{sz:26,c:"808080",sp:40}),{align:"center",after:80});
  else if(n>1)
    x+=para(run("ORDER FROM THIS AISLE  \u2193",{sz:26,c:"808080",sp:40}),{align:"center",after:80});
  c.adv.forEach(a=>{
    let r="";
    if(a.dir==="left")r+=run("\u2190  ",{sz:nameSz,b:true,c:col});
    if(a.dir==="here")r+=run("\u2193  ",{sz:nameSz,b:true,c:col});
    r+=run(a.n+": ",{sz:nameSz,b:true,c:"1A1A1A"});
    r+=run(String(a.c),{sz:nameSz,b:true,c:col});
    if(a.note)r+=run("  "+a.note,{sz:noteSz,c:"5A5A5A"});
    if(a.dir==="right")r+=run("  \u2192",{sz:nameSz,b:true,c:col});
    x+=para(r,{align:"center",after:40});
  });
  x+=para(run(c.foot,{sz:22,c:"A6A6A6"}),{align:"center",before:260});
  if(!last)x+=BRK;
  return x;
}
function docx(cards){
  const body=cards.map((c,i)=>cardXml(c,i===cards.length-1)).join("");
  const doc=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}
<w:sectPr><w:pgSz w:w="15840" w:h="12240" w:orient="landscape"/>
<w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720" w:header="0" w:footer="0" w:gutter="0"/>
</w:sectPr></w:body></w:document>`;
  return zip([
   {name:"[Content_Types].xml",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`},
   {name:"_rels/.rels",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`},
   {name:"word/_rels/document.xml.rels",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`},
   {name:"word/document.xml",data:doc}]);
}

/* ============================ card building ============================ */
function numish(s){const n=parseInt(s,10);return isNaN(n)?9999:n;}
function buildDocs(){
  const docs={};
  Object.entries(S.areas).forEach(([id,a])=>{
    if(!areaInPlan(id))return;
    const venue=(S.venues.find(v=>v.id===a.group)||{}).name||a.group;
    const ends=a.ends||[];
    if(!ends.length)return;
    a.rows.forEach(r=>{
      const runs=runsOf(id,r);
      if(!runs.length)return;
      if(r.seatCard){
        const end=ends[0];
        const anchor=(typeof r.anchor==="number")?r.anchor:0;
        const adv=runs.map(x=>({
          n:(advById(x.id)||{display:"?"}).display, c:x.n, note:seatNote(r,x),
          dir: (anchor>=x.start&&anchor<=x.end) ? "here" : (x.end<anchor ? "left" : "right")
        }));
        (docs[end.doc]=docs[end.doc]||[]).push({order:end.order||0,row:r.label,seatCard:true,
          header:(venue+" \u00b7 "+end.doc).toUpperCase(), foot:end.doc+"  \u00b7  "+a.name, adv});
        return;
      }
      ends.forEach(end=>{
        let rs=runs.slice();
        if(end.side==="right")rs=rs.reverse();
        (docs[end.doc]=docs[end.doc]||[]).push({order:end.order||0,row:r.label,seatCard:false,
          header:(venue+" \u00b7 "+end.doc).toUpperCase(), foot:end.doc+"  \u00b7  "+a.name,
          adv:rs.map(x=>({n:(advById(x.id)||{display:"?"}).display,c:x.n,note:seatNote(r,x)}))});
      });
    });
  });
  const names=Object.keys(docs).sort();
  names.forEach((k,i)=>{
    docs[k].sort((p,q)=>p.order-q.order||numish(p.row)-numish(q.row));
    const col=docColor(k,i);docs[k].forEach(c=>c.color=col);
  });
  return docs;
}
function docsForState(advisories,assignments){
  const a0=S.advisories,g0=S.assignments;
  S.advisories=advisories;S.assignments=assignments;
  let out;
  try{out=buildDocs();}finally{S.advisories=a0;S.assignments=g0;}
  return out;
}
function cardFingerprint(c){
  return (c.seatCard?"S":"P")+"|"+c.adv.map(x=>x.n+":"+x.c+(x.note||"")+(x.dir||"")).join("/");
}
function changedCards(docs){
  const prev=docsForState(compareDoc.advisories,compareDoc.assignments);
  const out={};let kept=0,total=0;
  Object.keys(docs).forEach(d=>{
    const before={};
    (prev[d]||[]).forEach(c=>before[c.row]=cardFingerprint(c));
    const list=docs[d].filter(c=>{total++;return before[c.row]!==cardFingerprint(c);});
    if(list.length){out[d]=list;kept+=list.length;}
  });
  return {docs:out,kept,total};
}
function exportCards(){
  const docs=buildDocs();
  if(!Object.keys(docs).length){alert("Nothing is assigned yet, so there are no cards to make.");return;}
  let use=docs,note="";
  if(compareDoc){
    const ch=changedCards(docs);
    if(!ch.kept){
      alert("No card differs from "+compareDoc.name+", so there is nothing new to print.");return;}
    const onlyChanged=confirm(
      ch.kept+" of "+ch.total+" cards differ from "+compareDoc.name+".\n\n"+
      "OK \u2014 download only those "+ch.kept+" changed cards.\n"+
      "Cancel \u2014 download the full set of "+ch.total+".");
    if(onlyChanged){use=ch.docs;note=" (changed cards only)";}
  }
  const names=Object.keys(use);
  names.forEach((n,i)=>setTimeout(()=>{
    dl(docx(use[n]),"Pew_Cards_"+n.replace(/\s+/g,"_")+(note?"_changed":"")+".docx");},i*350));
  const cn=S.docColorNames||{};
  status(`Downloading ${names.length} Word file${names.length===1?"":"s"}${note} \u2014 `+
    names.map(n=>n+(cn[n]?" ("+cn[n]+")":"")).join(", ")+".");
}
function dl(blob,name){
  const u=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=u;a.download=name;document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(u);a.remove();},2000);
}

/* ============================ files ============================ */
function docPayload(){
  return {version:4,kind:"seating",title:S.title,venues:S.venues,areas:S.areas,
    docColors:S.docColors,docColorNames:S.docColorNames,
    advisories:S.advisories,assignments:S.assignments,
    changeSets:S.changeSets||[],currentSet:S.currentSet||null,
    savedAt:new Date().toISOString()};
}
function suggestedName(){
  return (S.title||"seating").replace(/[\\/:*?"<>|]/g,"").replace(/\s+/g,"_")+".json";
}
async function saveDoc(){
  if(fileHandle && canWriteFiles){
    try{
      const perm=await fileHandle.queryPermission({mode:"readwrite"});
      if(perm!=="granted"){
        const asked=await fileHandle.requestPermission({mode:"readwrite"});
        if(asked!=="granted"){status("Permission to write that file was declined.");return;}
      }
      const w=await fileHandle.createWritable();
      await w.write(JSON.stringify(docPayload(),null,1));
      await w.close();
      fileName=fileHandle.name;markClean();autosave();
      status("Saved to "+fileName+".");
      return;
    }catch(err){
      if(err&&err.name==="AbortError")return;
      status("Couldn\u2019t write to that file, so it was downloaded instead.");
    }
  }
  return saveAsDoc();
}
async function saveAsDoc(){
  const name=suggestedName();
  if(dirHandle){
    const typed=prompt("File name inside \u201c"+dirName+"\u201d:",fileName||name);
    if(typed===null)return;
    const nm=typed.trim().replace(/[\\/:*?"<>|]/g,"")||name;
    try{
      const hnd=await dirHandle.getFileHandle(nm.endsWith(".json")?nm:nm+".json",{create:true});
      const w=await hnd.createWritable();
      await w.write(JSON.stringify(docPayload(),null,1));
      await w.close();
      fileHandle=hnd;fileName=hnd.name;markClean();autosave();
      status("Saved to "+esc(dirName)+"/"+esc(fileName)+".");
      return;
    }catch(err){status("Couldn\u2019t write into that folder; falling back to a download.");}
  }
  if(canWriteFiles){
    try{
      const hnd=await window.showSaveFilePicker({suggestedName:name,
        types:[{description:"Seating chart",accept:{"application/json":[".json"]}}]});
      const w=await hnd.createWritable();
      await w.write(JSON.stringify(docPayload(),null,1));
      await w.close();
      fileHandle=hnd;fileName=hnd.name;markClean();autosave();
      status("Saved as "+fileName+". From now on, Save writes straight back to it.");
      return;
    }catch(err){
      if(err&&err.name==="AbortError")return;
    }
  }
  dl(new Blob([JSON.stringify(docPayload(),null,1)],{type:"application/json"}),name);
  fileName=name;markClean();autosave();
  status("Downloaded "+name+". This browser can\u2019t write back to a file, so each save makes a new copy.");
}
async function openDoc(){
  if(canWriteFiles){
    try{
      const [hnd]=await window.showOpenFilePicker({multiple:false,
        types:[{description:"Seating chart",accept:{"application/json":[".json"]}}]});
      const f=await hnd.getFile();
      const obj=JSON.parse(await f.text());
      fileHandle=hnd;openFile(obj,hnd.name,hnd.name);
      return;
    }catch(err){
      if(err&&err.name==="AbortError")return;
    }
  }
  document.getElementById("fJson").click();
}
function saveVenue(){
  dl(new Blob([JSON.stringify({version:3,kind:"venue",title:S.title,venues:S.venues,
    areas:S.areas,docColors:S.docColors,docColorNames:S.docColorNames},null,1)],{type:"application/json"}),
    (S.title||"seating").replace(/\s+/g,"_")+"_seat_layout.json");
  status("Seat layout downloaded. It holds the rooms only \u2014 no names.");
}
function openFile(obj,fname,asFileName){
  let did=[];
  if(obj.areas&&Object.keys(obj.areas).length){
    S.areas=obj.areas;S.venues=obj.venues||S.venues;
    if(obj.docColors)S.docColors=obj.docColors;
    if(obj.docColorNames)S.docColorNames=obj.docColorNames;
    curVenue=null;did.push("seat layout");
  }
  if(obj.advisories){S.advisories=obj.advisories;sortAdv();did.push("advisories");}
  if(obj.assignments){S.assignments=obj.assignments;did.push("seat assignments");}
  if(obj.changeSets){S.changeSets=obj.changeSets;S.currentSet=obj.currentSet||null;
    did.push(plural(obj.changeSets.length,"saved version"));}
  if(obj.title)S.title=obj.title;
  if(!did.length){alert("That file didn\u2019t contain a seat layout or a roster.");return;}
  const dropped=reconcile();
  sel=null;
  // a file carrying both advisories and seats IS the document; a layout-only file is an import
  const isDocument=!!(obj.advisories&&obj.assignments);
  if(asFileName!==undefined){fileName=asFileName;markClean();}
  else if(isDocument){fileName=fname;fileHandle=null;markClean();}
  else markDirty();
  resetHistory("Opened "+fname);
  renderAll();autosave();
  status("Loaded "+fname+" \u2014 "+did.join(" and ")+
    (dropped.count?`. ${dropped.count} seat${dropped.count===1?"":"s"} could not be placed (${dropped.where}).`:"."));
  if(dropped.count)
    alert(`Loaded, and kept everything that fits.\n\n${dropped.count} seat assignment`+
      `${dropped.count===1?"":"s"} referred to rows or seats that don't exist in the current seat `+
      `layout, so ${dropped.count===1?"it was":"they were"} left out:\n\n${dropped.where}\n\n`+
      `Everything else was loaded. If this is unexpected, open the matching seat layout file first, `+
      `then open this file again.`);
}
function reconcile(){
  let count=0;const where={};
  for(const k in S.assignments){
    const p=k.split("|"), a=S.areas[p[0]], r=a&&a.rows.find(x=>String(x.label)===p[1]);
    if(!r||+p[2]>=r.seats){count++;where[p[0]+" row "+p[1]]=1;delete S.assignments[k];}
  }
  const list=Object.keys(where);
  return {count,where:list.slice(0,8).join(", ")+(list.length>8?", \u2026":"")};
}
function resetBlank(){
  if(!confirm("Clear every advisory and every seat assignment?\n\nThe room layout stays as it is. "+
    "You can undo this with "+(navigator.platform.indexOf("Mac")>=0?"\u2318Z":"Ctrl+Z")+"."))return;
  S.advisories=[];S.assignments={};sel=null;commit("Reset to blank");
  status("Cleared. Load a roster to begin again.");
}

/* ---------- comparing against an earlier saved file ---------- */
function setCompare(obj,fname){
  if(!obj.assignments||!obj.advisories){
    alert("That file doesn\u2019t hold advisories and seat assignments, so there is nothing to compare.");return;}
  compareDoc={name:fname,title:obj.title||fname,advisories:obj.advisories,assignments:obj.assignments};
  paintCompareChip();
  const d=diffSummary();
  status("Comparing with "+esc(fname)+" \u2014 "+d.changed+" advisor row"+(d.changed===1?"":"s")+
    " changed, "+d.added+" added, "+d.removed+" removed.");
}
function clearCompare(){compareDoc=null;paintCompareChip();status("Comparison turned off.");}
function paintCompareChip(){
  const btn=document.getElementById("bCompare");
  if(btn){
    btn.textContent=compareDoc?("Comparing: "+compareDoc.name+"  \u2715"):"Compare\u2026";
    btn.className=compareDoc?"on":"";
    btn.title=compareDoc?"Click to stop comparing":"Compare with a saved version";
  }
  const el=document.getElementById("compareChip");
  if(!compareDoc){el.innerHTML="";return;}
  el.innerHTML='<span class="chip2">vs '+esc(compareDoc.name)+' <button title="Stop comparing">\u2715</button></span>';
  el.querySelector("button").onclick=clearCompare;
}
function rowsFor(id,assignments){
  const byArea={};
  for(const k in assignments){
    if(assignments[k]!==id||!areaInPlan(k.split("|")[0]))continue;
    const p=k.split("|");(byArea[p[0]]=byArea[p[0]]||new Set()).add(p[1]);
  }
  const parts=[];
  Object.keys(byArea).sort().forEach(a=>{
    const g=(S.areas[a]||{}).group;
    const pre=g==="kemper"?"Kmp ":(g==="jbh"?"Barry ":"");
    const labs=[...byArea[a]];
    const nums=labs.filter(x=>/^\d+$/.test(x)).map(Number).sort((x,y)=>x-y);
    const other=labs.filter(x=>!/^\d+$/.test(x)).sort();
    const out=[];let i=0;
    while(i<nums.length){let j=i;while(j+1<nums.length&&nums[j+1]===nums[j]+1)j++;
      out.push(i===j?String(nums[i]):nums[i]+"-"+nums[j]);i=j+1;}
    const all=out.concat(other);
    if(all.length)parts.push(pre+all.join(" & "));
  });
  return parts.join("  &  ");
}
function diffFor(a){
  // returns {state, oldName, oldRows, rows}
  const rows=rowsFor(a.id,S.assignments);
  if(!compareDoc)return {state:"same",rows};
  const prev=compareDoc.advisories.find(x=>x.id===a.id);
  if(!prev)return {state:"added",rows};
  const oldRows=rowsFor(a.id,compareDoc.assignments);
  const renamed=(prev.display||"")!==(a.display||"");
  const moved=oldRows!==rows;
  return {state:(renamed||moved)?"changed":"same",
    renamed,moved,oldName:prev.display,oldRows,rows};
}
function diffSummary(){
  let changed=0,added=0,removed=0;
  if(!compareDoc)return {changed,added,removed};
  const live=new Set();
  S.advisories.forEach(a=>{
    if(a.type==="reserved")return;
    live.add(a.id);
    const d=diffFor(a);
    if(!d.rows){if(d.oldRows)removed++;return;}      // still listed, but no longer seated
    if(d.state==="added")added++;
    else if(d.state==="changed")changed++;
  });
  compareDoc.advisories.forEach(p=>{
    if(p.type==="reserved")return;
    if(!live.has(p.id)&&rowsFor(p.id,compareDoc.assignments))removed++;
  });
  return {changed,added,removed};
}

/* ---------- term and year pickers, used wherever a version is named ---------- */
const TERMS=["Fall","Winter","Spring"];
function yearOptions(){
  const now=new Date().getFullYear(), out=[];
  for(let y=now-1;y<=2035;y++)out.push(y);
  return out;
}
function termPicker(existing){
  const wrap=document.createElement("span");
  wrap.style.cssText="display:inline-flex;gap:6px";
  const t=document.createElement("select"), y=document.createElement("select");
  t.innerHTML=TERMS.map(x=>`<option>${x}</option>`).join("");
  y.innerHTML=yearOptions().map(x=>`<option>${x}</option>`).join("");
  const m=String(existing||"").match(/(Fall|Winter|Spring)\s*(\d{4})/i);
  const now=new Date();
  if(m){t.value=m[1][0].toUpperCase()+m[1].slice(1).toLowerCase();y.value=m[2];}
  else{
    const mo=now.getMonth();                       // a sensible default for today
    t.value=mo>=8?"Fall":(mo<=2?"Winter":"Spring");
    y.value=String(now.getFullYear());
  }
  wrap.appendChild(t);wrap.appendChild(y);
  wrap.value=()=>t.value+" "+y.value;
  return wrap;
}

/* ============================ change sets ============================ */
function newId(){return "cs"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);}
function docSnap(){
  return JSON.parse(JSON.stringify({advisories:S.advisories,assignments:S.assignments,areas:S.areas}));
}
function chapelLowerIds(){
  const out=[];
  S.advisories.forEach(a=>{
    if(gradeKey(a)!=="10")return;
    for(const k in S.assignments){
      if(S.assignments[k]!==a.id)continue;
      const g=(S.areas[k.split("|")[0]]||{}).group||"";
      if(g.indexOf("chapel")===0){out.push(a.id);return;}
    }
  });
  return out;
}
function addChangeSet(term,detail,requests,steps){
  S.changeSets=S.changeSets||[];
  S.changeSets.push({id:newId(),term:term||"",detail:detail||"",at:Date.now(),
    requests:requests||[],steps:steps||[],chapelLowers:chapelLowerIds(),snap:docSnap()});
  S.currentSet=S.changeSets[S.changeSets.length-1].id;
}
function revertToSet(id){
  const cs=(S.changeSets||[]).find(x=>x.id===id);
  if(!cs)return;
  S.advisories=JSON.parse(JSON.stringify(cs.snap.advisories));
  S.assignments=JSON.parse(JSON.stringify(cs.snap.assignments));
  if(cs.snap.areas)S.areas=JSON.parse(JSON.stringify(cs.snap.areas));
  S.currentSet=id;sel=null;
  commit("Reverted to \u201c"+(cs.term||"snapshot")+(cs.detail?" \u2014 "+cs.detail:"")+"\u201d");
}
function showVersions(){
  const box=document.getElementById("modalBox");
  const sets=S.changeSets||[];
  box.innerHTML='<div class="closeRow"><h2 style="margin:0">Versions</h2><button id="mClose">Close</button></div>'+
    '<p class="sethint">Each saved version is a point you can return to. Nothing is thrown away \u2014 after going '+
    'back you can jump forward again.</p>'+
    '<div class="setrow" id="vRow"></div>'+
    (sets.length?'<div class="histlist" id="vList"></div>':
      '<p class="sethint">No versions saved yet.</p>');
  document.getElementById("mClose").onclick=closeHelp;
  const vRow=document.getElementById("vRow");
  const vTerm=termPicker(sets.length?sets[sets.length-1].term:"");
  const vDetail=input("text","");
  vDetail.placeholder="detail \u2014 e.g. December only, keeps fall";
  vRow.appendChild(vTerm);vRow.appendChild(vDetail);
  vRow.appendChild(ctl("Save a version now",()=>{
    addChangeSet(vTerm.value(),vDetail.value.trim(),[],[]);
    commit("Saved version \u201c"+vTerm.value()+"\u201d");showVersions();
  },"primary"));
  const L=document.getElementById("vList");
  if(L)sets.forEach(cs=>{
    const d=document.createElement("div");
    d.className="histrow"+(cs.id===S.currentSet?" now":"");
    d.innerHTML='<span><b>'+esc(cs.term||"(no term)")+'</b>'+
      (cs.detail?' \u2014 '+esc(cs.detail):'')+
      (cs.steps&&cs.steps.length?'<div class="hint">'+esc(cs.steps.length+" planned move"+
        (cs.steps.length===1?"":"s"))+'</div>':'')+
      '</span><span class="t">'+new Date(cs.at).toLocaleDateString()+'</span>';
    d.onclick=()=>{
      if(!confirm("Go back to \u201c"+(cs.term||"this version")+"\u201d?\n\nCurrent unsaved work stays in undo history."))return;
      revertToSet(cs.id);showVersions();
    };
    L.appendChild(d);
  });
  document.getElementById("modal").classList.add("open");
}

/* ============================ planner ============================ */
function runsIn(asg,areaId,row){
  const out=[];let cur=null;
  for(let i=0;i<row.seats;i++){
    const o=asg[areaId+"|"+row.label+"|"+i]||null;
    if(cur&&cur.id===o){cur.n++;cur.end=i;}
    else{cur={id:o,n:1,start:i,end:i};out.push(cur);}
  }
  return out.filter(r=>r.id);
}
function eachRow(fn){
  Object.entries(S.areas).forEach(([id,a])=>a.rows.forEach(r=>fn(id,a,r)));
}
function sizesIn(asg){
  const n={};for(const k in asg)n[asg[k]]=(n[asg[k]]||0)+1;return n;
}
function rowsTouchedKey(areaId,row){return areaId+"|"+row.label;}
function cardWeight(areaId,row){
  const a=S.areas[areaId];if(!a)return 1;
  if(row&&row.seatCard)return 1;
  return Math.max(1,(a.ends||[]).length);
}
function weighOf(rk){
  const p=rk.split("|"), a=S.areas[p[0]];
  const r=a&&a.rows.find(x=>String(x.label)===p[1]);
  return cardWeight(p[0],r);
}
// edges: moving one seat from `from` to `to` across a shared boundary in one row
function boundaryEdges(asg){
  const edges=[];
  Object.entries(S.areas).forEach(([id,a])=>{
    const perRow=a.rows.map(r=>runsIn(asg,id,r));
    a.rows.forEach((r,ri)=>{
      const runs=perRow[ri];
      // side by side in the same row
      for(let i=1;i<runs.length;i++){
        const L=runs[i-1],R=runs[i];
        if(R.start!==L.end+1)continue;
        edges.push({from:L.id,to:R.id,area:id,row:r,seat:L.end});
        edges.push({from:R.id,to:L.id,area:id,row:r,seat:R.start});
      }
      // an unused seat beside a run is a seat anyone can be routed to
      runs.forEach(M=>{
        [M.start-1,M.end+1].forEach(seat=>{
          if(seat<0||seat>=r.seats)return;
          if(!asg[id+"|"+r.label+"|"+seat])
            edges.push({from:"__EMPTY__",to:M.id,area:id,row:r,seat});
        });
      });
      // stacked in the row above or below: a blob grows around the corner
      [ri-1,ri+1].forEach(rj=>{
        if(rj<0||rj>=a.rows.length)return;
        perRow[rj].forEach(N=>{
          runs.forEach(M=>{
            if(M.id===N.id)return;
            [M.start,M.end].forEach(seat=>{           // only the ends, so M stays contiguous
              if(seat>=N.start-1&&seat<=N.end+1)
                edges.push({from:M.id,to:N.id,area:id,row:r,seat});
            });
          });
        });
      });
    });
  });
  return edges;
}
function rowsOfAdvisory(asg,id){
  const s=new Set();
  for(const k in asg)if(asg[k]===id)s.add(k.split("|").slice(0,2).join("|"));
  return s;
}
function freeEndSeat(asg,id){
  let best=null;
  Object.entries(S.areas).forEach(([aid,a])=>a.rows.forEach(r=>{
    runsIn(asg,aid,r).forEach(run=>{
      if(run.id!==id||run.n<=1)return;
      [run.end,run.start].forEach(seat=>{
        if(best)return;
        best={key:aid+"|"+r.label+"|"+seat,rowKey:aid+"|"+r.label};
      });
    });
  }));
  return best;
}
function emptyNextTo(asg,id){
  let best=null;
  Object.entries(S.areas).forEach(([aid,a])=>a.rows.forEach(r=>{
    runsIn(asg,aid,r).forEach(run=>{
      if(run.id!==id||best)return;
      [run.start-1,run.end+1].forEach(seat=>{
        if(best||seat<0||seat>=r.seats)return;
        const k=aid+"|"+r.label+"|"+seat;
        if(!asg[k])best={key:k,rowKey:aid+"|"+r.label};
      });
    });
  }));
  return best;
}
function gradeOfId(id){const a=S.advisories.find(x=>x.id===id);return gradeKey(a);}
// cheapest chain that takes one seat from `fromId` and gives it to `toId`
function findChain(asg,fromId,toId,dirtyRows){
  const edges=boundaryEdges(asg);
  const out={};edges.forEach(e=>{(out[e.from]=out[e.from]||[]).push(e);});
  const dist={},prev={};dist[fromId]=0;
  const pq=[[0,fromId]];
  while(pq.length){
    pq.sort((a,b)=>a[0]-b[0]);
    const [d,u]=pq.shift();
    if(d>(dist[u]===undefined?Infinity:dist[u]))continue;
    if(u===toId)break;
    (out[u]||[]).forEach(e=>{
      const rk=rowsTouchedKey(e.area,e.row);
      let w=dirtyRows.has(rk)?0:cardWeight(e.area,e.row);
      if(gradeOfId(e.from)!==gradeOfId(e.to))w+=2;
      const nd=d+w+0.01;
      if(nd<(dist[e.to]===undefined?Infinity:dist[e.to])){dist[e.to]=nd;prev[e.to]=e;pq.push([nd,e.to]);}
    });
  }
  if(dist[toId]===undefined)return null;
  const path=[];let cur=toId;
  while(cur!==fromId){const e=prev[cur];if(!e)return null;path.unshift(e);cur=e.from;}
  return path;
}
function applyChain(asg,path,dirtyRows){
  path.forEach(e=>{
    asg[e.area+"|"+e.row.label+"|"+e.seat]=e.to;
    dirtyRows.add(rowsTouchedKey(e.area,e.row));
  });
}
// swap the locations of a cycle of advisories whose sizes line up
function applyCycle(asg,cycle,dirtyRows){
  const seatsOf={};
  cycle.forEach(id=>{seatsOf[id]=[];});
  for(const k in asg)if(seatsOf[asg[k]])seatsOf[asg[k]].push(k);
  cycle.forEach((id,i)=>{
    const taker=cycle[(i+1)%cycle.length];
    seatsOf[id].forEach(k=>{asg[k]=taker;dirtyRows.add(k.split("|").slice(0,2).join("|"));});
  });
}
function findCycle(sizes,targets,ids,maxLen){
  // id A can hand its block to B when A's current size equals B's target size
  for(const start of ids){
    const seen=[start];
    let cur=start;
    for(let step=0;step<(maxLen||4);step++){
      const nxt=ids.find(x=>!seen.includes(x)&&(sizes[cur]||0)===(targets[x]||0)&&
        (targets[x]||0)!==(sizes[x]||0));
      if(!nxt)break;
      seen.push(nxt);cur=nxt;
      if((sizes[cur]||0)===(targets[start]||0)&&seen.length>1)return seen;
    }
  }
  return null;
}

/* ============================ make changes: batch + builder ============================ */
let reqs=[];
function reqText(r){
  const nm=id=>(advById(id)||{display:"?"}).display;
  if(r.kind==="rename")return "Advisor change: "+nm(r.id)+" \u2192 "+r.to;
  if(r.kind==="move")return "Move "+plural(r.n,"student")+" from "+nm(r.from)+" to "+nm(r.to);
  if(r.kind==="size")return "Adjust "+nm(r.id)+": "+(r.delta>0?"+":"\u2212")+
    plural(Math.abs(r.delta),"student")+(r.reason?" \u2014 "+r.reason:"");
  if(r.kind==="rotate")return "Rotate the lowers: bring "+plural(r.inIds.length,"advisory")+" into the chapel";
  return "?";
}
function planBatch(list){
  const asg=JSON.parse(JSON.stringify(S.assignments));
  const steps=[],warn=[];
  const dirty=new Set();
  const renames=[];
  const sizes=sizesIn(asg);
  const target=Object.assign({},sizes);

  list.forEach(r=>{
    if(r.kind==="rename"){renames.push(r);steps.push({t:"Rename "+(advById(r.id)||{}).display+" to "+r.to,
      why:"A name change moves nobody \u2014 every seat stays exactly where it is.",cards:0});}
    if(r.kind==="move"){target[r.from]=(target[r.from]||0)-r.n;target[r.to]=(target[r.to]||0)+r.n;}
    if(r.kind==="size"){target[r.id]=(target[r.id]||0)+r.delta;}
    if(r.kind==="rotate"){
      // swap each outgoing chapel advisory with an incoming Kemper one, matched by size
      const outs=r.outIds.slice().sort((a,b)=>(sizes[b]||0)-(sizes[a]||0));
      const ins=r.inIds.slice().sort((a,b)=>(sizes[b]||0)-(sizes[a]||0));
      const n=Math.min(outs.length,ins.length);
      for(let i=0;i<n;i++){
        const o=outs[i],inn=ins[i];
        applyCycle(asg,[o,inn],dirty);
        const d=(sizes[o]||0)-(sizes[inn]||0);
        steps.push({t:(advById(inn)||{}).display+" takes "+(advById(o)||{}).display+"\u2019s chapel seats, "+
          (advById(o)||{}).display+" takes theirs in Kemper",
          why:"Matched by size ("+(sizes[inn]||0)+" vs "+(sizes[o]||0)+")"+
            (d?", leaving "+Math.abs(d)+" to settle with a shift":", an exact fit"),cards:0});
      }
      outs.concat(ins).forEach(id=>{const a=advById(id);if(a&&a.count)target[id]=a.count;});
      if(outs.length!==ins.length)
        warn.push("The two groups aren\u2019t the same length ("+outs.length+" out, "+ins.length+" in); "+
          "the leftovers were not moved.");
    }
  });

  // settle the remaining +/- with whole-block cycles first, then boundary chains
  const cur=sizesIn(asg);
  const deltas={};
  Object.keys(target).forEach(id=>{const d=(target[id]||0)-(cur[id]||0);if(d)deltas[id]=d;});
  let guard=0;
  const newRows=path=>{const s=new Set();path.forEach(e=>{const rk=rowsTouchedKey(e.area,e.row);
    if(!dirty.has(rk))s.add(rk);});
    let c=0;s.forEach(rk=>c+=weighOf(rk));return c;};
  while(Object.keys(deltas).length&&guard++<200){
    const ids=Object.keys(deltas);
    const givers=ids.filter(i=>deltas[i]<0), takers=ids.filter(i=>deltas[i]>0);

    // every option is costed the same way: how many extra rows get reprinted
    let chain=null;
    givers.forEach(g=>takers.forEach(t=>{
      const p=findChain(asg,g,t,dirty);
      if(!p)return;
      const c=newRows(p);
      if(!chain||c<chain.cost)chain={g,t,path:p,cost:c};
    }));
    let fromEmpty=null;
    takers.forEach(t=>{
      const p=findChain(asg,"__EMPTY__",t,dirty);
      if(!p)return;
      const c=newRows(p);
      if(!fromEmpty||c<fromEmpty.cost)fromEmpty={t,path:p,cost:c};
    });
    let toEmpty=null;
    givers.forEach(g=>{
      const r=freeEndSeat(asg,g);
      if(!r)return;
      const c=dirty.has(r.rowKey)?0:weighOf(r.rowKey);
      if(!toEmpty||c<toEmpty.cost)toEmpty={g,seat:r,cost:c};
    });
    let cyc=null,cycCost=Infinity;
    const c0=findCycle(sizesIn(asg),target,ids,4);
    if(c0){
      const rows=new Set();
      c0.forEach(id=>rowsOfAdvisory(asg,id).forEach(rk=>{if(!dirty.has(rk))rows.add(rk);}));
      rows.forEach(rk=>cycCost=(cycCost===Infinity?0:cycCost)+weighOf(rk));
      if(cycCost===Infinity)cycCost=0;
      const g0=gradeOfId(c0[0]);
      c0.forEach(id=>{if(gradeOfId(id)!==g0)cycCost+=8;});
      cyc=c0;
    }

    // a chain settles two deltas at once, so it competes against the pair of one-sided fixes
    const pairCost=(toEmpty?toEmpty.cost:Infinity)+(fromEmpty?fromEmpty.cost:Infinity);
    const chainCost=chain?chain.cost:Infinity;
    const best=Math.min(chainCost,pairCost,cycCost,
      toEmpty?toEmpty.cost:Infinity, fromEmpty?fromEmpty.cost:Infinity);
    if(best===Infinity){
      ids.forEach(i=>{
        const over=deltas[i]>0;
        const rows=[...rowsOfAdvisory(asg,i)].map(rk=>rk.split("|")[1]).join(", ");
        warn.push((advById(i)||{}).display+" is "+(over?"short by ":"over by ")+Math.abs(deltas[i])+
          ". Every seat around them is taken, so nothing can be shifted. "+
          (over?("Add a seat to one of their rows ("+rows+") in Edit seats, then run this again.")
               :("Remove a seat from one of their rows ("+rows+"), or seat the spare student elsewhere.")));
      });
      break;
    }
    if(cycCost===best&&cyc){
      const g0=gradeOfId(cyc[0]);
      if(cyc.some(id=>gradeOfId(id)!==g0))
        warn.push("Trading blocks between "+cyc.map(id=>(advById(id)||{}).display).join(" and ")+
          " mixes grades, but no cheaper route existed.");
      applyCycle(asg,cyc,dirty);
      steps.push({t:"Swap whole blocks: "+cyc.map(id=>(advById(id)||{}).display).join(" \u2192 ")+
        " \u2192 "+(advById(cyc[0])||{}).display,
        why:"Their sizes already line up, so trading places costs "+plural(cycCost,"card")+
          " \u2014 fewer than shifting seats one at a time.",cards:cycCost});
      const s2=sizesIn(asg);
      Object.keys(deltas).forEach(id=>{const d=(target[id]||0)-(s2[id]||0);if(d)deltas[id]=d;else delete deltas[id];});
      continue;
    }
    if(chainCost===best&&chain&&chainCost<=pairCost){
      applyChain(asg,chain.path,dirty);
      const via=chain.path.slice(0,-1).map(e=>(advById(e.to)||{}).display);
      steps.push({t:"One seat from "+(advById(chain.g)||{}).display+" to "+(advById(chain.t)||{}).display+
        (via.length?" (via "+via.join(", ")+")":""),
        why:via.length?"They don\u2019t touch, so the seat passes along "+plural(chain.path.length,"boundary")+
          ", nudging the advisories in between. "+plural(chain.cost,"card")+" reprinted.":
          "They sit side by side, so the boundary simply moves one seat.",cards:chain.cost});
      deltas[chain.g]++;deltas[chain.t]--;
      if(!deltas[chain.g])delete deltas[chain.g];
      if(!deltas[chain.t])delete deltas[chain.t];
      continue;
    }
    if(toEmpty&&toEmpty.cost<=(fromEmpty?fromEmpty.cost:Infinity)){
      delete asg[toEmpty.seat.key];dirty.add(toEmpty.seat.rowKey);
      steps.push({t:(advById(toEmpty.g)||{}).display+" gives up one seat, left empty",
        why:"Cheaper than passing the seat along to whoever needs one \u2014 it just stays empty.",cards:toEmpty.cost});
      deltas[toEmpty.g]++;if(!deltas[toEmpty.g])delete deltas[toEmpty.g];
      continue;
    }
    if(fromEmpty){
      applyChain(asg,fromEmpty.path,dirty);
      steps.push({t:(advById(fromEmpty.t)||{}).display+" gains a seat from spare space in the room",
        why:"There was an unused seat within reach, so nobody had to shrink. "+
          plural(fromEmpty.cost,"card")+" reprinted.",cards:fromEmpty.cost});
      deltas[fromEmpty.t]--;if(!deltas[fromEmpty.t])delete deltas[fromEmpty.t];
      continue;
    }
    break;
  }
  return {assignments:asg,renames,steps,warn,rows:dirty};
}
function cardsChangedBy(asg){
  const a0=S.assignments;S.assignments=asg;
  let after;try{after=buildDocs();}finally{S.assignments=a0;}
  const before=buildDocs();
  let n=0;
  Object.keys(after).forEach(d=>{
    const map={};(before[d]||[]).forEach(c=>map[c.row]=cardFingerprint(c));
    (after[d]||[]).forEach(c=>{if(map[c.row]!==cardFingerprint(c))n++;});
  });
  return n;
}
function nextLowerThird(){
  const tenth=S.advisories.filter(a=>gradeKey(a)==="10").map(a=>a.id);
  const inChapel=new Set(chapelLowerIds());
  const been=new Set();
  (S.changeSets||[]).forEach(cs=>(cs.chapelLowers||[]).forEach(id=>been.add(id)));
  chapelLowerIds().forEach(id=>been.add(id));
  let pool=tenth.filter(id=>!inChapel.has(id)&&!been.has(id));
  if(pool.length<3)pool=tenth.filter(id=>!inChapel.has(id));   // all three thirds have had a turn
  const sizes=sizesIn(S.assignments);
  const outs=[...inChapel];
  const target=outs.reduce((s,id)=>s+(sizes[id]||0),0);
  const slots=outs.length;
  const avail=pool.slice();
  const chosen=[];let tot=0;
  for(let i=0;i<slots&&avail.length;i++){
    const want=(target-tot)/(slots-i);                 // the size that keeps us on pace
    avail.sort((a,b)=>Math.abs((sizes[a]||0)-want)-Math.abs((sizes[b]||0)-want));
    const pick=avail.shift();chosen.push(pick);tot+=sizes[pick]||0;
  }
  return {outIds:outs,inIds:chosen,outSeats:target,inSeats:tot};
}
function showChanges(){
  const box=document.getElementById("modalBox");
  box.innerHTML='<div class="closeRow"><h2 style="margin:0">Make changes</h2>'+
    '<button id="mClose">Close</button></div>'+
    '<p class="sethint">Build up the whole batch of changes first, then let the app work out the seating. '+
    'A batch is cheaper than the same changes one at a time, because moves can share rows. '+
    'Staged changes show in the advisory list on the left until you apply them; closing this window keeps them.</p>'+
    '<h3>Add a change</h3><div class="setrow" id="cPick"></div><div id="cForm"></div>'+
    '<h3>This batch</h3><div id="cList"></div>'+
    '<div class="setrow" style="margin-top:14px"><button id="cPlan" class="primary">Work out the seating</button>'+
    '<button id="cClear">Clear the batch</button>'+
    '<span style="margin-left:auto;display:flex;align-items:center;gap:6px">'+
      '<span class="sethint">advanced</span>'+
      '<button id="cLoad">Load a batch from a file\u2026</button></span></div>'+
    '<div id="cPlanOut"></div>';
  document.getElementById("mClose").onclick=closeHelp;
  const pick=document.getElementById("cPick");
  [["rename","Advisor change"],["move","Move students"],["size","Adjust an advisory\u2019s size"],
   ["rotate","Rotate the lowers"]].forEach(([k,label])=>
    pick.appendChild(ctl(label,()=>formFor(k))));
  renderReqList();
  document.getElementById("cPlan").onclick=runPlan;
  document.getElementById("cLoad").onclick=()=>document.getElementById("fBatch").click();
  document.getElementById("cClear").onclick=()=>{
    if(!reqs.length)return;
    if(!confirm("Remove every change from this batch?"))return;
    reqs=[];renderReqList();document.getElementById("cPlanOut").innerHTML="";
  };
  document.getElementById("modal").classList.add("open");
}
function advSelect(exclude,only10){
  const s=document.createElement("select");
  s.innerHTML='<option value="">Choose an advisory\u2026</option>'+
    S.advisories.filter(a=>a.type!=="reserved"&&a.id!==exclude&&(!only10||gradeKey(a)==="10"))
      .map(a=>`<option value="${esc(a.id)}">${esc(a.display)}${a.grade?" ("+esc(a.grade)+")":""}</option>`).join("");
  return s;
}
function formFor(kind){
  const f=document.getElementById("cForm");f.innerHTML="";
  if(kind==="rename"){
    const who=advSelect(),to=input("text","");to.placeholder="New advisor last name";
    f.appendChild(field("Advisory",who));f.appendChild(field("New advisor",to));
    f.appendChild(field("",ctl("Add to batch",()=>{
      if(!who.value||!to.value.trim())return alert("Pick an advisory and type the new name.");
      reqs.push({kind:"rename",id:who.value,to:to.value.trim()});f.innerHTML="";renderReqList();})));
  }
  if(kind==="move"){
    const from=advSelect(),to=advSelect(),n=input("number",1);n.min=1;
    f.appendChild(field("From",from));f.appendChild(field("To",to));f.appendChild(field("How many",n));
    f.appendChild(field("",ctl("Add to batch",()=>{
      if(!from.value||!to.value||from.value===to.value)return alert("Pick two different advisories.");
      reqs.push({kind:"move",from:from.value,to:to.value,n:Math.max(1,parseInt(n.value,10)||1)});
      f.innerHTML="";renderReqList();})));
  }
  if(kind==="size"){
    const who=advSelect(),n=input("number",1);n.min=1;
    const dir=document.createElement("select");
    dir.innerHTML='<option value="1">gains</option><option value="-1">loses</option>';
    const why=document.createElement("select");
    why.innerHTML='<option>roster correction</option><option>student left the school</option>'+
      '<option>student joined the school</option><option>leave of absence</option>'+
      '<option>returned from leave</option><option>other</option>';
    const note=input("text","");note.placeholder="optional \u2014 your own wording";
    f.appendChild(field("Advisory",who));
    f.appendChild(field("How many",n));
    f.appendChild(field("The advisory",dir));
    f.appendChild(field("Reason",why));
    f.appendChild(field("Note",note));
    f.appendChild(Object.assign(document.createElement("p"),{className:"sethint",
      innerHTML:"Use this when an advisory\u2019s number changes without a matching change somewhere else \u2014 "+
        "most often because the roster you were given was out of date. The reason is kept in the version log, "+
        "so next year it still says what happened. A seat is taken from, or handed back to, spare space in the room."}));
    f.appendChild(field("",ctl("Add to batch",()=>{
      if(!who.value)return alert("Pick an advisory.");
      reqs.push({kind:"size",id:who.value,
        delta:(parseInt(dir.value,10))*Math.max(1,parseInt(n.value,10)||1),
        reason:note.value.trim()||why.value});
      f.innerHTML="";renderReqList();})));
  }
  if(kind==="rotate"){
    const r=nextLowerThird();
    const nm=id=>(advById(id)||{display:"?"}).display;
    f.innerHTML='<p class="sethint">Out of the chapel ('+r.outSeats+' students): '+
      esc(r.outIds.map(nm).join(", "))+'<br><br>Into the chapel ('+r.inSeats+' students): '+
      esc(r.inIds.map(nm).join(", "))+'</p>';
    f.appendChild(field("",ctl("Add to batch",()=>{
      if(!r.inIds.length)return alert("No 10th-grade advisories left to rotate in.");
      reqs.push({kind:"rotate",outIds:r.outIds,inIds:r.inIds});f.innerHTML="";renderReqList();})));
  }
}
function renderReqList(){
  renderSide();
  const L=document.getElementById("cList");if(!L)return;
  L.innerHTML="";
  if(!reqs.length){L.innerHTML='<p class="sethint">Nothing in the batch yet.</p>';return;}
  reqs.forEach((r,i)=>{
    const d=document.createElement("div");d.className="setrow";
    d.innerHTML='<span style="flex:1 1 auto">'+esc(reqText(r))+'</span>';
    d.appendChild(ctl("Remove",()=>{reqs.splice(i,1);renderReqList();
      document.getElementById("cPlanOut").innerHTML="";}));
    L.appendChild(d);
  });
}
let pendingPlan=null;
function runPlan(){
  if(!reqs.length)return alert("Add at least one change first.");
  const out=document.getElementById("cPlanOut");
  out.innerHTML='<p class="sethint">Working\u2026</p>';
  setTimeout(()=>{
    const p=planBatch(reqs);
    pendingPlan=p;
    const cards=cardsChangedBy(p.assignments);
    let html='<h3>The plan</h3><p class="sethint"><b>'+plural(cards,"pew card")+' would change.</b> '+
      'That is the number of printed cards whose wording differs, which is the thing worth minimizing.</p>';
    if(p.warn.length)html+='<p class="sethint" style="color:var(--over)"><b>Needs your attention:</b><br>'+
      p.warn.map(esc).join("<br>")+'</p>';
    html+='<div class="histlist" id="pSteps"></div>'+
      '<div class="setrow" style="margin-top:14px">'+
      '<span id="pTermWrap"></span>'+
      '<input type="text" id="pDetail" placeholder="detail \u2014 optional">'+
      '<button id="pApply" class="primary">Apply and save as a version</button></div>';
    out.innerHTML=html;
    const sets2=S.changeSets||[];
    const pTerm=termPicker(sets2.length?sets2[sets2.length-1].term:"");
    document.getElementById("pTermWrap").appendChild(pTerm);
    const L=document.getElementById("pSteps");
    p.steps.forEach(s=>{
      const d=document.createElement("div");d.className="histrow";d.style.cursor="default";
      d.innerHTML='<span>'+esc(s.t)+'<div class="hint" style="display:none">'+esc(s.why)+'</div></span>';
      const b=ctl("Why?",()=>{const x=d.querySelector(".hint");
        x.style.display=x.style.display==="none"?"block":"none";});
      b.style.cssText="margin-left:auto;padding:1px 8px;font-size:11px";
      d.appendChild(b);L.appendChild(d);
    });
    if(!p.steps.length)L.innerHTML='<p class="sethint" style="padding:10px">Nothing needed moving.</p>';
    document.getElementById("pApply").onclick=()=>{
      const term=pTerm.value();
      p.renames.forEach(r=>{const a=advById(r.id);if(a)a.display=r.to;});
      S.assignments=p.assignments;sortAdv();
      addChangeSet(term,document.getElementById("pDetail").value.trim(),
        reqs.map(reqText),p.steps.map(s=>s.t));
      reqs=[];pendingPlan=null;closeHelp();
      commit("Applied changes \u2014 "+term);
      status(plural(p.steps.length,"move")+" applied and saved as the version \u201c"+esc(term)+"\u201d.");
    };
  },30);
}

/* ============================ advisory editor ============================ */
function field(label,el){
  const row=document.createElement("div");row.className="setrow";
  const l=document.createElement("span");l.className="fieldlab";l.textContent=label;
  row.appendChild(l);row.appendChild(el);return row;
}
function input(type,value){
  const i=document.createElement("input");i.type=type;i.value=(value==null?"":value);return i;
}
function seatCountOf(id){return seatsInPlan(id);}
const GRADE_BOXES=["9th","10th","11th","12th","PG"];
function gradePicker(existing){
  const wrap=document.createElement("span");
  wrap.style.cssText="display:flex;gap:12px;flex-wrap:wrap;align-items:center";
  const have=gradesOf({grade:existing});
  const known=new Set();
  have.forEach(g=>{
    if(/^12th\s*\/\s*PG$/i.test(g)){known.add("12th");known.add("PG");return;}
    const hit=GRADE_BOXES.find(b=>b.toLowerCase()===g.toLowerCase());
    if(hit)known.add(hit);
  });
  const leftovers=have.filter(g=>!/^12th\s*\/\s*PG$/i.test(g)&&
    !GRADE_BOXES.some(b=>b.toLowerCase()===g.toLowerCase()));
  const boxes={};
  GRADE_BOXES.forEach(b=>{
    const l=document.createElement("label");
    l.style.cssText="display:inline-flex;gap:5px;align-items:center;font-size:13px;cursor:pointer";
    const c=document.createElement("input");c.type="checkbox";c.checked=known.has(b);
    boxes[b]=c;l.appendChild(c);l.appendChild(document.createTextNode(b));
    wrap.appendChild(l);
  });
  const other=input("text",leftovers.join("; "));
  other.placeholder="other";other.style.minWidth="90px";
  wrap.appendChild(other);
  wrap.value=()=>{
    const picked=GRADE_BOXES.filter(b=>boxes[b].checked);
    const extra=other.value.split(";").map(s=>s.trim()).filter(Boolean);
    // 12th and PG together stay one label, so seniors keep a single column
    if(picked.length===2&&picked[0]==="12th"&&picked[1]==="PG")
      return ["12th/PG"].concat(extra).join("; ");
    return picked.concat(extra).join("; ");
  };
  return wrap;
}
function showEditAdvisory(){
  const a=advById(sel);
  if(!a){alert("Select an advisory in the left panel first.");return;}
  const placed=seatCountOf(a.id);
  const box=document.getElementById("modalBox");
  box.innerHTML='<div class="closeRow"><h2 style="margin:0">Edit advisory</h2>'+
    '<button id="mClose">Cancel</button></div><div id="eFields"></div>'+
    '<h3>Move seats to another advisory</h3><div class="setrow" id="eMove"></div>'+
    '<p class="sethint" id="eMoveHint"></p>'+
    '<div class="setrow" style="margin-top:18px"><button id="eSave" class="primary">Save changes</button>'+
    '<span class="sethint" id="eNote"></span></div>';
  document.getElementById("mClose").onclick=closeHelp;

  const f=document.getElementById("eFields");
  const nm=input("text",a.display), ini=input("text",a.initial||""), gr=gradePicker(a.grade||"");
  const cnt=input("number",a.count||0);cnt.min=0;
  f.appendChild(field("Advisor",nm));
  f.appendChild(field("Initial",ini));
  f.appendChild(field("Grade",gr));
  const cw=document.createElement("span");cw.style.cssText="display:flex;gap:6px;align-items:center";
  cw.appendChild(ctl("\u2212",()=>{cnt.value=Math.max(0,(+cnt.value||0)-1);}));
  cw.appendChild(cnt);
  cw.appendChild(ctl("+",()=>{cnt.value=(+cnt.value||0)+1;}));
  f.appendChild(field("Seats needed",cw));
  f.appendChild(Object.assign(document.createElement("p"),{className:"sethint",
    innerHTML:"Renaming keeps every seat exactly where it is \u2014 useful when an advisory carries over but the "+
      "advisor changes. Seats needed is the target count, including the advisor; it does not move anyone. "+
      "Tick every grade the advisory holds \u2014 it will appear in each of those columns on the alpha list. "+
      "Ticking 12th and PG together keeps them as one \u201c12th/PG\u201d column, which is how senior "+
      "advisories are labelled now."}));

  const mv=document.getElementById("eMove");
  const selEl=document.createElement("select");
  selEl.innerHTML='<option value="">Choose an advisory\u2026</option>'+
    S.advisories.filter(x=>x.id!==a.id)
      .map(x=>`<option value="${esc(x.id)}">${esc(x.display)}${x.grade?" ("+esc(x.grade)+")":""}</option>`).join("");
  mv.appendChild(selEl);
  mv.appendChild(ctl("Move all "+placed+" seat"+(placed===1?"":"s"),()=>{
    const to=selEl.value;
    if(!to){alert("Pick the advisory to move the seats to.");return;}
    if(!placed){alert(a.display+" has no seats to move.");return;}
    const target=advById(to);
    if(!confirm("Move all "+placed+" of "+a.display+"\u2019s seats to "+target.display+"?\n\n"+
      a.display+" will be left with none."))return;
    let moved=0;
    for(const k in S.assignments)if(S.assignments[k]===a.id){S.assignments[k]=to;moved++;}
    closeHelp();sel=to;commit("Moved "+plural(moved,"seat")+" from "+a.display+" to "+target.display);
    status(moved+" seat"+(moved===1?"":"s")+" moved from "+a.display+" to "+target.display+".");
  }));
  document.getElementById("eMoveHint").textContent=
    placed? "This hands over every seat "+a.display+" currently holds. To move only some of them, select the other "+
            "advisory in the left panel and drag over the seats you want."
          : a.display+" has no seats assigned yet.";

  document.getElementById("eNote").textContent=placed?(placed+" seat"+(placed===1?"":"s")+" currently assigned."):"";
  document.getElementById("eSave").onclick=()=>{
    const newName=nm.value.trim();
    if(!newName){alert("An advisory needs a name.");return;}
    const was=a.display;
    a.display=newName;a.initial=ini.value.trim();a.grade=gr.value();
    a.count=Math.max(0,parseInt(cnt.value,10)||0);
    sortAdv();closeHelp();
    commit(was===newName? ("Edited "+newName) : ("Renamed "+was+" to "+newName));
    status("Updated "+a.display+".");
  };
  document.getElementById("modal").classList.add("open");
}

/* ============================ settings ============================ */
function ctl(label,fn,cls){const b=document.createElement("button");b.textContent=label;
  if(cls)b.className=cls;b.onclick=fn;return b;}
function helpBtn(which){const b=document.createElement("button");b.className="q";b.textContent="?";
  b.onclick=()=>showHelp(which);return b;}
function segmented(options,current,fn){
  const w=document.createElement("div");w.className="segmented";
  options.forEach(([val,label])=>{
    const b=document.createElement("button");b.textContent=label;
    if(val===current)b.className="on";
    b.onclick=()=>{fn(val);showSettings();renderMap();};
    w.appendChild(b);
  });
  return w;
}
function showSettings(){
  const box=document.getElementById("modalBox");
  box.innerHTML='<div class="closeRow"><h2 style="margin:0">Settings</h2><button id="mClose">Close</button></div>'+
    '<h3>Advisory roster</h3><div class="setrow" id="sRoster"></div>'+
    '<p class="sethint">The roster is the list of advisories and how many seats each needs. '+
    'Loading one never clears seats you have already assigned.</p>'+
    '<h3>Display</h3><div class="setrow" id="sDisplay"></div>'+
    '<p class="sethint">These change only what you see on screen, never the printed cards.</p>'+
    '<h3>Room setup</h3><div class="setrow" id="sMode"></div>'+
    '<p class="sethint">Assign seats is the normal working mode. The other two change the room itself \u2014 '+
    'how many seats a row has, which of them are chairs, and whether a row\u2019s card hangs on its pew end '+
    'or on a seat.</p><div class="setrow" id="sVenue"></div>'+
    '<h3>Reserved blocks</h3><div class="setrow" id="sRes"></div>'+
    '<p class="sethint">A reserved block holds seats for someone who isn\u2019t an advisory \u2014 visiting '+
    'guests, staff, a section kept clear. It has no target count.</p>'+
    '<h3>Start over</h3><div class="setrow" id="sReset"></div>';
  document.getElementById("mClose").onclick=closeHelp;

  const r=document.getElementById("sRoster");
  r.appendChild(ctl("Load roster (CSV)\u2026",()=>document.getElementById("fRoster").click()));
  r.appendChild(ctl("Download blank template",csvTemplate));
  r.appendChild(ctl("Export current roster (CSV)",exportRosterCsv));
  r.appendChild(helpBtn("roster"));

  const d=document.getElementById("sDisplay");
  d.appendChild(Object.assign(document.createElement("span"),
    {className:"sethint",textContent:"Appearance"}));
  d.appendChild(segmented([["light","Light"],["dark","Dark"],["system","System"]],
    currentTheme(),v=>applyTheme(v)));
  d.appendChild(Object.assign(document.createElement("span"),
    {className:"sethint",textContent:"Seat size"}));
  d.appendChild(segmented([[24,"Normal"],[18,"Compact"]],SZ,v=>{SZ=v;}));
  d.appendChild(ctl((jumpEnabled()?"\u2713 ":"")+"Jump to the advisory\u2019s room when selected",
    ()=>{setJump(!jumpEnabled());showSettings();},"toggle"+(jumpEnabled()?" on":"")));
  d.appendChild(ctl((showLabels?"\u2713 ":"")+"Show names on seats",
    ()=>{showLabels=!showLabels;showSettings();renderMap();},"toggle"+(showLabels?" on":"")));

  const ms=segmented([["assign","Assign seats"],["seats","Edit seats"]],mode,v=>{mode=v;armed=null;});
  [...ms.children].forEach(b=>{const prev=b.onclick;b.onclick=()=>{prev();closeHelp();};});
  document.getElementById("sMode").appendChild(ms);

  const v=document.getElementById("sVenue");
  v.appendChild(ctl(dirName?("Working folder: "+dirName):"Choose a working folder\u2026",chooseFolder));
  if(dirName)v.appendChild(ctl("Forget folder",()=>{dirHandle=null;dirName="";paintChrome();showSettings();}));
  v.appendChild(ctl("Save seat layout",saveVenue));
  v.appendChild(helpBtn("files"));

  const res=document.getElementById("sRes");
  const inp=document.createElement("input");inp.type="text";inp.placeholder="Name of the reserved block\u2026";
  const add=ctl("Add",()=>{
    const val=inp.value.trim();if(!val)return;
    const id=slug("reserved-"+val);
    if(!advById(id))S.advisories.push({id,display:val,type:"reserved",count:0,grade:""});
    sortAdv();sel=id;inp.value="";commit("Added reserved block "+val);showSettings();
  });
  res.appendChild(inp);res.appendChild(add);
  inp.onkeydown=e=>{if(e.key==="Enter")add.click();};

  document.getElementById("sReset").appendChild(
    ctl("Reset to blank\u2026",()=>{closeHelp();resetBlank();}));

  document.getElementById("modal").classList.add("open");
}

/* ============================ help ============================ */
function showHelp(which){
  const frag=document.getElementById("help-text");
  const tmp=document.createElement("div");tmp.innerHTML=frag.textContent;
  const node=tmp.querySelector('[data-help="'+(which||"main")+'"]');
  const box=document.getElementById("modalBox");
  box.innerHTML='<div class="closeRow"><div></div><button id="mClose">Close</button></div>'+
    (node?node.innerHTML:"<p>No help written for this yet.</p>");
  document.getElementById("mClose").onclick=closeHelp;
  document.getElementById("modal").classList.add("open");
}
function closeHelp(){document.getElementById("modal").classList.remove("open");}
document.getElementById("modal").onclick=e=>{if(e.target.id==="modal")closeHelp();};
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeHelp();});
document.querySelectorAll("button.q").forEach(b=>b.onclick=()=>showHelp(b.dataset.help));

/* ============================ wiring ============================ */
document.getElementById("bHelp").onclick=()=>showHelp("main");
document.getElementById("bSettings").onclick=showSettings;
document.getElementById("bOpen").onclick=openDoc;
document.getElementById("bSave").onclick=saveDoc;
document.getElementById("bSaveAs").onclick=saveAsDoc;
document.getElementById("bUndo").onclick=undo;
document.getElementById("bRedo").onclick=redo;
document.getElementById("bHistory").onclick=showHistory;
document.getElementById("bVersions").onclick=showVersions;
document.getElementById("bChanges").onclick=showChanges;
document.getElementById("fBatch").onchange=e=>{
  const f=e.target.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=()=>{
    let o;try{o=JSON.parse(r.result);}catch(err){return alert("That file isn\u2019t readable JSON.");}
    const list=Array.isArray(o)?o:(o.requests||o.batch);
    if(!Array.isArray(list))return alert("That file doesn\u2019t hold a list of changes.");
    const bad=[],good=[];
    list.forEach(x=>{
      if(x.kind==="rename"&&advById(x.id)&&x.to)good.push(x);
      else if(x.kind==="move"&&advById(x.from)&&advById(x.to))good.push(x);
      else if(x.kind==="size"&&advById(x.id)&&x.delta)good.push(x);
      else if(x.kind==="rotate"&&x.outIds&&x.inIds)good.push(x);
      else bad.push(JSON.stringify(x));
    });
    reqs=reqs.concat(good);renderReqList();
    const out=document.getElementById("cPlanOut");if(out)out.innerHTML="";
    if(bad.length)alert("Loaded "+plural(good.length,"change")+".\n\n"+
      plural(bad.length,"entry")+" could not be read and "+(bad.length===1?"was":"were")+
      " skipped:\n"+bad.slice(0,6).join("\n"));
    else status("Loaded "+plural(good.length,"change")+" from "+f.name+".");
  };
  r.readAsText(f);e.target.value="";
};
document.getElementById("bCompare").onclick=()=>{
  if(compareDoc){clearCompare();return;}
  showCompare();
};
document.getElementById("fCompare").onchange=e=>{
  const f=e.target.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=()=>{try{setCompare(JSON.parse(r.result),f.name);}catch(err){alert("That file isn\u2019t readable JSON.");}};
  r.readAsText(f);e.target.value="";
};
const dt=document.getElementById("docTitle");
dt.onchange=()=>{
  const v=dt.value.trim()||"Untitled";
  if(v===S.title){paintChrome();return;}
  S.title=v;commit("Renamed chart to \u201c"+v+"\u201d");paintChrome();
};
dt.onkeydown=e=>{if(e.key==="Enter")dt.blur();};
document.addEventListener("keydown",e=>{
  const mod=e.metaKey||e.ctrlKey;
  if(!mod)return;
  const tag=(e.target.tagName||"").toLowerCase();
  if(tag==="input"||tag==="textarea"||tag==="select")return;
  const k=e.key.toLowerCase();
  if(k==="z"){e.preventDefault();e.shiftKey?redo():undo();}
  else if(k==="y"){e.preventDefault();redo();}
  else if(k==="s"){e.preventDefault();e.shiftKey?saveAsDoc():saveDoc();}
});
window.addEventListener("beforeunload",e=>{
  if(dirty){e.preventDefault();e.returnValue="";}
});
document.getElementById("bAlpha").onclick=alphaList;
document.getElementById("bMap").onclick=printMap;
document.getElementById("bCards").onclick=exportCards;
document.getElementById("fJson").onchange=e=>{
  const f=e.target.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=()=>{fileHandle=null;try{openFile(JSON.parse(r.result),f.name);}catch(err){alert("That file isn\u2019t readable JSON.");}};
  r.readAsText(f);e.target.value="";
};
document.getElementById("fRoster").onchange=e=>{
  const f=e.target.files[0];if(!f)return;
  closeHelp();
  const r=new FileReader();r.onload=()=>importRoster(r.result);r.readAsText(f);e.target.value="";
};
document.getElementById("search").oninput=renderSide;
document.getElementById("gradeFilter").onchange=renderSide;
document.getElementById("statusFilter").onchange=renderSide;
document.getElementById("bEditAdv").onclick=showEditAdvisory;
document.getElementById("bClearAdv").onclick=()=>{
  if(!sel)return;
  if(!confirm("Remove every seat assigned to "+advById(sel).display+"?"))return;
  const who=advById(sel).display;let n=0;
  for(const k in S.assignments)if(S.assignments[k]===sel){delete S.assignments[k];n++;}
  commit("Cleared "+plural(n,"seat")+" from "+who);
};
document.getElementById("bDelAdv").onclick=()=>{
  if(!sel)return;
  if(!confirm("Delete "+advById(sel).display+" and all of its seats?"))return;
  for(const k in S.assignments)if(S.assignments[k]===sel)delete S.assignments[k];
  const gone=advById(sel).display;
  S.advisories=S.advisories.filter(a=>a.id!==sel);sel=null;commit("Deleted "+gone);
};
function renderAll(){assignColors();paintChrome();paintCompareChip();renderSide();renderMap();updateStatus();renderSelCard();}
boot();

// Test access only (test.html). Shrinks as code moves into its own modules.
export {
  chooseFolder, venuePlan, planVenues, planHasAlternate, areaInPlan, seatsInPlan, sharedSeats, planLabel,
  applyTheme, currentTheme, gradeRank, gradeCmp, gradeKey, hexToHsl, hslToHex, luminance,
  inkOn, shadesFor, adjacency, assignColors, colorFor, inkFor, key, advById,
  slug, esc, gradesOf, bundled, freshState, boot, autosave, snapshot,
  resetHistory, pushHistory, restoreTo, undo, redo, showHistory, markDirty, markClean,
  paintChrome, rowOf, isChair, rowHasChairs, runsOf, seatNote, pendingFromReqs, renderSide,
  venueAreas, renderMap, blockEl, mk, addRunLabels, shortName, changeSeats, removeSeatAt,
  toggleChair, paint, commit, updateStatus, status, plural, jumpEnabled, setJump,
  venueOfAdvisory, renderSelCard, updateWire, focusSelection, parseCSV, importRoster, sortAdv, csvTemplate,
  initialOf, csvCell, exportRosterCsv, lastName, alphaList, showCompare, printMap, crc32,
  zip, run, para, docColor, cardXml, docx, numish, buildDocs,
  docsForState, cardFingerprint, changedCards, exportCards, dl, docPayload, suggestedName, saveDoc,
  saveAsDoc, openDoc, saveVenue, openFile, reconcile, resetBlank, setCompare, clearCompare,
  paintCompareChip, rowsFor, diffFor, diffSummary, yearOptions, termPicker, newId, docSnap,
  chapelLowerIds, addChangeSet, revertToSet, showVersions, runsIn, eachRow, sizesIn, rowsTouchedKey,
  cardWeight, weighOf, boundaryEdges, rowsOfAdvisory, freeEndSeat, emptyNextTo, gradeOfId, findChain,
  applyChain, applyCycle, findCycle, reqText, planBatch, cardsChangedBy, nextLowerThird, showChanges,
  advSelect, formFor, renderReqList, runPlan, field, input, seatCountOf, gradePicker,
  showEditAdvisory, ctl, helpBtn, segmented, showSettings, showHelp, closeHelp, renderAll,
  LS, S, sel, mode, showLabels, SZ, painting, eraseMode,
  curVenue, armed, history, hIndex, dirty, fileHandle, fileName, compareDoc,
  alphaWin, dirHandle, dirName, canPickFolder, activePlan, HISTORY_CAP, canWriteFiles, LS_THEME,
  GRADE_LABEL, SHADE_L, COLORS, strokeSet, strokeCleared, strokeWho, pendingSelect, LS_JUMP,
  CRCT, BRK, PALETTE, TERMS, reqs, pendingPlan, GRADE_BOXES, dt
};
