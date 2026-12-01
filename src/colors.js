// Grade palette and shade assignment, so neighbouring advisories never share a colour.
import {runsOf} from "./layout.js";
import {S} from "./state.js";
import {gradesOf, key} from "./util.js";


/* ---------- color: Andover hues by grade, shaded so neighbors never match ---------- */
export const BRAND={"12":"#0031A7","11":"#F37021","10":"#98CB52","9":"#44B8F3",
             "mixed":"#FFD400","none":"#8A94A6"};
export const BRAND_NAME={"12":"PA Blue","11":"Orange Accent","10":"Green Accent","9":"Abbot Blue",
                  "mixed":"Yellow Accent","none":"Grey"};
export const GRADE_LABEL={"9":"9th","10":"10th","11":"11th","12":"12th / PG","mixed":"Mixed grades","none":"Other"};
export function gradeKey(a){
  if(!a||a.type==="reserved")return "none";
  const nums=[...new Set(gradesOf(a).map(g=>{
    const m=g.match(/(\d+)/); if(m)return m[1];
    return /^p\.?g/i.test(g)?"12":null;}).filter(Boolean))];
  if(nums.length>1)return "mixed";
  return nums[0]&&BRAND[nums[0]]?nums[0]:"none";
}
export function hexToHsl(hex){
  hex=hex.replace("#","");
  const r=parseInt(hex.slice(0,2),16)/255,g=parseInt(hex.slice(2,4),16)/255,b=parseInt(hex.slice(4,6),16)/255;
  const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2;let s=0,hh=0;
  if(mx!==mn){const d=mx-mn;s=l>.5?d/(2-mx-mn):d/(mx+mn);
    hh=mx===r?((g-b)/d+(g<b?6:0)):mx===g?((b-r)/d+2):((r-g)/d+4);hh*=60;}
  return [hh,s,l];
}
export function hslToHex(hh,s,l){
  const c=(1-Math.abs(2*l-1))*s, x=c*(1-Math.abs((hh/60)%2-1)), m=l-c/2;
  let r,g,b;
  if(hh<60)[r,g,b]=[c,x,0];else if(hh<120)[r,g,b]=[x,c,0];else if(hh<180)[r,g,b]=[0,c,x];
  else if(hh<240)[r,g,b]=[0,x,c];else if(hh<300)[r,g,b]=[x,0,c];else[r,g,b]=[c,0,x];
  const t=v=>("0"+Math.round((v+m)*255).toString(16)).slice(-2);
  return "#"+t(r)+t(g)+t(b);
}
export function luminance(hex){
  hex=hex.replace("#","");
  const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);};
  return .2126*f(parseInt(hex.slice(0,2),16))+.7152*f(parseInt(hex.slice(2,4),16))+.0722*f(parseInt(hex.slice(4,6),16));
}
export function inkOn(hex){return luminance(hex)>0.42?"#10151f":"#ffffff";}
// Every grade is shaded inside the same lightness band, so a PA Blue advisory reads
// exactly as easily as a Yellow one. The legend shows the true brand color.
export const SHADE_L=[0.37,0.49,0.61,0.73,0.85];
export function shadesFor(key){
  const [hh,s]=hexToHsl(BRAND[key]||BRAND.none);
  const sat=Math.min(0.92,Math.max(0.30,s));
  return SHADE_L.map((l,i)=>hslToHex(hh,sat*(1-i*0.035),l));
}
export let COLORS={};
export function adjacency(){
  const adj={};
  const add=(x,y)=>{if(x===y)return;(adj[x]=adj[x]||new Set()).add(y);(adj[y]=adj[y]||new Set()).add(x);};
  Object.entries(S.areas).forEach(([id,a])=>{
    const perRow=a.rows.map(r=>runsOf(id,r));
    perRow.forEach((runs,ri)=>{
      for(let i=1;i<runs.length;i++)add(runs[i-1].id,runs[i].id);   // side by side
      const below=perRow[ri+1];                                      // and stacked
      if(below)runs.forEach(M=>below.forEach(N=>{
        if(M.start<=N.end&&N.start<=M.end)add(M.id,N.id);
      }));
    });
  });
  return adj;
}
// The working map's colours. The shade choice itself is in shadeMap, shared with the poster.
export function assignColors(){COLORS=shadeMap(shadesFor);}
// The poster uses only shades light enough for dark text, so every label reads the same way.
// Lightness steps are tried per grade, since blue and yellow get light enough at different points.
export function lightShadesFor(key){
  const [hh,s]=hexToHsl(BRAND[key]||BRAND.none);
  const sat=Math.min(0.92,Math.max(0.30,s));
  const ok=[];
  for(let l=0.50;l<=0.861;l+=0.03){const c=hslToHex(hh,sat,l);if(inkOn(c)!=="#ffffff")ok.push(c);}
  if(ok.length<=4)return ok;
  return [0,1,2,3].map(i=>ok[Math.round(i*(ok.length-1)/3)]);   // four, evenly spread
}
export function posterColors(){return shadeMap(lightShadesFor);}
// Each advisory gets the shade of its grade furthest in lightness from its neighbours' shades.
export function shadeMap(shadesOf){
  const adj=adjacency();
  const byGrade={};
  S.advisories.forEach(a=>{const k=gradeKey(a);(byGrade[k]=byGrade[k]||[]).push(a);});
  const COLORS={};
  Object.keys(byGrade).forEach(k=>{
    const shades=shadesOf(k), lum=shades.map(c=>luminance(c));
    const list=byGrade[k].slice().sort((x,y)=>
      ((adj[y.id]||{size:0}).size||0)-((adj[x.id]||{size:0}).size||0));
    const used={};
    list.forEach(a=>{
      const near=[];
      (adj[a.id]||new Set()).forEach(n=>{
        if(COLORS[n]&&COLORS[n].grade===k)near.push(luminance(COLORS[n].bg));});
      let pick=shades[0],bestScore=-1;
      shades.forEach((c,i)=>{
        // furthest from any neighbour already placed; least-used breaks the tie
        const d=near.length?Math.min.apply(null,near.map(L=>Math.abs(L-lum[i]))):1;
        const score=d-0.0004*(used[c]||0);
        if(score>bestScore){bestScore=score;pick=c;}
      });
      used[pick]=(used[pick]||0)+1;
      COLORS[a.id]={bg:pick,fg:inkOn(pick),grade:k};
    });
  });
  return COLORS;
}
export function colorFor(id){return (COLORS[id]||{}).bg||"#9aa3b2";}
export function inkFor(id){return (COLORS[id]||{}).fg||"#10151f";}
