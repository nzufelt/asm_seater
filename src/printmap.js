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
  // Every label sits inside its own bar (Nick, 2026-12-01: no labels beside rows). Seats are made
  // just wide enough that every run of 2 or more seats holds its full name and count; one-seat
  // runs would need seats ~3x wider, so their text shrinks to fit instead.
  const labelOf=run=>posterName((advById(run.id)||{display:"?"}).display)+" "+run.n;
  let SW=14;                               // never narrower than a square seat
  live.forEach(v=>Object.entries(S.areas).forEach(([id,a])=>{if(a.group!==v.id)return;
    a.rows.forEach(r=>runsOf(id,r).forEach(run=>{if(run.n<2)return;
      SW=Math.max(SW,Math.ceil((textWidth(labelOf(run))+6+GAP)/run.n-GAP));}));}));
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
    const sig=bn=>areas.filter(a=>bandOf(a)===bn).map(a=>a[1].col||0)
      .sort((x,y)=>x-y).join(",");
    // Each run's label, inside its bar; shrunk to fit if the bar is too short (one-seat runs).
    const placed=(id,r)=>runsOf(id,r).map(run=>{
      const txt=labelOf(run), w=run.n*(SW+GAP)-GAP, tw=textWidth(txt);
      return {run,txt,w,size:tw+6<=w?0:Math.max(4,8.5*(w-6)/tw)};
    });
    // Seat widths are shared by blocks in the same column of bands with the same column set, so
    // columns stay aligned (decisions.md).
    const widthsFor={};
    [...new Set(areas.map(bandOf))].forEach(bn=>{
      const s=sig(bn); if(!widthsFor[s])widthsFor[s]={};
      areas.filter(a=>bandOf(a)===bn).forEach(([id,a])=>{const c=a.col||0;
        widthsFor[s][c]=Math.max(widthsFor[s][c]||0,Math.max.apply(null,a.rows.map(r=>r.seats)));});
    });
    const bands=[...new Set(areas.map(a=>a[1].band||"blocks"))];
    const order=["wings","blocks","back","backrow","benches"];
    bands.sort((a,b)=>order.indexOf(a)-order.indexOf(b));
    bands.forEach(bn=>{
      body+='<div class="band">';
      areas.filter(a=>(a[1].band||"blocks")===bn).forEach(([id,a])=>{
        const widest=Math.max.apply(null,a.rows.map(r=>r.seats));
        const colSeats=(widthsFor[sig(bn)]||{})[a.col||0]||widest;
        body+=`<div class="block"><h4>${esc(a.name)}</h4>`;
        a.rows.forEach(r=>{
          const pad=widest-r.seats;
          const lead=a.align==="center"?Math.floor(pad/2):(a.align==="right"?pad:0);
          const colOff=(colSeats-widest)/2;   // .seats is already centred inside .seatcol by CSS
          const ps=placed(id,r);
          body+=`<div class="rw${r.gapAfter?" gapAfter":""}"><span class="rl">${esc(r.label)}</span>`;
          body+=`<span class="seatcol" style="width:${colSeats*(SW+GAP)}px">`+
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
                  `background:${c.bg};color:${c.fg}${x.size?";font-size:"+x.size.toFixed(1)+"px":""}">${esc(x.txt)}</span>`;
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
  .s{width:${SW}px;height:var(--rh);border-radius:2px;background:#e8ebf2;flex:0 0 auto}
  .s.ch{border-radius:50%}
  .s.em{background:#fff;border:1px dashed #ccd2e0}
  .s.d11{background-image:radial-gradient(rgba(10,20,40,.34) 1px,transparent 1.2px);background-size:5px 5px}
  .runs{position:absolute;left:27px;top:0;height:var(--rh)}
  .run{position:absolute;top:0;height:var(--rh);line-height:var(--rh);font-size:8.5px;font-weight:700;
    padding-left:2px;white-space:nowrap;overflow:hidden;border:1px solid rgba(20,25,40,.5);
    border-radius:3px;box-sizing:border-box}
  .run.chg{border:1.6px solid #b8002e;box-shadow:0 0 0 1px #fff}
  .legend{display:flex;gap:14px;flex-wrap:wrap;font-size:9.5px;color:#444;margin:12px 0 0}
  .lg i{display:inline-block;width:11px;height:11px;border-radius:2px;vertical-align:-2px;margin-right:4px}
  .lg i.dot{background-image:radial-gradient(rgba(10,20,40,.4) 1px,transparent 1.2px);background-size:5px 5px}
  .lg i.chg{background:#fff;border:1.6px solid #b8002e}
  .noprint button,.noprint select{font:inherit;font-size:13px;padding:6px 12px;margin-right:8px;
    border-radius:7px;border:1px solid #c3c8d4;background:#fff;cursor:pointer}
  .page{--rh:${S_}px;width:max-content;break-after:page;page-break-after:always}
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
    var W=(wh[0]-2*MARGIN)*96*0.98, H=(wh[1]-2*MARGIN)*96*0.98, first=null;
    document.querySelectorAll(".page").forEach(function(p,i){
      p.style.zoom=1; p.style.marginLeft="0"; p.style.marginTop="0"; p.style.setProperty("--rh",BASE+"px");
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
        p.style.marginTop=Math.max(0,(H/z-p.offsetHeight)/2)+"px";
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
