// Saved versions (change sets), comparing against an earlier file, term pickers.
import {gradeKey} from "./colors.js";
import {areaInPlan} from "./layout.js";
import {commit, S, setSel} from "./state.js";
import {closeHelp, ctl, input, status} from "./ui.js";
import {esc} from "./util.js";

export let compareDoc=null;

export function showCompare(){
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

/* ---------- comparing against an earlier saved file ---------- */
export function setCompare(obj,fname){
  if(!obj.assignments||!obj.advisories){
    alert("That file doesn\u2019t hold advisories and seat assignments, so there is nothing to compare.");return;}
  compareDoc={name:fname,title:obj.title||fname,advisories:obj.advisories,assignments:obj.assignments};
  paintCompareChip();
  const d=diffSummary();
  status("Comparing with "+esc(fname)+" \u2014 "+d.changed+" advisor row"+(d.changed===1?"":"s")+
    " changed, "+d.added+" added, "+d.removed+" removed.");
}
export function clearCompare(){compareDoc=null;paintCompareChip();status("Comparison turned off.");}
export function paintCompareChip(){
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
// An advisory's rows, short (Nick, 2026-12-01): one room prefix, rows in numeric order, commas
// between blocks: "Kmp 24, 25", "211, 216-217", "31, B4". Ranges stay within a block, so rows in
// different blocks are never joined into one range.
export function rowsFor(id,assignments){
  const byArea={};
  for(const k in assignments){
    if(assignments[k]!==id||!areaInPlan(k.split("|")[0]))continue;
    const p=k.split("|");(byArea[p[0]]=byArea[p[0]]||new Set()).add(p[1]);
  }
  const rooms={};                          // room prefix -> [{key, text}] in sort order
  Object.keys(byArea).forEach(a=>{
    const g=(S.areas[a]||{}).group;
    const pre=g==="kemper"?"Kmp ":(g==="jbh"?"Barry ":"");
    const labs=[...byArea[a]];
    const nums=labs.filter(x=>/^\d+$/.test(x)).map(Number).sort((x,y)=>x-y);
    const other=labs.filter(x=>!/^\d+$/.test(x)).sort();
    let i=0;
    while(i<nums.length){let j=i;while(j+1<nums.length&&nums[j+1]===nums[j]+1)j++;
      (rooms[pre]=rooms[pre]||[]).push({key:[0,nums[i],""],text:i===j?String(nums[i]):nums[i]+"-"+nums[j]});i=j+1;}
    other.forEach(x=>(rooms[pre]=rooms[pre]||[]).push({key:[1,0,x],text:x}));
  });
  const cmp=(p,q)=>p.key[0]-q.key[0]||p.key[1]-q.key[1]||p.key[2].localeCompare(q.key[2]);
  return ["","Kmp ","Barry "].filter(pre=>rooms[pre])
    .map(pre=>pre+rooms[pre].sort(cmp).map(x=>x.text).join(", ")).join(", ");
}
export function diffFor(a){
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
export function diffSummary(){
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
export const TERMS=["Fall","Winter","Spring"];
export function yearOptions(){
  const now=new Date().getFullYear(), out=[];
  for(let y=now-1;y<=2035;y++)out.push(y);
  return out;
}
export function termPicker(existing){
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
export function newId(){return "cs"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);}
export function docSnap(){
  return JSON.parse(JSON.stringify({advisories:S.advisories,assignments:S.assignments,areas:S.areas}));
}
export function chapelLowerIds(){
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
export function addChangeSet(term,detail,requests,steps){
  S.changeSets=S.changeSets||[];
  S.changeSets.push({id:newId(),term:term||"",detail:detail||"",at:Date.now(),
    requests:requests||[],steps:steps||[],chapelLowers:chapelLowerIds(),snap:docSnap()});
  S.currentSet=S.changeSets[S.changeSets.length-1].id;
}
export function revertToSet(id){
  const cs=(S.changeSets||[]).find(x=>x.id===id);
  if(!cs)return;
  S.advisories=JSON.parse(JSON.stringify(cs.snap.advisories));
  S.assignments=JSON.parse(JSON.stringify(cs.snap.assignments));
  if(cs.snap.areas)S.areas=JSON.parse(JSON.stringify(cs.snap.areas));
  S.currentSet=id;setSel(null);
  commit("Reverted to \u201c"+(cs.term||"snapshot")+(cs.detail?" \u2014 "+cs.detail:"")+"\u201d");
}
export function showVersions(){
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
