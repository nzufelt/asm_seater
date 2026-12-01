// The document (S), shared UI state with setters, undo/redo, autosave, opening and saving files.
// The default rooms for a new document. The single source of truth; see
// docs/for-nick/changing-default-seats.md.
import DEFAULT_LAYOUT from "../data/ASM_seat_layout.json" with { type: "json" };
import {assignColors} from "./colors.js";
import {renderMap, updateStatus} from "./seatmap.js";
import {renderSelCard, renderSide, sortAdv} from "./sidebar.js";
import {closeHelp, renderAll, status} from "./ui.js";
import {advById, dl, esc, plural} from "./util.js";

/* ============================ state ============================ */
export const LS="asm-seating-autosave-v3";   // sessionStorage: one draft per browser tab
export let S=null;
export let sel=null;
export let mode="assign";
export let showLabels=true;
export let SZ=24;
export let curVenue=null;
export let armed=null;
SZ=24;
export let history=[];
export let hIndex=-1;
export let dirty=false;
export let fileHandle=null;
export let fileName="";
export let dirHandle=null;
export let dirName="";
export const canPickFolder=(()=>{try{return typeof window.showDirectoryPicker==="function";}catch(e){return false;}})();
export async function chooseFolder(){
  if(!canPickFolder){
    alert("This browser can\u2019t name a working folder. Chrome and Edge can.");return;}
  try{
    const d=await window.showDirectoryPicker({mode:"readwrite"});
    dirHandle=d;dirName=d.name;paintChrome();
    status("Working folder set to \u201c"+esc(dirName)+"\u201d. Save As will put files there.");
  }catch(e){}
}
export let activePlan="A";                      // "A" = Kemper, "B" = John Barry (alternate for Kemper only)
export const HISTORY_CAP=120;
export const canWriteFiles = (()=>{try{return typeof window.showSaveFilePicker==="function";}catch(e){return false;}})();
export function bundled(id){try{return JSON.parse(document.getElementById(id).textContent);}catch(e){return null;}}

export function freshState(){
  // A copy, as the old bundled() parse gave: editing a new document must not edit the default.
  const v=JSON.parse(JSON.stringify(DEFAULT_LAYOUT));
  const r=bundled("roster-default")||{advisories:[],assignments:{}};
  return {version:2,title:v.title||"ASM Seating",
    venues:v.venues||[],areas:v.areas||{},docColors:v.docColors||{},docColorNames:v.docColorNames||{},
    advisories:r.advisories||[],assignments:r.assignments||{},
    changeSets:[],currentSet:null};
}
export function boot(){
  const cached=sessionStorage.getItem(LS);
  if(cached){try{const c=JSON.parse(cached);S=c.doc;fileName=c.fileName||"";dirty=!!c.dirty;}catch(e){S=null;}}
  if(!S||!S.areas)S=freshState();
  resetHistory("Opened");
  renderAll();
  status(canWriteFiles
    ? "Ready. Save As\u2026 names a file; Save writes straight back to it."
    : "Ready. This browser can\u2019t write back to a file, so every save downloads a fresh copy.");
}
export function autosave(){
  try{sessionStorage.setItem(LS,JSON.stringify({doc:S,fileName,dirty}));}catch(e){}
}

/* ---------- undo / redo ---------- */
export const DOC_KEYS=["version","title","venues","areas","docColors","docColorNames",
  "advisories","assignments","changeSets","currentSet"];
export function snapshot(){const o={};DOC_KEYS.forEach(k=>o[k]=S[k]);return JSON.stringify(o);}
export function resetHistory(label){
  history=[{label,snap:snapshot(),at:Date.now()}];hIndex=0;
}
export function pushHistory(label){
  if(hIndex<history.length-1)history=history.slice(0,hIndex+1);
  history.push({label:label||"Edit",snap:snapshot(),at:Date.now()});
  if(history.length>HISTORY_CAP)history.shift();
  hIndex=history.length-1;
}
export function restoreTo(i){
  if(i<0||i>=history.length)return;
  const o=JSON.parse(history[i].snap);
  DOC_KEYS.forEach(k=>{if(k in o)S[k]=o[k];});
  hIndex=i;
  if(sel&&!advById(sel))sel=null;
  if(curVenue&&!S.venues.some(v=>v.id===curVenue))curVenue=null;
  markDirty();renderAll();autosave();
}
export function undo(){
  if(hIndex<=0){status("Nothing left to undo.");return;}
  const undone=history[hIndex].label;
  restoreTo(hIndex-1);
  status("Undid: "+undone+'  <span class="pill">Shift+\u2318Z to redo</span>');
}
export function redo(){
  if(hIndex>=history.length-1){status("Nothing to redo.");return;}
  restoreTo(hIndex+1);
  status("Redid: "+history[hIndex].label);
}
export function showHistory(){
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
export function markDirty(){dirty=true;paintChrome();}
export function markClean(){dirty=false;paintChrome();}
export function paintChrome(){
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

export function commit(label){
  if(label!==false)pushHistory(label);
  markDirty();autosave();assignColors();renderSide();renderMap();updateStatus();renderSelCard();
}

/* ============================ files ============================ */
export function docPayload(){
  return {version:4,kind:"seating",title:S.title,venues:S.venues,areas:S.areas,
    docColors:S.docColors,docColorNames:S.docColorNames,
    advisories:S.advisories,assignments:S.assignments,
    changeSets:S.changeSets||[],currentSet:S.currentSet||null,
    savedAt:new Date().toISOString()};
}
export function suggestedName(){
  return (S.title||"seating").replace(/[\\/:*?"<>|]/g,"").replace(/\s+/g,"_")+".json";
}
export async function saveDoc(){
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
export async function saveAsDoc(){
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
export async function openDoc(){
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
export function saveVenue(){
  dl(new Blob([JSON.stringify({version:3,kind:"venue",title:S.title,venues:S.venues,
    areas:S.areas,docColors:S.docColors,docColorNames:S.docColorNames},null,1)],{type:"application/json"}),
    (S.title||"seating").replace(/\s+/g,"_")+"_seat_layout.json");
  status("Seat layout downloaded. It holds the rooms only \u2014 no names.");
}
export function openFile(obj,fname,asFileName){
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
export function reconcile(){
  let count=0;const where={};
  for(const k in S.assignments){
    const p=k.split("|"), a=S.areas[p[0]], r=a&&a.rows.find(x=>String(x.label)===p[1]);
    if(!r||+p[2]>=r.seats){count++;where[p[0]+" row "+p[1]]=1;delete S.assignments[k];}
  }
  const list=Object.keys(where);
  return {count,where:list.slice(0,8).join(", ")+(list.length>8?", \u2026":"")};
}
export function resetBlank(){
  if(!confirm("Clear every advisory and every seat assignment?\n\nThe room layout stays as it is. "+
    "You can undo this with "+(navigator.platform.indexOf("Mac")>=0?"\u2318Z":"Ctrl+Z")+"."))return;
  S.advisories=[];S.assignments={};sel=null;commit("Reset to blank");
  status("Cleared. Load a roster to begin again.");
}

/* ============================ make changes: batch + builder ============================ */
export let reqs=[];

// Setters: other modules cannot assign an imported binding, so they call these.
export function setSel(v){sel=v;}
export function setMode(v){mode=v;}
export function setShowLabels(v){showLabels=v;}
export function setSZ(v){SZ=v;}
export function setCurVenue(v){curVenue=v;}
export function setArmed(v){armed=v;}
export function setFileHandle(v){fileHandle=v;}
export function setDirHandle(v){dirHandle=v;}
export function setDirName(v){dirName=v;}
export function setActivePlan(v){activePlan=v;}
export function setReqs(v){reqs=v;}
