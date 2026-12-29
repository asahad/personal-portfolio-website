"use strict";
const $=id=>document.getElementById(id), N=224, G=28, D=32;
let manifest=[], session, current, currentSample, latest=0, testScores=[], activeScore=null, activeMeta=null;
const banks=new Map();
function say(t){$("status").textContent=t;}
function context(id){return $(id).getContext("2d",{willReadFrequently:true});}
function loadImage(src){return new Promise((resolve,reject)=>{let i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error("Image could not be loaded"));i.src=src;});}
async function fetchChecked(url){let r=await fetch(url);if(!r.ok)throw Error("Missing "+url+" ("+r.status+")");return r;}
async function bankFor(cat){
 if(!banks.has(cat)){
  const [meta,binary]=await Promise.all([(await fetchChecked("models/"+cat+".json")).json(),(await fetchChecked("models/"+cat+".bin")).arrayBuffer()]);
  const bank=new Float32Array(binary);
  if(bank.length!==meta.bank_size*D)throw Error("Reference bank dimensions do not match");
  banks.set(cat,{meta,bank});
 }
 return banks.get(cat);
}
function reset(){
 activeScore=null;activeMeta=null;$("policy").hidden=true;
 $("verdict").textContent="Not inspected";$("verdict").className="";
 $("score").textContent="—";$("runtime").textContent="—";$("threshold").textContent="Threshold —";$("truth").textContent="—";
 context("heatmap").clearRect(0,0,N,N);
}
async function chooseSample(){
 const item=manifest[Number($("sample").value)];
 if(!item)return;
 currentSample=item; $("upload").value="";
 current=await loadImage(item.image);
 context("original").drawImage(current,0,0,N,N);
 context("mask").drawImage(await loadImage(item.mask),0,0,N,N);
 reset();say("Held-out sample loaded. Click Inspect image.");
}
async function populate(){
 const select=$("sample");select.replaceChildren();
 manifest.forEach((x,i)=>{if(x.category!==$("category").value)return;const o=document.createElement("option");o.value=i;o.textContent=x.kind.replaceAll("-"," ");select.appendChild(o);});
 await chooseSample();
}
function distances(embedding,bank){
 const count=G*G,n=bank.length/D, scores=new Float32Array(count);
 for(let p=0;p<count;p++){
  let top=-Infinity,ix=p*D;
  for(let j=0;j<n;j++){
   let dot=0,base=j*D;
   for(let d=0;d<D;d++)dot+=embedding[ix+d]*bank[base+d];
   if(dot>top)top=dot;
  }
  scores[p]=Math.sqrt(Math.max(0,2-2*top));
 }
 return scores;
}
function drawHeat(scores,meta) {
 const ctx=context("heatmap");ctx.drawImage(current,0,0,N,N);
 const pixels=ctx.getImageData(0,0,N,N), d=pixels.data;
 const range=Math.max(meta.heatmap_max,.0001);
 let stops=[[17,40,73],[14,148,173],[244,211,94],[209,49,35]];
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  let gy=Math.min(G-1,Math.floor(y*G/N)),gx=Math.min(G-1,Math.floor(x*G/N));
  let v=Math.min(1,scores[gy*G+gx]/range);
  let n=Math.min(2,Math.floor(v*3)),f=v*3-n;
  let alpha=.18+.67*v, i=(y*N+x)*4;
  for(let c=0;c<3;c++){let val=stops[n][c]*(1-f)+stops[n+1][c]*f;d[i+c]=Math.round((1-alpha)*d[i+c]+alpha*val);}
 }
 ctx.putImageData(pixels,0,0);
}
async function run(){
 if(!current||!session)return;
 const generation=++latest;
 $("run").disabled=true;say("Running neural encoder and patch retrieval…");
 try{
  const {meta,bank}=await bankFor($("category").value);
  const pix=context("original").getImageData(0,0,N,N).data, a=new Float32Array(3*N*N),means=[.485,.456,.406],std=[.229,.224,.225];
  for(let c=0;c<3;c++)for(let i=0;i<N*N;i++)a[c*N*N+i]=(pix[i*4+c]/255-means[c])/std[c];
  const t=performance.now(), out=await session.run({image:new ort.Tensor("float32",a,[1,3,N,N])});
  const patches=out.patches.data, scores=distances(patches,bank);
  const sorted=Array.from(scores).sort((a,b)=>b-a), k=Math.ceil(sorted.length*.01), score=sorted.slice(0,k).reduce((a,b)=>a+b,0)/k;
  if(generation!==latest)return;
  const defect=score>meta.threshold;
  $("verdict").textContent=defect?"Review required":"Within normal range";$("verdict").className=defect?"defect":"normal";
  $("score").textContent=score.toFixed(4);$("threshold").textContent="Threshold "+meta.threshold.toFixed(4);
  $("runtime").textContent=Math.round(performance.now()-t)+" ms";
  $("truth").textContent=currentSample?"Known test label: "+(currentSample.label?"defective":"normal"):"No ground truth for uploaded image";
  drawHeat(scores,meta);activeScore=score;activeMeta=meta;showPolicy();say("Inspection complete. Images stay on this device.");
 }catch(e){say("Inspection failed: "+e.message);}finally{$("run").disabled=false;}
}
async function init(){
 $("run").disabled=true;
 manifest=await(await fetchChecked("samples/manifest.json")).json();
 await populate();
 const metrics=await(await fetchChecked("metrics.json")).json();
 testScores=await(await fetchChecked("test_scores.json")).json();
 Object.entries(metrics.category_results).forEach(([cat,m])=>{
  const p=m.patch_2048, row=document.createElement("tr");
  [cat.toUpperCase(),m.test_normal+m.test_defects,m.global_baseline.ap.toFixed(3),p.ap.toFixed(3),p.auroc.toFixed(3),(p.false_alarm_rate*100).toFixed(1)+"%",(p.recall*100).toFixed(1)+"%"].forEach(v=>{let td=document.createElement("td");td.textContent=v;row.appendChild(td);});
  $("metrics").querySelector("tbody").appendChild(row);
 });
 if(!window.ort)throw Error("ONNX Runtime could not load");
 ort.env.wasm.numThreads=1;
 ort.env.wasm.wasmPaths=new URL("vendor/",window.location.href).href;
 session=await ort.InferenceSession.create("models/encoder.onnx",{executionProviders:["wasm"]});
 $("run").disabled=false;say("Ready. Choose a test sample or upload a matching board image.");
}
function showPolicy(){
 const slider=$("cutoff"),tail=testScores.filter(x=>x.category===activeMeta.category);
 slider.min=Math.max(0,Math.min(...tail.map(x=>x.score),activeMeta.threshold)-.02);
 slider.max=Math.max(...tail.map(x=>x.score),activeMeta.threshold)+.02;
 slider.value=activeMeta.threshold;$("policy").hidden=false;updatePolicy(false);
}
function updatePolicy(adjusted=true){
 if(activeScore===null||!activeMeta)return;
 const value=adjusted?Number($("cutoff").value):activeMeta.threshold;
 const pts=testScores.filter(x=>x.category===activeMeta.category);
 let tp=0,fp=0,tn=0,fn=0;
 for(const x of pts){if(x.label){if(x.score>value)tp++;else fn++;}else{if(x.score>value)fp++;else tn++;}}
 const defect=activeScore>value;
 $("verdict").textContent=defect?"Review required":"Within normal range";$("verdict").className=defect?"defect":"normal";
 $("threshold").textContent=(adjusted?"Exploration threshold ":"Calibrated threshold ")+value.toFixed(4);
 $("cutoffValue").textContent=value.toFixed(4);
 $("policyStats").textContent="Test set: "+tp+" of "+(tp+fn)+" defects flagged ("+(100*tp/(tp+fn)).toFixed(1)+"% recall). "+fp+" of "+(fp+tn)+" normal boards flagged ("+(100*fp/(fp+tn)).toFixed(1)+"% false alarms).";
}
$("cutoff").addEventListener("input",()=>updatePolicy());
$("resetCutoff").addEventListener("click",()=>{if(activeMeta){$("cutoff").value=activeMeta.threshold;updatePolicy(false);}});
$("category").addEventListener("change",()=>{latest++;populate().catch(e=>say(e.message));});
$("sample").addEventListener("change",()=>{latest++;chooseSample().catch(e=>say(e.message));});
$("upload").addEventListener("change",async e=>{
 const f=e.target.files[0];if(!f)return;if(f.size>15*1024*1024){say("Please choose an image under 15 MB.");return;}
 const url=URL.createObjectURL(f);try{latest++;current=await loadImage(url);currentSample=null;context("original").drawImage(current,0,0,N,N);context("mask").clearRect(0,0,N,N);reset();say("Upload loaded. Click Inspect image.");}catch(err){say(err.message);}finally{URL.revokeObjectURL(url);}
});
$("run").addEventListener("click",run);
init().catch(e=>say("Demo initialization failed: "+e.message));
