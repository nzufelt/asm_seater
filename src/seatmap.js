// The working seat map and painting seats.
import {run} from "./cards.js";
import {colorFor, inkFor} from "./colors.js";
import {areaInPlan, isChair, planHasAlternate, rowAudit, rowOf, runsOf, seatsInPlan, sharedSeats, venuePlan} from "./layout.js";
import {focusSelection, renderSide, updateWire} from "./sidebar.js";
import {activePlan, armed, commit, curVenue, mode, S, sel, setActivePlan, setArmed, setCurVenue, setMode, setSel, showLabels, SZ} from "./state.js";
import {renderAll, status} from "./ui.js";
import {advById, esc, initialOf, key, plural, sharesSurname} from "./util.js";

export let painting=false;
export let eraseMode=false;

/* ============================ seat map ============================ */
export function venueAreas(vid){
  return Object.entries(S.areas).filter(([id,a])=>a.group===vid)
    .sort((a,b)=>(a[1].col||0)-(b[1].col||0));
}
export const MODEHELP={
  assign:"Pick an advisory on the left, then drag across seats. Right-drag clears.",
  seats:"\u2212, +pew and +chair change how many seats a row has. Clicking a seat switches it between "+
        "pew and chair. The last button sets whether that row\u2019s card clips to a pew end or hangs on a seat."
};
export function renderMap(){
  const main=document.getElementById("main");
  if(!curVenue&&S.venues.length)setCurVenue(S.venues[0].id);
  main.innerHTML="";
  const tabs=document.createElement("div");tabs.className="venueTabs";
  const seg=document.createElement("div");seg.className="segmented";
  const shared=S.venues.filter(v=>venuePlan(v)==="shared");
  const vA=S.venues.find(v=>venuePlan(v)==="A"), vB=S.venues.find(v=>venuePlan(v)==="B");
  const slotVenue=(activePlan==="B"&&vB)?vB:vA;
  const inSlot=slotVenue&&curVenue===slotVenue.id;
  if(!curVenue||!(shared.some(v=>v.id===curVenue)||inSlot))
    setCurVenue(shared.length?shared[0].id:(slotVenue?slotVenue.id:null));
  shared.forEach(v=>{
    const b=document.createElement("button");b.textContent=v.name;
    if(v.id===curVenue)b.className="on";
    b.onclick=()=>{setCurVenue(v.id);renderMap();updateWire();};
    seg.appendChild(b);
  });
  if(slotVenue){
    const b=document.createElement("button");b.textContent=slotVenue.name;
    if(curVenue===slotVenue.id)b.className="on";
    b.onclick=()=>{setCurVenue(slotVenue.id);renderMap();updateWire();};
    seg.appendChild(b);
  }
  tabs.appendChild(seg);
  main.appendChild(tabs);

  if(mode!=="assign"){
    const ban=document.createElement("div");ban.className="modebanner";
    const t=document.createElement("span");
    t.innerHTML="<b>Edit seats mode.</b> "+MODEHELP[mode];
    const b=document.createElement("button");b.textContent="Back to assigning seats";
    b.onclick=()=>{setMode("assign");renderMap();};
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
      b.onclick=()=>{setActivePlan(p);setCurVenue(v.id);renderAll();};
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
export function blockEl(id,a,colSeats){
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
    const audit=rowAudit(id,r);
    if(audit){lab.classList.add("audit");lab.title=audit;}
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
          setArmed({a:id,r:String(r.label)});
          status("Click the seat this card hangs on in row "+r.label+".");
        }else{setArmed(null);}
        commit("Row "+r.label+": card "+(r.seatCard?"hangs on a seat":"clips to the pew end"));
      });
      if(r.seatCard)cb.className="on";
      t.appendChild(cb);
      if(r.seatCard){
        const pick=mk("Choose seat",()=>{
          setArmed({a:id,r:String(r.label)});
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
export function mk(label,fn){const b=document.createElement("button");b.textContent=label;b.onclick=fn;return b;}
export function addRunLabels(sc,areaId,row){
  runsOf(areaId,row).forEach(run=>{
    const a=advById(run.id);if(!a)return;
    const el=document.createElement("div");
    el.className="runlabel"+(sel===run.id?" sel":"");
    el.style.color=inkFor(run.id);
    el.style.left=(run.start*(SZ+2))+"px";
    el.style.width=(run.n*(SZ+2)-2)+"px";
    // A shared surname keeps its initial: "B. Veskwick 4" (Nick, 2026-12-01).
    const ini=sharesSurname(a)?initialOf(a):"";
    if(showLabels)el.textContent=(ini?ini+". ":"")+shortName(a.display)+" "+run.n;
    sc.appendChild(el);
  });
}
export function shortName(s){return s.replace(/^[A-Z][a-z]?\.\s*/,"").slice(0,9);}
export function changeSeats(areaId,row,d,asChair){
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
export function removeSeatAt(areaId,row,at){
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
export function toggleChair(areaId,row,i){
  row.chairs=row.chairs||[];
  const at=row.chairs.indexOf(i);
  if(at>=0)row.chairs.splice(at,1); else row.chairs.push(i);
  row.chairs.sort((x,y)=>x-y);
  commit("Row "+row.label+": seat "+(i+1)+" is now a "+(row.chairs.indexOf(i)>=0?"chair":"pew seat"));
}

/* ============================ interaction ============================ */
export let strokeSet=0;
export let strokeCleared=0;
export let strokeWho=null;
export let pendingSelect=null;
export function paint(el){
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
// Load-time listeners from legacy, wrapped so main.js runs them in the original order.
export function initPainting(){
document.addEventListener("contextmenu",e=>{
  if(e.target.classList&&e.target.classList.contains("seat"))e.preventDefault();});
document.addEventListener("mousedown",e=>{
  const t=e.target;
  if(!t.classList||!t.classList.contains("seat"))return;
  e.preventDefault();
  const areaId=t.dataset.a, row=rowOf(areaId,t.dataset.r), i=+t.dataset.i;
  if(mode==="seats"){
    if(armed&&armed.a===areaId&&armed.r===String(row.label)){
      row.anchor=i;setArmed(null);commit("Row "+row.label+": card placed on seat "+(i+1));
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
    setSel(pendingSelect.id);pendingSelect=null;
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
}
export function updateStatus(){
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
  let audits=0;
  Object.entries(S.areas).forEach(([id,a])=>{if(areaInPlan(id))a.rows.forEach(r=>{if(rowAudit(id,r))audits++;});});
  if(audits)alt+=`<span class="pill audit">\u26a0 ${plural(audits,"row")} to check</span>`;
  status(`<span class="pill">${tot} seats assigned</span>
    <span class="pill">${short} not yet full</span>
    <span class="pill">${over} over</span>${alt}
`);
}
