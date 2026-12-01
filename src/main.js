// Entry point. Load-time statements from legacy, in their original order, ending with boot().
import {alphaList} from "./alphalist.js";
import {exportCards} from "./cards.js";
import {assignColors, gradeKey} from "./colors.js";
import {seatsInPlan} from "./layout.js";
import {cardsChangedBy, nextLowerThird, planBatch, reqText} from "./planner.js";
import {printMap} from "./printmap.js";
import {initPainting, renderMap, updateStatus} from "./seatmap.js";
import {csvTemplate, exportRosterCsv, importRoster, initWire, jumpEnabled, renderSelCard, renderSide, setJump, sortAdv} from "./sidebar.js";
import {boot, chooseFolder, commit, dirName, dirty, mode, openDoc, openFile, paintChrome, redo, reqs, resetBlank, S, saveAsDoc, saveDoc, saveVenue, sel, setArmed, setDirHandle, setDirName, setFileHandle, setMode, setReqs, setSel, setShowLabels, setSZ, showHistory, showLabels, SZ, undo} from "./state.js";
import {advById, esc, gradesOf, plural, slug} from "./util.js";
import {addChangeSet, clearCompare, compareDoc, paintCompareChip, setCompare, showCompare, showVersions, termPicker} from "./versions.js";

"use strict";
const LS_THEME="asm-theme";
function applyTheme(t){
  if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t);
  else document.documentElement.removeAttribute("data-theme");
  try{localStorage.setItem(LS_THEME,t);}catch(e){}
}
function currentTheme(){try{return localStorage.getItem(LS_THEME)||"system";}catch(e){return "system";}}
applyTheme(currentTheme());
initPainting();
function status(h){document.getElementById("statusText").innerHTML=h;}
initWire();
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
    setReqs([]);renderReqList();document.getElementById("cPlanOut").innerHTML="";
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
      setReqs([]);pendingPlan=null;closeHelp();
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
    closeHelp();setSel(to);commit("Moved "+plural(moved,"seat")+" from "+a.display+" to "+target.display);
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
  d.appendChild(segmented([[24,"Normal"],[18,"Compact"]],SZ,v=>{setSZ(v);}));
  d.appendChild(ctl((jumpEnabled()?"\u2713 ":"")+"Jump to the advisory\u2019s room when selected",
    ()=>{setJump(!jumpEnabled());showSettings();},"toggle"+(jumpEnabled()?" on":"")));
  d.appendChild(ctl((showLabels?"\u2713 ":"")+"Show names on seats",
    ()=>{setShowLabels(!showLabels);showSettings();renderMap();},"toggle"+(showLabels?" on":"")));

  const ms=segmented([["assign","Assign seats"],["seats","Edit seats"]],mode,v=>{setMode(v);setArmed(null);});
  [...ms.children].forEach(b=>{const prev=b.onclick;b.onclick=()=>{prev();closeHelp();};});
  document.getElementById("sMode").appendChild(ms);

  const v=document.getElementById("sVenue");
  v.appendChild(ctl(dirName?("Working folder: "+dirName):"Choose a working folder\u2026",chooseFolder));
  if(dirName)v.appendChild(ctl("Forget folder",()=>{setDirHandle(null);setDirName("");paintChrome();showSettings();}));
  v.appendChild(ctl("Save seat layout",saveVenue));
  v.appendChild(helpBtn("files"));

  const res=document.getElementById("sRes");
  const inp=document.createElement("input");inp.type="text";inp.placeholder="Name of the reserved block\u2026";
  const add=ctl("Add",()=>{
    const val=inp.value.trim();if(!val)return;
    const id=slug("reserved-"+val);
    if(!advById(id))S.advisories.push({id,display:val,type:"reserved",count:0,grade:""});
    sortAdv();setSel(id);inp.value="";commit("Added reserved block "+val);showSettings();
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
function renderAll(){assignColors();paintChrome();paintCompareChip();renderSide();renderMap();updateStatus();renderSelCard();}
boot();

// Test access only (test.html). Shrinks as code moves into its own modules.
export {
  LS_THEME, applyTheme, currentTheme, status, showChanges, advSelect, formFor, renderReqList,
  pendingPlan, runPlan, field, input, seatCountOf, GRADE_BOXES, gradePicker, showEditAdvisory,
  ctl, helpBtn, segmented, showSettings, showHelp, closeHelp, dt, renderAll
};
