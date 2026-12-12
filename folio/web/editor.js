let existing=[],view,source,changes=[],pageNo=1,generation=0,paintId=0
function initEditor(k){
opts.innerHTML='<div class=bar><button id=prev>←</button><span id=counter></span><button id=next>→</button><button id=undo>Deshacer</button></div>'+
(k==='edit'?select('action','Insertar',{text:'Texto',highlight:'Resaltado',image:'Imagen'})+'<input id=content placeholder="Escribe el texto"><input type=file id=picture accept="image/jpeg,image/png" hidden>':k==='form'?select('action','Tipo de campo',{field:'Texto',check:'Casilla'}):'')+
'<small>'+(k==='sign'?'Dibuja sobre la página.':k==='edit'?'Toca para añadir texto o arrastra para definir el área.':'Arrastra para seleccionar un área.')+'</small><canvas id=surface></canvas>'
prev.onclick=()=>showPage(pageNo-1);next.onclick=()=>showPage(pageNo+1)
undo.onclick=()=>{changes.pop();draw()}
if(k==='edit')action.onchange=()=>{content.hidden=action.value!=='text';picture.hidden=action.value!=='image'}
let canvas=$('surface'),current
function pos(e){let r=canvas.getBoundingClientRect();return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]}
canvas.onpointerdown=e=>{
if(!view||current)return
e.preventDefault()
let type=$('action')?.value||k,[x,y]=pos(e)
if(type==='text'&&!content.value||type==='image'&&!picture.files[0]){msg.textContent='Primero elige una imagen o escribe el texto.';return}
msg.innerHTML=''
canvas.setPointerCapture(e.pointerId)
current={type,x,y,a:x,b:y,path:[[x,y]],n:pageNo,text:$('content')?.value,file:$('picture')?.files[0]}
changes.push(current);draw()
}
canvas.onpointermove=e=>{if(!current)return;let [a,b]=pos(e).map(v=>Math.min(1,Math.max(0,v)));Object.assign(current,{a,b});current.path.push([a,b]);draw()}
canvas.onpointerup=canvas.onpointercancel=()=>{if(current&&!['text','sign'].includes(current.type)&&Math.min(Math.abs(current.x-current.a),Math.abs(current.y-current.b))<.004)changes.pop();current=null;draw()}
}
async function loadEditor(){
let token=++generation
existing.forEach(e=>e.input.parentElement.remove());existing=[];changes=[];view=null;source?.destroy();source=null
$('surface').hidden=true
if(!list.length)return
try{
let d=await openPDF(list[0])
if(token!==generation)return d.destroy()
source=d;await showPage(1)
if(kind()==='form'&&token===generation){
 let file=await PDFDocument.load(await list[0].arrayBuffer())
 if(token!==generation)return
 for(let field of file.getForm().getFields()){
  let check=field instanceof PDFLib.PDFCheckBox
  if(field.isReadOnly()||!(check||field instanceof PDFLib.PDFTextField))continue
  let label=document.createElement('label'),input=document.createElement('input')
  label.textContent=field.getName()
  if(check){input.type='checkbox';input.checked=field.isChecked()}
  else{input.value=field.getText()||'';if(field.getMaxLength())input.maxLength=field.getMaxLength()}
  label.append(input);opts.append(label)
  existing.push({name:field.getName(),input,check})
 }
}
}catch{msg.textContent='No se pudo visualizar el documento.'}
}
async function showPage(n){
if(!source||n<1||n>source.numPages)return
let id=++paintId
view=null
let c=await renderPage(source,n)
if(id!==paintId||!visual())return
view=c;pageNo=n;counter.textContent=n+' / '+source.numPages
prev.disabled=n===1;next.disabled=n===source.numPages
surface.hidden=false;draw()
}
function rectOf(s,w,h){return [Math.min(s.x,s.a)*w,Math.min(s.y,s.b)*h,Math.abs(s.a-s.x)*w,Math.abs(s.b-s.y)*h]}
function paint(ctx,s,w,h){
let r=rectOf(s,w,h)
ctx.fillStyle=s.type==='redact'?'black':s.type==='highlight'?'#ffdf0077':'#217dff44'
if(s.type==='sign'){
ctx.strokeStyle='#152860';ctx.lineWidth=w*.003;ctx.lineCap='round';ctx.beginPath()
for(let [x,y] of s.path)ctx.lineTo(x*w,y*h)
ctx.stroke()
}else if(s.type==='text'){
ctx.fillStyle='#111';ctx.font=w*.024+'px Helvetica, Arial';ctx.fillText(s.text,s.x*w,s.y*h)
}else if(s.img)ctx.drawImage(s.img,...r)
else ctx.fillRect(...r)
}
function draw(){
if(!view)return
let c=$('surface'),ctx=c.getContext('2d')
c.width=view.width;c.height=view.height;ctx.drawImage(view,0,0)
for(let s of changes.filter(s=>s.n===pageNo)){
if(s.type==='image'&&!s.img&&!s.loading){s.loading=true;createImageBitmap(s.file).then(img=>{s.img=img;draw()})}
paint(ctx,s,c.width,c.height)
}
msg.innerHTML=''
}
async function saveEditor(out){
if(!source||(!changes.length&&!existing.length))throw 'Añade un cambio en la vista previa.'
let d=await PDFDocument.load(await list[0].arrayBuffer())
if(kind()==='form')for(let {name,input,check} of existing){
 let field=d.getForm().getField(name)
 if(check)input.checked?field.check():field.uncheck()
 else field.setText(input.value)
}
if(kind()==='redact'){
for(let n=1;n<=source.numPages;n++){
let c=await renderPage(source,n,3),b=(await source.getPage(n)).getViewport({scale:1})
for(let s of changes.filter(s=>s.n===n))paint(c.getContext('2d'),s,c.width,c.height)
await addCanvas(out,c,b.width,b.height)
}
d=out
}else for(let [j,s] of changes.entries()){
let p=d.getPage(s.n-1),{x:ox,y:oy,width:w,height:h}=p.getCropBox()
if(p.getRotation().angle%360)throw 'Para editar esta página girada, aplica primero Comprimir PDF para fijar el giro.'
let [left,top,width,height]=rectOf(s,w,h),x=ox+left,y=oy+h-top-height
let box={x,y,width,height}
switch(s.type){
case 'sign':
s.path.slice(1).forEach(([a,b],t)=>p.drawLine({start:{x:ox+s.path[t][0]*w,y:oy+h-s.path[t][1]*h},end:{x:ox+a*w,y:oy+h-b*h},thickness:w*.003,color:PDFLib.rgb(.08,.15,.38)}));break
case 'text':p.drawText(s.text,{x:ox+s.x*w,y:oy+h-s.y*h,size:w*.024});break
case 'image':p.drawImage(await d.embedPng((await photo(s.file)).toDataURL()),box);break
case 'highlight':p.drawRectangle({...box,color:PDFLib.rgb(1,.87,0),opacity:.44});break
case 'crop':p.setCropBox(x,y,width,height);break
default:
let form=d.getForm(),name='Campo_'+Date.now()+'_'+j
let field=s.type==='field'?form.createTextField(name):form.createCheckBox(name)
field.addToPage(p,box)
}
}
return [new Blob([await d.save()]),'pdf']
}
async function htmlPDF(out,file){
let t=document.createElement('template');t.innerHTML=await file.text()
t.content.querySelectorAll('script,style,iframe,object,noscript').forEach(n=>n.remove())
let c,ctx,y
function page(){c=document.createElement('canvas');c.width=1190;c.height=1684;ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#182136';y=90}
page()
async function walk(node,size=24){
if(node.nodeType===3){
let line=''
for(let word of node.textContent.trim().split(/\s+/)){
ctx.font=(size>24?'bold ':'')+size+'px sans-serif'
if(ctx.measureText(line+word).width>1030){ctx.fillText(line,80,y);y+=size*1.4;line=''}
if(y>1580){await addCanvas(out,c);page();ctx.font=size+'px sans-serif'}
line+=word+' '
}
if(line.trim()){ctx.fillText(line,80,y,1030);y+=size*1.5}
}else for(let child of node.childNodes)await walk(child,({H1:46,H2:38,H3:32})[child.nodeName]||size)
}
await walk(t.content);await addCanvas(out,c)
}
