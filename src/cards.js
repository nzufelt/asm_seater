// Pew cards: ZIP and WordprocessingML builders, and which cards a change touches.
import {areaInPlan, runsOf, seatNote} from "./layout.js";
import {status} from "./main.js";
import {S} from "./state.js";
import {advById, dl, esc} from "./util.js";
import {compareDoc} from "./versions.js";


/* ============================ ZIP + DOCX ============================ */
export const CRCT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;
  for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
export function crc32(u8){let c=0xFFFFFFFF;for(let i=0;i<u8.length;i++)c=CRCT[(c^u8[i])&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}
export function zip(files){
  const enc=new TextEncoder();const chunks=[];const central=[];let off=0;
  files.forEach(f=>{
    const name=enc.encode(f.name), data=enc.encode(f.data), crc=crc32(data);
    const lh=new DataView(new ArrayBuffer(30));
    lh.setUint32(0,0x04034b50,true);lh.setUint16(4,20,true);lh.setUint16(6,0,true);
    lh.setUint16(8,0,true);lh.setUint16(10,0,true);lh.setUint16(12,0,true);
    lh.setUint32(14,crc,true);lh.setUint32(18,data.length,true);lh.setUint32(22,data.length,true);
    lh.setUint16(26,name.length,true);lh.setUint16(28,0,true);
    chunks.push(new Uint8Array(lh.buffer),name,data);
    const ch=new DataView(new ArrayBuffer(46));
    ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);
    ch.setUint16(8,0,true);ch.setUint16(10,0,true);ch.setUint16(12,0,true);ch.setUint16(14,0,true);
    ch.setUint32(16,crc,true);ch.setUint32(20,data.length,true);ch.setUint32(24,data.length,true);
    ch.setUint16(28,name.length,true);ch.setUint16(30,0,true);ch.setUint16(32,0,true);
    ch.setUint16(34,0,true);ch.setUint16(36,0,true);ch.setUint32(38,0,true);ch.setUint32(42,off,true);
    central.push(new Uint8Array(ch.buffer),name);
    off+=30+name.length+data.length;
  });
  let cs=0;central.forEach(c=>cs+=c.length);
  const eo=new DataView(new ArrayBuffer(22));
  eo.setUint32(0,0x06054b50,true);eo.setUint16(8,files.length,true);eo.setUint16(10,files.length,true);
  eo.setUint32(12,cs,true);eo.setUint32(16,off,true);eo.setUint16(20,0,true);
  return new Blob([...chunks,...central,new Uint8Array(eo.buffer)],
    {type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
}
export function run(t,o){o=o||{};return `<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/>${o.b?"<w:b/>":""}`+
  `<w:sz w:val="${o.sz||24}"/><w:szCs w:val="${o.sz||24}"/>${o.c?`<w:color w:val="${o.c}"/>`:""}`+
  `${o.sp?`<w:spacing w:val="${o.sp}"/>`:""}</w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r>`;}
export function para(runs,o){o=o||{};
  return `<w:p><w:pPr>${o.align?`<w:jc w:val="${o.align}"/>`:""}`+
  `<w:spacing w:before="${o.before||0}" w:after="${o.after||0}"/>`+
  `${o.shd?`<w:shd w:val="clear" w:color="auto" w:fill="${o.shd}"/>`:""}`+
  `${o.rule?`<w:pBdr><w:bottom w:val="single" w:sz="12" w:space="6" w:color="${o.rule}"/></w:pBdr>`:""}`+
  `</w:pPr>${runs}</w:p>`;}
export const BRK=`<w:p><w:r><w:br w:type="page"/></w:r></w:p>`;
export const PALETTE=["C0392B","1F5FA9","1E7D4F","6B3FA0","C2610A","0F7B8A","A8296B","4C5A2E"];
export function docColor(name,i){
  const m=S.docColors||{};
  return String(m[name]||PALETTE[i%PALETTE.length]).replace("#","").toUpperCase();
}
export function cardXml(c,last){
  const col=c.color||"1F3864", n=c.adv.length;
  const nameSz = n<=2 ? 96 : (n===3 ? 80 : 68);
  const noteSz = Math.round(nameSz*0.52);
  const est = 320+3450+400+(n>1||c.seatCard?350:0)+n*nameSz*12+500;
  const before = Math.max(200, Math.round((11100-est)/2));
  let x="";
  x+=para(run(c.header,{sz:26,b:true,c:"FFFFFF",sp:40}),{align:"center",shd:col,before:0,after:0});
  x+=para(run(c.row,{sz:300,b:true,c:col}),{align:"center",before:before,after:0});
  x+=para(run("",{sz:8}),{rule:col,before:0,after:(n>1||c.seatCard)?160:260});
  if(c.seatCard)
    x+=para(run("THIS CARD HANGS HERE \u2014 FOLLOW THE ARROWS",{sz:26,c:"808080",sp:40}),{align:"center",after:80});
  else if(n>1)
    x+=para(run("ORDER FROM THIS AISLE  \u2193",{sz:26,c:"808080",sp:40}),{align:"center",after:80});
  c.adv.forEach(a=>{
    let r="";
    if(a.dir==="left")r+=run("\u2190  ",{sz:nameSz,b:true,c:col});
    if(a.dir==="here")r+=run("\u2193  ",{sz:nameSz,b:true,c:col});
    r+=run(a.n+": ",{sz:nameSz,b:true,c:"1A1A1A"});
    r+=run(String(a.c),{sz:nameSz,b:true,c:col});
    if(a.note)r+=run("  "+a.note,{sz:noteSz,c:"5A5A5A"});
    if(a.dir==="right")r+=run("  \u2192",{sz:nameSz,b:true,c:col});
    x+=para(r,{align:"center",after:40});
  });
  x+=para(run(c.foot,{sz:22,c:"A6A6A6"}),{align:"center",before:260});
  if(!last)x+=BRK;
  return x;
}
export function docx(cards){
  const body=cards.map((c,i)=>cardXml(c,i===cards.length-1)).join("");
  const doc=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}
<w:sectPr><w:pgSz w:w="15840" w:h="12240" w:orient="landscape"/>
<w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720" w:header="0" w:footer="0" w:gutter="0"/>
</w:sectPr></w:body></w:document>`;
  return zip([
   {name:"[Content_Types].xml",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`},
   {name:"_rels/.rels",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`},
   {name:"word/_rels/document.xml.rels",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`},
   {name:"word/document.xml",data:doc}]);
}

/* ============================ card building ============================ */
export function numish(s){const n=parseInt(s,10);return isNaN(n)?9999:n;}
export function buildDocs(){
  const docs={};
  Object.entries(S.areas).forEach(([id,a])=>{
    if(!areaInPlan(id))return;
    const venue=(S.venues.find(v=>v.id===a.group)||{}).name||a.group;
    const ends=a.ends||[];
    if(!ends.length)return;
    a.rows.forEach(r=>{
      const runs=runsOf(id,r);
      if(!runs.length)return;
      if(r.seatCard){
        const end=ends[0];
        const anchor=(typeof r.anchor==="number")?r.anchor:0;
        const adv=runs.map(x=>({
          n:(advById(x.id)||{display:"?"}).display, c:x.n, note:seatNote(r,x),
          dir: (anchor>=x.start&&anchor<=x.end) ? "here" : (x.end<anchor ? "left" : "right")
        }));
        (docs[end.doc]=docs[end.doc]||[]).push({order:end.order||0,row:r.label,seatCard:true,
          header:(venue+" \u00b7 "+end.doc).toUpperCase(), foot:end.doc+"  \u00b7  "+a.name, adv});
        return;
      }
      ends.forEach(end=>{
        let rs=runs.slice();
        if(end.side==="right")rs=rs.reverse();
        (docs[end.doc]=docs[end.doc]||[]).push({order:end.order||0,row:r.label,seatCard:false,
          header:(venue+" \u00b7 "+end.doc).toUpperCase(), foot:end.doc+"  \u00b7  "+a.name,
          adv:rs.map(x=>({n:(advById(x.id)||{display:"?"}).display,c:x.n,note:seatNote(r,x)}))});
      });
    });
  });
  const names=Object.keys(docs).sort();
  names.forEach((k,i)=>{
    docs[k].sort((p,q)=>p.order-q.order||numish(p.row)-numish(q.row));
    const col=docColor(k,i);docs[k].forEach(c=>c.color=col);
  });
  return docs;
}
export function docsForState(advisories,assignments){
  const a0=S.advisories,g0=S.assignments;
  S.advisories=advisories;S.assignments=assignments;
  let out;
  try{out=buildDocs();}finally{S.advisories=a0;S.assignments=g0;}
  return out;
}
export function cardFingerprint(c){
  return (c.seatCard?"S":"P")+"|"+c.adv.map(x=>x.n+":"+x.c+(x.note||"")+(x.dir||"")).join("/");
}
export function changedCards(docs){
  const prev=docsForState(compareDoc.advisories,compareDoc.assignments);
  const out={};let kept=0,total=0;
  Object.keys(docs).forEach(d=>{
    const before={};
    (prev[d]||[]).forEach(c=>before[c.row]=cardFingerprint(c));
    const list=docs[d].filter(c=>{total++;return before[c.row]!==cardFingerprint(c);});
    if(list.length){out[d]=list;kept+=list.length;}
  });
  return {docs:out,kept,total};
}
export function exportCards(){
  const docs=buildDocs();
  if(!Object.keys(docs).length){alert("Nothing is assigned yet, so there are no cards to make.");return;}
  let use=docs,note="";
  if(compareDoc){
    const ch=changedCards(docs);
    if(!ch.kept){
      alert("No card differs from "+compareDoc.name+", so there is nothing new to print.");return;}
    const onlyChanged=confirm(
      ch.kept+" of "+ch.total+" cards differ from "+compareDoc.name+".\n\n"+
      "OK \u2014 download only those "+ch.kept+" changed cards.\n"+
      "Cancel \u2014 download the full set of "+ch.total+".");
    if(onlyChanged){use=ch.docs;note=" (changed cards only)";}
  }
  const names=Object.keys(use);
  names.forEach((n,i)=>setTimeout(()=>{
    dl(docx(use[n]),"Pew_Cards_"+n.replace(/\s+/g,"_")+(note?"_changed":"")+".docx");},i*350));
  const cn=S.docColorNames||{};
  status(`Downloading ${names.length} Word file${names.length===1?"":"s"}${note} \u2014 `+
    names.map(n=>n+(cn[n]?" ("+cn[n]+")":"")).join(", ")+".");
}
