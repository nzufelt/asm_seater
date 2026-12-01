// Entry point. Load-time statements from legacy, in their original order, ending with boot().
import {alphaList} from "./alphalist.js";
import {exportCards} from "./cards.js";
import {printMap} from "./printmap.js";
import {initPainting} from "./seatmap.js";
import {importRoster, initWire, renderSide} from "./sidebar.js";
import {boot, commit, dirty, openDoc, openFile, paintChrome, redo, reqs, S, saveAsDoc, saveDoc, sel, setFileHandle, setReqs, setSel, showHistory, undo} from "./state.js";
import {applyTheme, closeHelp, currentTheme, initModal, renderReqList, showChanges, showEditAdvisory, showHelp, showSettings, status} from "./ui.js";
import {advById, plural} from "./util.js";
import {clearCompare, compareDoc, setCompare, showCompare, showVersions} from "./versions.js";

"use strict";
applyTheme(currentTheme());
initPainting();
initWire();
initModal();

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
    setReqs(reqs.concat(good));renderReqList();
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
  r.onload=()=>{setFileHandle(null);try{openFile(JSON.parse(r.result),f.name);}catch(err){alert("That file isn\u2019t readable JSON.");}};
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
  S.advisories=S.advisories.filter(a=>a.id!==sel);setSel(null);commit("Deleted "+gone);
};
boot();
