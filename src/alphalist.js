// The printable alpha list.
import {S} from "./state.js";
import {esc, gradeCmp, gradesOf} from "./util.js";
import {compareDoc, diffFor, diffSummary, rowsFor} from "./versions.js";

export let alphaWin=null;

/* ============================ alpha list ============================ */
export function lastName(d){return d.replace(/^[A-Z][a-z]?\.\s*/,"");}
export function alphaList(){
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
  // One sheet, 24x36 by default (Letter and Tabloid in the menu). Each grade's list may wrap into
  // several columns inside its box; the script in the page picks the split that prints largest.
  let html=`<!doctype html><html><head><meta charset="utf-8"><title>ASM Seating by Grade and Advisor Last Name</title>
  <style id="acss">@page{size:36in 24in;margin:.35in}
  body{font:11px/1.35 Arial,Helvetica,sans-serif;color:#111;margin:0;padding:14px 16px}
  *{box-sizing:border-box}
  .page{width:max-content}
  h1{font-size:19px;margin:0 0 12px}
  .cols{display:flex;gap:16px;align-items:flex-start}
  .col{flex:0 0 auto;border:2px solid #1f3864;border-radius:6px;padding:8px 10px}
  .col h3{margin:0 0 6px;font-size:13px;color:#1f3864}
  .list{column-count:var(--k,1);column-gap:18px}
  .ln{display:flex;justify-content:space-between;gap:8px;padding:1px 0;break-inside:avoid;white-space:nowrap}
  .ln .r{text-align:right;font-variant-numeric:tabular-nums}
  .also{color:#666;font-size:9px}
  .foot{margin-top:10px;font-size:9px;color:#666}
  .noprint button,.noprint select{font:inherit;font-size:13px;padding:6px 12px;margin-right:8px;border-radius:7px;
    border:1px solid #c3c8d4;background:#fff;cursor:pointer}
  .note{font-size:12px;color:#555;max-width:52ch;display:inline-block;vertical-align:middle}
  del{color:#a33;text-decoration:line-through} .new{color:#0a5c36;font-weight:bold}
  .ln.same{color:#8b8b8b}
  .ln.changed,.ln.added,.ln.removed{color:#111}
  .ln.added .nm::before{content:"+ ";color:#0a5c36;font-weight:bold}
  .ln.removed .nm::before{content:"− ";color:#a33;font-weight:bold}
  .ln.changed .nm::before{content:"▸ ";color:#b26a00;font-weight:bold}
  body.changesonly .ln.same{display:none}
  .legend2{font-size:11px;color:#444;margin:0 0 10px}
  /* Notes wrap to the columns' width instead of setting the page's width (width:0 + min-width:100%). */
  .legend2,.foot{width:0;min-width:100%}
  @media print{.noprint{display:none} body{padding:0}}</style></head><body>
  <p class="noprint"><button onclick="window.print()">Print / Save as PDF</button>
  <button onclick="window.close()">Close window</button>
  <select onchange="fitSheet(this.value)">
    <option value="letter">Letter</option><option value="tabloid">Tabloid 11×17</option>
    <option value="poster" selected>Poster 24×36</option></select>`+
  (compareDoc?`<button onclick="document.body.classList.toggle('changesonly');syncCols();this.textContent=
    document.body.classList.contains('changesonly')?'Show all lines':'Show changes only'">Show changes only</button>`:"")+
  `<span class="note">This opened in a separate window. Closing it returns you to the seating builder —
  nothing here is saved, so print or save as PDF before you close.</span></p>
  <div class="page"><h1>ASM Seating by Grade and Advisor Last Name</h1>`+
  (compareDoc?`<p class="legend2"><b>Compared with ${esc(compareDoc.name)}.</b>
   ▸ changed (${sum.changed}) · + added (${sum.added}) · − removed (${sum.removed}).
   Old values are struck through; unchanged lines are grey. Use “Show changes only” for a correction list.</p>`:"")+
  `<div class="cols">`;
  gnames.forEach(g=>{
    html+=`<div class="col"><h3>${esc(g)}</h3><div class="list">`;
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
        html+=`<div class="ln ${compareDoc?state:"plain"}"><span class="nm">${name}`+
          (other.length?` <span class="also">(also ${esc(other.join(", "))})</span>`:"")+
          `</span><span class="r">${rows}</span></div>`;
      });
    html+="</div></div>";
  });
  html+=`</div><div class="foot">Kmp = Kemper Auditorium · rows 200–223 = balcony · F = front wing · B = rear bench</div></div>
  <script>
  // Fit to one sheet. Every entry stays on one line, so each column is as wide as the widest entry.
  // Start with one column per grade; repeatedly give one more column to the grade whose column is
  // currently tallest, and keep whichever split lets the page print largest. Then zoom to the sheet.
  var SHEET={letter:[11,8.5],tabloid:[17,11],poster:[36,24]}, MARGIN=.35, CGAP=18, PAD=24, size="poster";
  function visible(el){return el.offsetParent!==null;}
  function fitSheet(v){
    size=v;
    var wh=SHEET[v], s=document.getElementById("acss");
    s.textContent=s.textContent.replace(/@page\\{size:[^;]+;/,"@page{size:"+wh[0]+"in "+wh[1]+"in;");
    var W=(wh[0]-2*MARGIN)*96*0.98, H=(wh[1]-2*MARGIN)*96*0.98, page=document.querySelector(".page");
    page.style.zoom=1;
    var cols=[].filter.call(document.querySelectorAll(".col"),visible);
    var E=0;
    cols.forEach(function(c){c.style.setProperty("--k",1);c.style.width="auto";
      [].forEach.call(c.querySelectorAll(".ln"),function(l){if(!visible(l))return;
        E=Math.max(E,l.querySelector(".nm").offsetWidth+l.querySelector(".r").offsetWidth+8);});});
    var n=cols.map(function(c){return [].filter.call(c.querySelectorAll(".ln"),visible).length||1;});
    var best=null;
    function apply(ks){cols.forEach(function(c,i){c.style.setProperty("--k",ks[i]);
      c.style.width=(ks[i]*E+(ks[i]-1)*CGAP+PAD)+"px";});}
    var ks=n.map(function(){return 1;});
    for(var step=0;step<=cols.length*6;step++){
      apply(ks);
      var z=Math.min(W/page.offsetWidth,H/page.offsetHeight);
      if(!best||z>best.z)best={z:z,ks:ks.slice()};
      var tallest=0;
      n.forEach(function(x,i){if(Math.ceil(x/ks[i])>Math.ceil(n[tallest]/ks[tallest]))tallest=i;});
      if(ks[tallest]>=n[tallest])break;
      ks[tallest]++;
    }
    apply(best.ks);
    page.style.zoom=best.z;
  }
  function syncCols(){document.querySelectorAll(".col").forEach(function(c){
    var any=Array.prototype.some.call(c.querySelectorAll(".ln"),function(r){return r.offsetParent!==null;});
    c.style.display=any?"":"none";});fitSheet(size);}
  syncCols();<\/script></body></html>`;
  const w=window.open("","_blank");
  if(!w){alert("Your browser blocked the new window. Allow pop-ups for this page and try again.");return;}
  alphaWin=w;w.document.write(html);w.document.close();
}
