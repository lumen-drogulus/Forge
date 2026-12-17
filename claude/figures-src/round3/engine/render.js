// usage: node render.js <figures.js> <moves.js> <outdir> <tag> id[:key,key] ...
const fs=require('fs'),{JSDOM}=require('jsdom');
const [figJs,movJs,out,tag,...ids]=process.argv.slice(2);
const dom=new JSDOM('<!doctype html><body></body>',{runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window; w.matchMedia=()=>({matches:true,addEventListener(){},addListener(){}});
w.requestAnimationFrame=()=>0;
w.eval(fs.readFileSync(figJs,'utf8')); w.eval(fs.readFileSync(movJs,'utf8'));
const F=w.ForgeFigures; if(process.env.SEX&&F.setSex)F.setSex(process.env.SEX); if(process.env.FACE&&F.setFace)F.setFace(process.env.FACE); fs.mkdirSync(out,{recursive:true});
for(const spec of ids){
  const [id,keyList]=spec.split(':');
  const slot=w.document.createElement('div'); w.document.body.appendChild(slot);
  const c=F.mount(slot,id,{name:id}); if(!c){console.log('no fig',id);continue;}
  c.playing=false;
  const fig=c.fig, seq=fig.procedural?fig.seqLabels:fig.seq;
  const keys=keyList?keyList.split(','):Object.keys(fig.keys||{});
  console.log(id,'procedural',!!fig.procedural,'seq',JSON.stringify(seq.map(p=>[p.to||p.label,p.dur])),'keys',keys);
  for(const k of keys){
    let t;
    if(/^[0-9.]+$/.test(k)) t=+k; else { let acc=0; for(const p of seq){acc+=p.dur; if(p.to===k){t=acc-0.01;break;}} }
    c.time=t; c.draw();
    const svg=slot.querySelector('svg'); svg.setAttribute('xmlns','http://www.w3.org/2000/svg');
    fs.writeFileSync(`${out}/${id}_${k}_${tag}.svg`,svg.outerHTML);
  }
  c.stop(); slot.remove();
}
