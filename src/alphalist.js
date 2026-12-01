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
