// Venues, plans, areas, rows and runs of seats.
import {run} from "./cards.js";
import {activePlan, S} from "./state.js";
import {key} from "./util.js";

export function venuePlan(v){return v.plan||"shared";}
export function planVenues(p){return S.venues.filter(v=>venuePlan(v)==="shared"||venuePlan(v)===(p||activePlan));}
export function planHasAlternate(){return S.venues.some(v=>venuePlan(v)==="B");}
export function areaInPlan(id,p){
  const a=S.areas[id];if(!a)return false;
  const v=S.venues.find(x=>x.id===a.group);
  const pl=v?venuePlan(v):"shared";
  return pl==="shared"||pl===(p||activePlan);
}
export function seatsInPlan(id,p){
  let n=0;
  for(const k in S.assignments)
    if(S.assignments[k]===id&&areaInPlan(k.split("|")[0],p))n++;
  return n;
}
export function sharedSeats(id){
  let n=0;
  for(const k in S.assignments){
    if(S.assignments[k]!==id)continue;
    const a=S.areas[k.split("|")[0]];if(!a)continue;
    const v=S.venues.find(x=>x.id===a.group);
    if(!v||venuePlan(v)==="shared")n++;
  }
  return n;
}
export function planLabel(p){
  const v=S.venues.find(x=>venuePlan(x)===(p||activePlan));
  return v?v.name:(p||activePlan);
}

/* ============================ rows & runs ============================ */
export function rowOf(areaId,label){const a=S.areas[areaId];return a&&a.rows.find(r=>String(r.label)===String(label));}
export function isChair(row,i){return Array.isArray(row.chairs)&&row.chairs.indexOf(i)>=0;}
export function rowHasChairs(row){return Array.isArray(row.chairs)&&row.chairs.length>0;}
export function runsOf(areaId,row){
  const out=[];let cur=null;
  for(let i=0;i<row.seats;i++){
    const o=S.assignments[key(areaId,row.label,i)]||null;
    if(cur&&cur.id===o){cur.n++;cur.end=i;if(isChair(row,i))cur.chairs++;}
    else{cur={id:o,n:1,start:i,end:i,chairs:isChair(row,i)?1:0};out.push(cur);}
  }
  return out.filter(r=>r.id);
}
// Row audit (Nick, 2026-12-01): rows that need a second look on the working map. Checked rows:
// the chapel main floor, and Kemper's side blocks. A row is flagged when it is full AND it holds
// 3 or more advisories, or an advisory has a single seat in it (at least two per advisory per row,
// at most two advisories per row). Returns a sentence for the tooltip, or "" when the row is fine.
export const AUDIT_GROUPS=["chapel-main"], AUDIT_AREAS=["K-L","K-R"];
export function rowAudit(areaId,row){
  const a=S.areas[areaId];
  if(!a||!(AUDIT_GROUPS.includes(a.group)||AUDIT_AREAS.includes(areaId)))return "";
  const runs=runsOf(areaId,row);
  if(runs.reduce((t,r)=>t+r.n,0)<row.seats)return "";          // only full rows
  const per={};runs.forEach(r=>{per[r.id]=(per[r.id]||0)+r.n;});
  const ids=Object.keys(per), single=ids.filter(id=>per[id]===1), probs=[];
  if(ids.length>=3)probs.push(ids.length+" advisories in this row (at most 2)");
  if(single.length)probs.push(single.length===1?"an advisory with a single seat in this row"
                                                 :single.length+" advisories with a single seat in this row");
  return probs.length?"Full row: "+probs.join("; ")+".":"";
}
export function seatNote(row,run){
  if(!rowHasChairs(row))return "";
  const pew=run.n-run.chairs;
  if(run.chairs===0)return "(pew)";
  if(pew===0)return run.chairs===1?"(chair)":"(chairs)";
  return "("+pew+" pew + "+run.chairs+(run.chairs===1?" chair)":" chairs)");
}
