const fs=require('fs'),{JSDOM}=require('jsdom');
const dom=new JSDOM('<!doctype html><body></body>',{runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window; w.matchMedia=()=>({matches:true,addEventListener(){},addListener(){}}); w.requestAnimationFrame=()=>0;
const errs=[];w.console.error=(...a)=>errs.push(a.join(' '));
w.eval(fs.readFileSync(process.argv[2],'utf8')); w.eval(fs.readFileSync(process.argv[3],'utf8'));
const F=w.ForgeFigures; if(process.env.SEX&&F.setSex)F.setSex(process.env.SEX); if(process.env.FACE&&F.setFace)F.setFace(process.env.FACE); let ok=0,bad=[],bytes=0;
for(const id of F.list()){ try{const s=w.document.createElement('div');w.document.body.appendChild(s);const c=F.mount(s,id,{name:id});
 if(!c){bad.push(id);continue;} for(const t of [0.2,0.9,1.7,2.6]){c.time=t;c.draw();} bytes+=s.innerHTML.length; const nan=/NaN/.test(s.innerHTML); if(nan) bad.push(id+':NaN'); else ok++; c.stop(); s.remove(); }catch(e){bad.push(id+':'+e.message)} }
console.log('figures',F.list().length,'ok',ok,'bad',bad.length,bad.slice(0,10).join(' | '),'errs',errs.length,'avgSVGchars',Math.round(bytes/ok));
