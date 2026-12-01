// The batch planner: requests, boundary graph, chains, cycles, rotation.
import {buildDocs, cardFingerprint, run} from "./cards.js";
import {gradeKey} from "./colors.js";
import {dirty, S} from "./state.js";
import {advById, key, plural} from "./util.js";
import {chapelLowerIds} from "./versions.js";


/* ============================ planner ============================ */
export function runsIn(asg,areaId,row){
  const out=[];let cur=null;
  for(let i=0;i<row.seats;i++){
    const o=asg[areaId+"|"+row.label+"|"+i]||null;
    if(cur&&cur.id===o){cur.n++;cur.end=i;}
    else{cur={id:o,n:1,start:i,end:i};out.push(cur);}
  }
  return out.filter(r=>r.id);
}
export function eachRow(fn){
  Object.entries(S.areas).forEach(([id,a])=>a.rows.forEach(r=>fn(id,a,r)));
}
export function sizesIn(asg){
  const n={};for(const k in asg)n[asg[k]]=(n[asg[k]]||0)+1;return n;
}
export function rowsTouchedKey(areaId,row){return areaId+"|"+row.label;}
export function cardWeight(areaId,row){
  const a=S.areas[areaId];if(!a)return 1;
  if(row&&row.seatCard)return 1;
  return Math.max(1,(a.ends||[]).length);
}
export function weighOf(rk){
  const p=rk.split("|"), a=S.areas[p[0]];
  const r=a&&a.rows.find(x=>String(x.label)===p[1]);
  return cardWeight(p[0],r);
}
// edges: moving one seat from `from` to `to` across a shared boundary in one row
export function boundaryEdges(asg){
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
export function rowsOfAdvisory(asg,id){
  const s=new Set();
  for(const k in asg)if(asg[k]===id)s.add(k.split("|").slice(0,2).join("|"));
  return s;
}
export function freeEndSeat(asg,id){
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
export function emptyNextTo(asg,id){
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
export function gradeOfId(id){const a=S.advisories.find(x=>x.id===id);return gradeKey(a);}
// cheapest chain that takes one seat from `fromId` and gives it to `toId`
export function findChain(asg,fromId,toId,dirtyRows){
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
export function applyChain(asg,path,dirtyRows){
  path.forEach(e=>{
    asg[e.area+"|"+e.row.label+"|"+e.seat]=e.to;
    dirtyRows.add(rowsTouchedKey(e.area,e.row));
  });
}
// swap the locations of a cycle of advisories whose sizes line up
export function applyCycle(asg,cycle,dirtyRows){
  const seatsOf={};
  cycle.forEach(id=>{seatsOf[id]=[];});
  for(const k in asg)if(seatsOf[asg[k]])seatsOf[asg[k]].push(k);
  cycle.forEach((id,i)=>{
    const taker=cycle[(i+1)%cycle.length];
    seatsOf[id].forEach(k=>{asg[k]=taker;dirtyRows.add(k.split("|").slice(0,2).join("|"));});
  });
}
export function findCycle(sizes,targets,ids,maxLen){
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
export function reqText(r){
  const nm=id=>(advById(id)||{display:"?"}).display;
  if(r.kind==="rename")return "Advisor change: "+nm(r.id)+" \u2192 "+r.to;
  if(r.kind==="move")return "Move "+plural(r.n,"student")+" from "+nm(r.from)+" to "+nm(r.to);
  if(r.kind==="size")return "Adjust "+nm(r.id)+": "+(r.delta>0?"+":"\u2212")+
    plural(Math.abs(r.delta),"student")+(r.reason?" \u2014 "+r.reason:"");
  if(r.kind==="rotate")return "Rotate the lowers: bring "+plural(r.inIds.length,"advisory")+" into the chapel";
  return "?";
}
export function planBatch(list){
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
export function cardsChangedBy(asg){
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
export function nextLowerThird(){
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
