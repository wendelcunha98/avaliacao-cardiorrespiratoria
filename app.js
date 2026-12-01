const defaultRows = [
  [5,94,6],[6,109,7],[7,126,8],[8,133,9],[9,152,9],
  [10,158,10],[11,162,11],[12,166,12],[13,165,13],[14,167,14]
];

const tbody = document.querySelector('#testTable tbody');
const resultsBody = document.querySelector('#resultsBody');

function addRow(values=[null,null,null]){
  const tr=document.createElement('tr');
  tr.innerHTML=`<td><input type="number" step="0.1" class="speed" value="${values[0]??''}"></td>
  <td><input type="number" class="hr" value="${values[1]??''}"></td>
  <td><input type="number" class="pse" value="${values[2]??''}"></td>`;
  tbody.appendChild(tr);
  tr.querySelectorAll('input').forEach(input=>input.addEventListener('input',update));
}

defaultRows.forEach(row=>addRow(row));

document.querySelector('#addRow').addEventListener('click',()=>{
  const rows=[...tbody.querySelectorAll('tr')];
  const last=rows.at(-1)?.querySelectorAll('input');
  const nextSpeed=(last?Number(last[0].value):0)+1;
  addRow([nextSpeed||null,null,null]); update();
});
document.querySelector('#removeRow').addEventListener('click',()=>{if(tbody.children.length>1){tbody.lastElementChild.remove();update();}});

document.querySelectorAll('#patientName,#patientAge,#patientSex,#patientWeight,#maxHrInput,#vo2Input,#continuousSpeed,#intervalLow,#intervalHigh,#useAgeFormula').forEach(el=>el.addEventListener('input',update));

const ageInput=document.querySelector('#patientAge');
const maxHrInput=document.querySelector('#maxHrInput');
const useAgeFormula=document.querySelector('#useAgeFormula');

function syncMaxHr(){
  if(useAgeFormula.classList.contains('active')){
    const age=Number(ageInput.value);
    maxHrInput.value=age>0 ? String(220-age) : '';
    maxHrInput.disabled=true;
  }else{
    maxHrInput.disabled=false;
  }
}

ageInput.addEventListener('input',syncMaxHr);
useAgeFormula.addEventListener('click',()=>{
  useAgeFormula.classList.toggle('active');
  useAgeFormula.setAttribute('aria-pressed',useAgeFormula.classList.contains('active')?'true':'false');
  syncMaxHr();
  update();
});
syncMaxHr();

function dataRows(){
  return [...tbody.querySelectorAll('tr')].map(tr=>{
    const v=tr.querySelector('.speed').value;
    const hr=tr.querySelector('.hr').value;
    const pse=tr.querySelector('.pse').value;
    return {speed:Number(v),hr:Number(hr),pse:Number(pse)};
  }).filter(r=>r.speed>0);
}

function fmtNumber(value, digits=1){return Number(value||0).toLocaleString('pt-BR',{minimumFractionDigits:digits,maximumFractionDigits:digits});}
function closest(rows,field,value){if(!rows.length)return null;return rows.reduce((a,b)=>Math.abs(a[field]-value)<=Math.abs(b[field]-value)?a:b);}

function update(){
  document.querySelector('#patientNameOut').textContent=document.querySelector('#patientName').value||'—';
  document.querySelector('#patientAgeOut').textContent=document.querySelector('#patientAge').value||'—';
  document.querySelector('#maxHrOut').textContent=document.querySelector('#maxHrInput').value||'—';

  const rows=dataRows().sort((a,b)=>a.speed-b.speed);
  resultsBody.innerHTML=rows.map(r=>`<tr><td>${r.speed||'—'} km/h</td><td>${r.hr||'—'}</td><td>${r.pse||'—'}</td></tr>`).join('');

  const maxRow=rows.length?rows.reduce((a,b)=>b.speed>a.speed?b:a):null;
  const mets=maxRow?.speed ? maxRow.speed/1.014492753 : 0;
  const calculatedVo2=mets*3.5;
  const vo2=Number(document.querySelector('#vo2Input').value)||calculatedVo2;
  document.querySelector('#metsFormula').textContent=`${fmtNumber(mets,2)} METs × 3,5`;
  document.querySelector('#vo2Out').textContent=fmtNumber(vo2,1);
  document.querySelector('#vo2Main').textContent=fmtNumber(vo2,1);

  const maxHr=Number(document.querySelector('#maxHrInput').value)||173;
  const peakHr=maxRow?.hr||0;
  const percent=maxHr?Math.min(100,peakHr/maxHr*100):0;
  document.querySelector('#percentOut').textContent=fmtNumber(percent,2)+'%';
  document.querySelector('#percentBar').style.width=percent+'%';

  const continuous=Number(document.querySelector('#continuousSpeed').value)||0;
  const low=Number(document.querySelector('#intervalLow').value)||0;
  const high=Number(document.querySelector('#intervalHigh').value)||0;
  const continuousRow=closest(rows,'speed',continuous);
  const lowRow=closest(rows,'speed',low);
  const highRow=closest(rows,'speed',high);

  document.querySelector('#continuousOut').textContent=fmtNumber(continuous,continuous%1?1:0);
  document.querySelector('#intervalLowOut').textContent=fmtNumber(low,low%1?1:0);
  document.querySelector('#intervalHighOut').textContent=fmtNumber(high,high%1?1:0);
  document.querySelector('#continuousHr').textContent=continuousRow?.hr||'—';
  document.querySelector('#continuousPse').textContent=continuousRow?.pse||'—';
  document.querySelector('#intervalLowHr').textContent=lowRow?.hr||'—';
  document.querySelector('#intervalLowPse').textContent=lowRow?.pse||'—';
  document.querySelector('#intervalHighHr').textContent=highRow?.hr||'—';
  document.querySelector('#intervalHighPse').textContent=highRow?.pse||'—';
  drawChart(rows,continuous,low,high);
}

function drawChart(rows,continuous,low,high){
  const canvas=document.querySelector('#fcChart');
  const ctx=canvas.getContext('2d');
  const w=canvas.width,h=canvas.height;
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);

  const pad={l:58,r:28,t:34,b:48};
  const plotW=w-pad.l-pad.r,plotH=h-pad.t-pad.b;
  let xMin=rows.length?Math.floor(Math.min(...rows.map(r=>r.speed))):5;
  let xMax=rows.length?Math.ceil(Math.max(...rows.map(r=>r.speed))):14;
  if(xMax===xMin)xMax=xMin+1;
  const yMin=60,yMax=180;
  const sx=v=>pad.l+(v-xMin)/(xMax-xMin)*plotW;
  const sy=v=>pad.t+(yMax-v)/(yMax-yMin)*plotH;

  ctx.strokeStyle='#cbd3df';ctx.lineWidth=1;ctx.font='16px Arial';ctx.fillStyle='#26364b';ctx.textAlign='center';
  for(let v=xMin;v<=xMax;v++){
    ctx.beginPath();ctx.moveTo(sx(v),pad.t);ctx.lineTo(sx(v),pad.t+plotH);ctx.stroke();
    ctx.fillText(v,sx(v),h-20);
  }
  ctx.textAlign='right';
  for(let v=60;v<=180;v+=20){ctx.beginPath();ctx.moveTo(pad.l,sy(v));ctx.lineTo(w-pad.r,sy(v));ctx.stroke();ctx.fillText(v,pad.l-10,sy(v)+5)}
  ctx.save();ctx.translate(17,h/2+20);ctx.rotate(-Math.PI/2);ctx.textAlign='center';ctx.font='bold 17px Arial';ctx.fillStyle='#26364b';ctx.fillText('FC (bpm)',0,0);ctx.restore();
  ctx.font='16px Arial';ctx.fillStyle='#26364b';ctx.textAlign='center';ctx.fillText('Velocidade (km/h)',pad.l+plotW/2,h-2);

  if(rows.length){
    ctx.beginPath();ctx.strokeStyle='#18365d';ctx.lineWidth=4;
    rows.forEach((r,i)=>i?ctx.lineTo(sx(r.speed),sy(r.hr)):ctx.moveTo(sx(r.speed),sy(r.hr)));ctx.stroke();
    ctx.fillStyle='#18365d';
    rows.forEach(r=>{ctx.beginPath();ctx.arc(sx(r.speed),sy(r.hr),6,0,Math.PI*2);ctx.fill();ctx.fillStyle='#1b2b43';ctx.font='bold 14px Arial';ctx.textAlign='center';ctx.fillText(r.hr,sx(r.speed),sy(r.hr)-12);ctx.fillStyle='#18365d'});
  }

  [continuous,low,high].filter((v,i,a)=>v&&a.indexOf(v)===i).forEach(v=>{
    const r=closest(rows,'speed',v);if(!r)return;
    ctx.save();ctx.setLineDash([7,5]);ctx.strokeStyle='#3c73a5';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(sx(r.speed),sy(r.hr));ctx.lineTo(sx(r.speed),pad.t+plotH);ctx.stroke();ctx.restore();
    ctx.fillStyle='#18365d';ctx.fillRect(sx(r.speed)-30,pad.t+plotH-35,60,28);ctx.fillStyle='#fff';ctx.font='bold 15px Arial';ctx.textAlign='center';ctx.fillText(v+' km/h',sx(r.speed),pad.t+plotH-16);
  });
}

document.querySelector('#downloadBtn').addEventListener('click',async()=>{
  const button=document.querySelector('#downloadBtn');
  const report=document.querySelector('#report');
  button.textContent='Gerando imagem...';
  button.disabled=true;

  try{
    if(typeof html2canvas!=='function') throw new Error('Biblioteca de exportação não carregada');
    const rendered=await html2canvas(report,{scale:2,useCORS:true,backgroundColor:'#ffffff',width:1120,height:790,windowWidth:1120,windowHeight:790});
    const patientName=(document.querySelector('#patientName').value||'paciente').trim().replace(/[^a-z0-9-_]+/gi,'-');
    const filename=`avaliacao-cardiorrespiratoria-${patientName}.png`;
    const pngData=rendered.toDataURL('image/png',1);
    const link=document.createElement('a');
    link.download=filename;
    link.href=pngData;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }catch(error){
    alert('Não foi possível gerar a imagem. Verifique sua conexão e tente novamente.');
    console.error(error);
  }finally{
    button.textContent='Baixar imagem PNG';
    button.disabled=false;
  }
});

function fitReport(){
  const preview=document.querySelector('.preview-area');
  const report=document.querySelector('#report');
  if(preview&&report){
    report.style.transform='none';
    report.style.margin='auto';
  }
}

window.addEventListener('resize',fitReport);
window.requestAnimationFrame(fitReport);
update();