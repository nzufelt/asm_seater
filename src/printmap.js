// The printable poster map.
import {run} from "./cards.js";
import {BRAND, GRADE_LABEL, gradeKey, posterColors} from "./colors.js";
import {isChair, planVenues, runsOf, seatsInPlan, venuePlan} from "./layout.js";
import {S} from "./state.js";
import {advById, esc, key} from "./util.js";
import {compareDoc, diffFor} from "./versions.js";


/* ============================ printable map ============================ */
// The poster never trims a name: drop a leading initial only (shortName also cuts to 9 letters).
function posterName(display){return String(display).replace(/^[A-Z][a-z]?\.\s*/,"");}
// Width of a label in the poster's run font, so "does it fit?" is measured, not guessed.
let measureCtx=null;
function textWidth(t){
  if(!measureCtx){measureCtx=document.createElement("canvas").getContext("2d");
    measureCtx.font="700 8.5px Arial, Helvetica, sans-serif";}
  return measureCtx.measureText(t).width;
}
export function printMap(){
  const S_=14, GAP=2;                      // seat height on paper, and the gap between seats
  const COLORS=posterColors();             // light shades only, so every label is dark text
  const live=planVenues();
  // Labels (Nick, 2026-12-01). Every label sits inside its own bar, centred, all at one size.
  // Runs of SHORT seats or fewer carry no name: they are joined, by a bridge in the advisory's
  // colour, to the same advisory's run in the row above or below. Seats are made just wide enough
  // that every longer run holds its full name and count at that size, so the tightest 3-seat run
  // sets it. Each band of a room (wings, blocks, benches...) gets its own seat width.
  const SHORT=2, BASE_FONT=8.5;
  const labelOf=run=>posterName((advById(run.id)||{display:"?"}).display)+" "+run.n;
  const seatWidthFor=list=>{let w=14;      // never narrower than a square seat
    list.forEach(([id,a])=>a.rows.forEach(r=>runsOf(id,r).forEach(run=>{if(run.n<=SHORT)return;
      w=Math.max(w,Math.ceil((textWidth(labelOf(run))+6+GAP)/run.n-GAP));})));
    return w;};
  const leadOf=(a,r)=>{const pad=Math.max.apply(null,a.rows.map(x=>x.seats))-r.seats;
    return a.align==="center"?Math.floor(pad/2):(a.align==="right"?pad:0);};
  const diffOn=!!compareDoc;
  const changedIds=new Set();
  if(diffOn)S.advisories.forEach(a=>{const d=diffFor(a);if(d.state!=="same")changedIds.add(a.id);});

  const seen={};
  S.advisories.forEach(a=>{if(seatsInPlan(a.id))seen[gradeKey(a)]=true;});
  let legend='';
  ["12","11","10","9","mixed","none"].forEach(k=>{if(!seen[k])return;
    legend+=`<span class="lg"><i style="background:${BRAND[k]}"></i>${esc(GRADE_LABEL[k])}</span>`;});
  if(diffOn)legend+=`<span class="lg"><i class="chg"></i>changed since ${esc(compareDoc.name)}</span>`;

  const sectionOf={};
  live.forEach(v=>{
    let body='';
    body+=`<section><h3>${esc(v.name)}</h3><div class="stageBar">STAGE / FRONT</div>`;
    const areas=Object.entries(S.areas).filter(([id,a])=>a.group===v.id)
      .sort((a,b)=>(a[1].col||0)-(b[1].col||0));
    const bandOf=a=>a[1].band||"blocks";
    // Each run: its label and text size, or, for a short run, the neighbouring row it joins.
    // A short run joins the same advisory's run in the row above or below whose seats overlap it
    // (the longer one if both). With no such neighbour it keeps a label, shrunk to fit.
    const placed=(id,a,ri,SW)=>{const r=a.rows[ri];
      return runsOf(id,r).map(run=>{
        const txt=labelOf(run), w=run.n*(SW+GAP)-GAP, tw=textWidth(txt);
        const at=leadOf(a,r)+run.start;
        let join=null;
        if(run.n<=SHORT)[-1,1].forEach(d=>{const nr=a.rows[ri+d];if(!nr)return;
          runsOf(id,nr).forEach(o=>{if(o.id!==run.id)return;
            const ot=leadOf(a,nr)+o.start, lo=Math.max(at,ot), hi=Math.min(at+run.n,ot+o.n);
            if(hi>lo&&(!join||o.n>join.n))join={dir:d,n:o.n,lo,hi,gap:d<0?(nr.gapAfter?12:2):(r.gapAfter?12:2)};});});
        // A short run with no neighbour to join keeps its label, shrunk to fit (the exception).
        return {run,txt,w,at,join,size:join||tw+6<=w?0:Math.max(4,BASE_FONT*(w-6)/tw)};
      });};
    // Blocks in the same column of bands with the same column set share a slot as wide as the widest
    // of them, and sit centred in it, so the wings line up over their blocks (Nick, 2026-12-01).
    // Inside its slot each block is only as wide as its own widest row.
    const sig=bn=>areas.filter(a=>bandOf(a)===bn).map(a=>a[1].col||0).sort((x,y)=>x-y).join(",");
    const blockW=([id,a],SW)=>16+27+Math.max.apply(null,a.rows.map(r=>r.seats))*(SW+GAP);
    const slotFor={};
    [...new Set(areas.map(bandOf))].forEach(bn=>{
      const inBand=areas.filter(a=>bandOf(a)===bn), SW=seatWidthFor(inBand), s=sig(bn);
      slotFor[s]=slotFor[s]||{};
      inBand.forEach(x=>{const c=x[1].col||0;slotFor[s][c]=Math.max(slotFor[s][c]||0,blockW(x,SW));});
    });
    const bands=[...new Set(areas.map(a=>a[1].band||"blocks"))];
    const order=["wings","blocks","back","backrow","benches"];
    bands.sort((a,b)=>order.indexOf(a)-order.indexOf(b));
    bands.forEach(bn=>{
      const inBand=areas.filter(a=>bandOf(a)===bn), SW=seatWidthFor(inBand);
      body+=`<div class="band" style="--sw:${SW}px">`;
      inBand.forEach(([id,a])=>{
        const widest=Math.max.apply(null,a.rows.map(r=>r.seats)), colSeats=widest;
        // Every box in a column is as wide as the widest of them, so their edges line up (Nick's
        // markup, 2026-12-01); the seats sit centred inside.
        const slotW=slotFor[sig(bn)][a.col||0], seatsW=widest*(SW+GAP), colW=slotW-43;
        body+=`<div class="block" style="width:${slotW}px"><h4>${esc(a.name)}</h4>`;
        a.rows.forEach((r,ri)=>{
          const lead=leadOf(a,r);
          const colOff=(colW-seatsW)/2/(SW+GAP);   // in seats; .seats is centred in .seatcol by CSS
          const ps=placed(id,a,ri,SW);
          body+=`<div class="rw${r.gapAfter?" gapAfter":""}"><span class="rl">${esc(r.label)}</span>`;
          body+=`<span class="seatcol" style="width:${colW}px">`+
                `<span class="seats" style="width:${widest*(SW+GAP)}px">`;
          if(lead)body+=`<span class="pad" style="width:${lead*(SW+GAP)-GAP}px"></span>`;
          for(let i=0;i<r.seats;i++){
            const owner=S.assignments[key(id,r.label,i)];
            const c=owner?(COLORS[owner]||{bg:"#ccc"}):null;
            const cls="s"+(isChair(r,i)?" ch":"")+(owner?"":" em")+
              (owner&&(COLORS[owner]||{}).grade==="11"?" d11":"");
            body+=`<span class="${cls}" style="${owner?"background:"+c.bg:""}"></span>`;
          }
          body+='</span></span>';
          body+=`<span class="runs">`;
          ps.forEach(x=>{
            const c=COLORS[x.run.id]||{bg:"#ccc",fg:"#111"};
            const left=(colOff+lead+x.run.start)*(SW+GAP);
            body+=`<span class="run${changedIds.has(x.run.id)?" chg":""}" style="left:${left}px;width:${x.w}px;`+
                  `background:${c.bg};color:${c.fg}${x.size?";font-size:"+x.size.toFixed(1)+"px":""}">${x.join?"":esc(x.txt)}</span>`;
            // The bridge: the advisory's colour across the gap to the row it joins, over the
            // seats the two runs share, covering both bars' borders so they read as one shape.
            if(x.join){const j=x.join;
              body+=`<span class="bridge" style="left:${(colOff+j.lo)*(SW+GAP)}px;width:${(j.hi-j.lo)*(SW+GAP)-GAP}px;`+
                    (j.dir<0?`top:${-j.gap-1}px;`:`top:calc(var(--rh) - 1px);`)+`height:${j.gap+2}px;background:${c.bg}"></span>`;}
          });
          body+='</span></div>';
        });
        body+='</div>';
      });
      body+='</div>';
    });
    body+='</section>';
    sectionOf[v.id]=body;
  });
  // One room per page (Nick, 2026-12-01): the chapel main floor, the balcony, then the plan's own
  // room (Kemper or John Barry Hall). Page 1 sets the scale; see fitPages below.
  const pageVenues=[...live.filter(v=>venuePlan(v)==="shared"),...live.filter(v=>venuePlan(v)!=="shared")]
    .map(v=>[v]);

  const css=`@page{size:letter landscape;margin:.35in}
  body{font:11px/1.25 Arial,Helvetica,sans-serif;color:#111;margin:0;padding:14px 16px;background:#fff;
    -webkit-print-color-adjust:exact;print-color-adjust:exact}
  *{-webkit-print-color-adjust:exact;print-color-adjust:exact;box-sizing:border-box}
  h3{font-size:14px;margin:16px 0 5px;color:#001D64;border-bottom:2px solid #001D64;padding-bottom:2px}
  h4{margin:0 0 4px;font-size:8.5px;letter-spacing:.8px;text-transform:uppercase;color:#888;font-weight:700}
  section{page-break-inside:avoid}
  .stageBar{background:#eef0f4;color:#6b7280;text-align:center;letter-spacing:3px;font-size:8px;
    font-weight:700;padding:4px;border-radius:4px;margin-bottom:8px}
  .band{display:flex;gap:22px;justify-content:center;align-items:flex-start;margin-bottom:12px}
  .block{border:1px solid #dfe3ec;border-radius:7px;padding:6px 7px;flex:0 0 auto}
  .rw.gapAfter{margin-bottom:12px;position:relative}
  .rw.gapAfter::after{content:"";position:absolute;left:27px;right:0;bottom:-6px;
    border-top:1px dashed #b9c0cc}
  .seatcol{display:flex;justify-content:center;flex:0 0 auto}
  .rw{display:flex;align-items:center;gap:5px;margin-bottom:2px;position:relative}
  .rl{width:22px;text-align:right;font-size:8px;color:#888;flex:0 0 auto}
  .seats{display:flex;gap:${GAP}px;flex:0 0 auto}
  .pad{flex:0 0 auto}
  .s{width:var(--sw);height:var(--rh);border-radius:2px;background:#e8ebf2;flex:0 0 auto}
  .s.ch{border-radius:50%}
  .s.em{background:#fff;border:1px dashed #ccd2e0}
  .s.d11{background-image:radial-gradient(rgba(10,20,40,.34) 1px,transparent 1.2px);background-size:5px 5px}
  .runs{position:absolute;left:27px;top:0;height:var(--rh)}
  .run{position:absolute;top:0;height:var(--rh);line-height:var(--rh);font-size:${BASE_FONT}px;font-weight:700;
    text-align:center;white-space:nowrap;overflow:hidden;border:1px solid rgba(20,25,40,.5);
    border-radius:3px;box-sizing:border-box}
  .run{z-index:2}
  .bridge{position:absolute;z-index:1}   /* under the bars: their borders still mark the row change */

  .run.chg{border:1.6px solid #b8002e;box-shadow:0 0 0 1px #fff}
  .legend{display:flex;gap:14px;flex-wrap:wrap;font-size:9.5px;color:#444;margin:12px 0 0}
  .lg i{display:inline-block;width:11px;height:11px;border-radius:2px;vertical-align:-2px;margin-right:4px}
  .lg i.dot{background-image:radial-gradient(rgba(10,20,40,.4) 1px,transparent 1.2px);background-size:5px 5px}
  .lg i.chg{background:#fff;border:1.6px solid #b8002e}
  .noprint button,.noprint select{font:inherit;font-size:13px;padding:6px 12px;margin-right:8px;
    border-radius:7px;border:1px solid #c3c8d4;background:#fff;cursor:pointer}
  /* flow-root: the page always contains its children's margins, so its measured height does not
     change when the centring padding is added (a heading's top margin would otherwise leak out). */
  .page{--rh:${S_}px;display:flow-root;width:max-content;break-after:page;page-break-after:always}
  .page:last-child{break-after:auto;page-break-after:auto}
  @media print{.noprint{display:none} body{padding:0}}`;

  const html=`<!doctype html><html><head><meta charset="utf-8">
  <title>${esc(S.title)} \u2014 Seating Map</title><style id="pcss">${css}</style></head><body>
  <p class="noprint"><button onclick="window.print()">Print / Save as PDF</button>
  <button onclick="window.close()">Close window</button>
  <select onchange="fitPages(this.value)">
    <option value="letter">Letter</option><option value="tabloid">Tabloid 11\u00d717</option>
    <option value="poster" selected>Poster 24\u00d736</option></select></p>
  <div id="sheet">${pageVenues.map((vs,i)=>'<div class="page">'+vs.map(v=>sectionOf[v.id]).join('')+
    (i===0?`<div class="legend">${legend}</div>`:'')+'</div>').join('')}
  </div>
  <script>
  // Landscape sheet sizes in inches, and the page margin.
  // Page 1 (the chapel) is zoomed to the largest size that fits the sheet; if the width is what
  // limits it, its rows are then made taller until it fills the height too (text size unchanged).
  // Later pages (the balcony, then Kemper or John Barry Hall) keep page 1's row height and sit part
  // of the way (PLAN_ROOM) from page 1's zoom towards filling their own sheet, centred both ways.
  // PLAN_ROOM: 0 = exactly the chapel's scale (Nick: too small), 1 = fill the sheet (too stretched).
  var SHEET={letter:[11,8.5],tabloid:[17,11],poster:[36,24]}, MARGIN=.35, BASE=14, PLAN_ROOM=0.5;
  function fitPages(v){
    var wh=SHEET[v], s=document.getElementById("pcss");
    s.textContent=s.textContent.replace(/@page\\{size:[^;]+;/,"@page{size:"+wh[0]+"in "+wh[1]+"in;");
    // Slack: printing lays text out slightly differently from the screen, so leave room (the key
    // was pushed onto its own page at 2%).
    var W=(wh[0]-2*MARGIN)*96*0.97, H=(wh[1]-2*MARGIN)*96*0.94, first=null;
    document.querySelectorAll(".page").forEach(function(p,i){
      p.style.zoom=1; p.style.marginLeft="0"; p.style.paddingTop="0"; p.style.setProperty("--rh",BASE+"px");
      var z;
      if(!first){
        z=Math.min(W/p.offsetWidth,H/p.offsetHeight);
        var lo=BASE,hi=BASE*5;
        for(var k=0;k<24;k++){var m=(lo+hi)/2;p.style.setProperty("--rh",m+"px");
          if(p.offsetHeight*z<=H)lo=m;else hi=m;}
        p.style.setProperty("--rh",lo+"px");
        first={z:z,rh:lo};
      }else{
        p.style.setProperty("--rh",first.rh+"px");
        var fill=Math.min(W/p.offsetWidth,H/p.offsetHeight);
        z=Math.min(fill,first.z+PLAN_ROOM*(fill-first.z));
        p.style.marginLeft=Math.max(0,(W/z-p.offsetWidth)/2)+"px";
        // Padding, not margin: a printer drops the top margin of a box that starts a new page.
        p.style.paddingTop=Math.max(0,(H/z-p.offsetHeight)/2)+"px";
      }
      p.style.zoom=z;
    });
  }
  fitPages("poster");<\/script>
  </body></html>`;
  const w=window.open("","_blank");
  if(!w){alert("Your browser blocked the new window. Allow pop-ups for this page and try again.");return;}
  w.document.write(html);w.document.close();
}
