// Small helpers used across modules.
import {S} from "./state.js";

export function gradeRank(g){
  g=String(g||"").trim();
  if(!g)return 95;
  if(/^p\.?g/i.test(g))return 13;          // PG on its own sorts after 12
  const m=g.match(/(\d+)/);
  if(m)return parseInt(m[1],10);            // 9, 10, 11, 12 — "12th/PG" sorts as 12
  if(/post\s*grad/i.test(g))return 13;
  return 90;
}
export function gradeCmp(a,b){return gradeRank(a)-gradeRank(b)||String(a).localeCompare(String(b));}
export function key(a,r,i){return a+"|"+r+"|"+i;}
export function advById(id){return S.advisories.find(a=>a.id===id)||null;}
export function slug(s){return s.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");}
export function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;")
  .replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
export function gradesOf(a){return String(a.grade||"").split(";").map(s=>s.trim()).filter(Boolean);}
export function plural(n,w){return n+" "+w+(n===1?"":"s");}
// Names. A display name may start with the advisor's initial ("B. Veskwick", or "Fd. Naskhurst" when
// two share a first letter). Labels usually show the surname alone; when two or more advisories
// share a surname, they keep the initial so they can be told apart (Nick, 2026-12-01).
export function surname(display){return String(display||"").replace(/^[A-Z][a-z]?\.\s*/,"");}
export function initialOf(a){
  if(a.initial)return a.initial;
  const m=String(a.display||"").match(/^([A-Za-z][a-z]?)\.\s/);
  return m?m[1]:"";
}
export function sharesSurname(a){
  const s=surname(a.display).toLowerCase();
  return S.advisories.filter(b=>b.type!=="reserved"&&surname(b.display).toLowerCase()===s).length>1;
}
// The surname, with the initial in front when another advisory has the same surname.
export function labelName(a){
  const s=surname(a.display), i=sharesSurname(a)?initialOf(a):"";
  return i?i+". "+s:s;
}
export function dl(blob,name){
  const u=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=u;a.download=name;document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(u);a.remove();},2000);
}
