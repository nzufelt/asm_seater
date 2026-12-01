// Advisory list, filters, selection card and connector, roster CSV.
import {lastName} from "./alphalist.js";
import {colorFor, COLORS} from "./colors.js";
import {areaInPlan, planVenues, seatsInPlan} from "./layout.js";
import {status} from "./main.js";
import {renderMap} from "./seatmap.js";
import {commit, curVenue, reqs, S, sel, setCurVenue, setSel} from "./state.js";
import {advById, dl, esc, gradeCmp, gradesOf, plural, slug} from "./util.js";


/* ============================ sidebar ============================ */
export function pendingFromReqs(){
  const ren={},delta={};
  (typeof reqs!=="undefined"?reqs:[]).forEach(r=>{
    if(r.kind==="rename")ren[r.id]=r.to;
    if(r.kind==="move"){delta[r.from]=(delta[r.from]||0)-r.n;delta[r.to]=(delta[r.to]||0)+r.n;}
    if(r.kind==="size")delta[r.id]=(delta[r.id]||0)+r.delta;
  });
  return {ren,delta,any:Object.keys(ren).length||Object.keys(delta).length};
}
export function renderSide(){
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
      d.onclick=()=>{setSel(sel===a.id?null:a.id);renderSide();renderMap();focusSelection();};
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

/* ---------- selection card, connector, and jump-to-room ---------- */
export const LS_JUMP="asm-jump-to-room";
export function jumpEnabled(){try{return localStorage.getItem(LS_JUMP)!=="0";}catch(e){return true;}}
export function setJump(v){try{localStorage.setItem(LS_JUMP,v?"1":"0");}catch(e){}}
export function venueOfAdvisory(id){
  for(const k in S.assignments){
    if(S.assignments[k]!==id)continue;
    const a=S.areas[k.split("|")[0]];
    if(a&&areaInPlan(k.split("|")[0]))return a.group;
  }
  return null;
}
export function renderSelCard(){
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
export function updateWire(){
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
export function focusSelection(){
  if(!sel)return renderSelCard();
  if(jumpEnabled()){
    const g=venueOfAdvisory(sel);
    if(g&&g!==curVenue&&planVenues().some(v=>v.id===g)){setCurVenue(g);renderMap();}
  }
  renderSelCard();
  const seat=document.querySelector('#main .seat[data-own="'+(window.CSS&&CSS.escape?CSS.escape(sel):sel)+'"]');
  if(seat&&jumpEnabled())seat.scrollIntoView({block:"center",inline:"center",behavior:"smooth"});
  setTimeout(updateWire,420);
}
// Load-time listeners from legacy, wrapped so main.js runs them in the original order.
export function initWire(){
window.addEventListener("resize",updateWire);
document.addEventListener("scroll",updateWire,true);
}

/* ============================ roster CSV ============================ */
export function parseCSV(t){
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
export function importRoster(text){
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
export function sortAdv(){S.advisories.sort((a,b)=>a.display.toLowerCase().localeCompare(b.display.toLowerCase()));}
export function csvTemplate(){
  const t=["Advisor,Initial,Grade,Count",
    "Alvarez,R,9th,8",
    "Okonkwo Baptiste,M,11th,9",
    "Chen-Whitfield,T,11th; 12th,7",
    "Delacroix,S,12th,7"].join("\r\n")+"\r\n";
  dl(new Blob(["\uFEFF"+t],{type:"text/csv;charset=utf-8"}),"advisory_roster_template.csv");
  status("Template downloaded. The Count column includes the advisor.");
}

export function initialOf(a){
  if(a.initial)return a.initial;
  const m=String(a.display||"").match(/^([A-Za-z][a-z]?)\.\s/);
  return m?m[1]:"";
}
export function csvCell(v){v=String(v==null?"":v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;}
export function exportRosterCsv(){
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
