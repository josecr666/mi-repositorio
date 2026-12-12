const $=id=>document.getElementById(id), tools=[
['Unir PDF','Combina varios archivos PDF en un único documento.',1,'layers','ff5849'],
['Dividir PDF','Separa cada página de tu PDF en un archivo independiente.',1,'scissors','9061ec'],
['Comprimir PDF','Reduce el tamaño de tu PDF ajustando la calidad.',2,'minimize-2','15b68a'],
['PDF a JPG','Convierte cada página de tu PDF en una imagen JPG.',3,'image','ff9c2f'],
['JPG a PDF','Crea un PDF a partir de imágenes JPG o PNG.',3,'images','3884f7'],
['Girar PDF','Rota todas las páginas de tu documento PDF.',4,'rotate-cw','ed598e'],
['Organizar PDF','Cambia el orden de las páginas de tu PDF.',1,'arrow-down-up','00aac0'],
['Eliminar páginas','Quita las páginas que ya no necesitas de tu PDF.',1,'trash-2','fc6450'],
['Marca de agua','Añade un texto semitransparente a cada página.',4,'stamp','8263ed'],
['Numerar páginas','Inserta números al pie de cada página.',4,'hash','3884f7'],
['Extraer páginas','Guarda las páginas seleccionadas en otro PDF.',1,'file-text','f6a02f'],
['PDF a PNG','Exporta las páginas como imágenes PNG.',3,'image','17b381']]
specs.forEach(([,name,d,c,icon],i)=>tools.push([name,d,c,icon,palette[i%palette.length]]))
let favorites=JSON.parse(localStorage.folio||'[]'), only=false,category=0
const cats=['Todas','Organizar','Optimizar','Convertir','Editar','Seguridad','IA']
filters.innerHTML=cats.map((c,i)=>'<button onclick="filterBy('+i+')">'+c+'</button>').join('')+'<label><img src=search.svg><input type=search id=q placeholder="Buscar herramienta..." aria-label=Buscar></label>'
function filterBy(i){category=i;render()}
function toggle(i){favorites=favorites.includes(i)?favorites.filter(n=>n!==i):favorites.concat(i);localStorage.folio=JSON.stringify(favorites);render()}
function home(f){only=f;q.value='';filterBy(0)}
brand.onclick=all.onclick=()=>home(false);fav.onclick=()=>home(true)
q.oninput=render
function render(){
all.className=only?'':'active';fav.className=only?'active':''
cats.forEach((_,i)=>filters.children[i].className=i===category?'active':'')
grid.innerHTML=''
const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
;[0,1,2,12,...tools.map((_,i)=>i).filter(i=>i>2&&i!==12)].forEach(i=>{let [name,d,c,icon,color]=tools[i];
let star=favorites.includes(i)
if(only&&!star||category&&category!==c||!clean(name+' '+d).includes(clean(q.value)))return
grid.innerHTML+='<article><button onclick="start('+i+')"><span class=art style="--c:#'+color+'"><i><img alt="" src='+icon+'.svg></i></span><strong>'+name+'</strong><small>'+d+'</small></button><button class="star '+(star?'on':'')+'" aria-label="Favorito '+name+'" aria-pressed="'+star+'" onclick="toggle('+i+')"><img src=star.svg></button></article>'
})
empty.hidden=!!grid.children.length;empty.textContent=only&&!favorites.length?'Pulsa la estrella de una herramienta para guardarla aquí.':'No hay resultados. Prueba otra búsqueda o categoría.'
}
render()
let list=[],mode,url,busy=false
$('close').onclick=()=>modal.close()
modal.oncancel=e=>{if(busy)e.preventDefault()}
function start(i){
mode=i;list=[];pick.multiple=i===0||i===4;pick.accept=i===4?'image/jpeg,image/png':'application/pdf'
$('title').textContent=run.textContent=tools[i][0];desc.textContent=tools[i][1]
opts.innerHTML=({2:'Se convertirá cada página en una imagen. Se perderán el texto seleccionable y los enlaces.<select id=val><option value="1.4">Calidad media</option><option value="1">Máxima reducción</option><option value="2">Alta calidad</option></select>',5:'Giro horario<select id=val><option>90</option><option>180</option><option>270</option></select>',8:'Texto de la marca<input id=val maxlength=60 placeholder="Confidencial">'})[i]||([6,7,10].includes(i)?(i===7?'Páginas que se eliminarán':i===6?'Nuevo orden de todas las páginas':'Páginas que se extraerán')+'<input id=val placeholder="Ej. 3, 1-2">':'')
configure();refresh();modal.showModal()
}
function add(arr){if(busy||!arr.length)return;list=pick.multiple?list.concat([...arr]):[arr[0]];pick.value='';refresh()}
pick.onchange=()=>add(pick.files)
drop.ondragover=e=>e.preventDefault()
drop.ondrop=e=>{e.preventDefault();add(e.dataTransfer.files)}
function refresh(){
if(visual())loadEditor();files.innerHTML=msg.innerHTML='';run.disabled=list.length<(mode===0||kind()==='compare'?2:1)
list.forEach((f,j)=>{
let row=document.createElement('span');row.append(document.createElement('b'));row.firstChild.textContent=f.name
for(let [k,icon,t] of [[-1,'arrow-up','Subir'],[1,'arrow-down','Bajar'],[0,'x','Quitar']]){
if(!list[j+k])continue
let btn=document.createElement('button');btn.innerHTML='<img src='+icon+'.svg alt='+t+'>'
btn.onclick=()=>{if(busy)return;let file=list.splice(j,1)[0];if(k)list.splice(j+k,0,file);refresh()}
row.append(btn)}
files.append(row)})
}
opts.oninput=()=>msg.innerHTML=''
const {PDFDocument, degrees}=PDFLib
async function processFiles(i,v){
let out=await PDFDocument.create(),zip=new JSZip(),bytes=await list[0].arrayBuffer()
if([2,3,11].includes(i)){
let lib=await import('./pdf.min.mjs');lib.GlobalWorkerOptions.workerSrc='./pdf.worker.min.mjs'
let doc=await lib.getDocument({data:bytes,isEvalSupported:false}).promise
try{
for(let n=1;n<=doc.numPages;n++){
let p=await doc.getPage(n),scale=i===2?+v:2,viewport=p.getViewport({scale}),canvas=document.createElement('canvas')
canvas.width=viewport.width;canvas.height=viewport.height
await p.render({canvasContext:canvas.getContext('2d'),viewport}).promise
let blob=await new Promise(r=>canvas.toBlob(r,i===11?'image/png':'image/jpeg',i===2?.64:.93))
if(i===2){let width=viewport.width/scale,height=viewport.height/scale;out.addPage([width,height]).drawImage(await out.embedJpg(await blob.arrayBuffer()),{width,height})}
else zip.file('pagina-'+n+(i===11?'.png':'.jpg'),blob)
}
}finally{await doc.destroy()}
}else if(i===4){
for(let f of list){let data=await f.arrayBuffer(),img=new Uint8Array(data)[0]===137?await out.embedPng(data):await out.embedJpg(data);out.addPage([img.width,img.height]).drawImage(img)}
}else{
for(let f of list){
let src=await PDFDocument.load(f===list[0]?bytes:await f.arrayBuffer()),ids=src.getPageIndices()
if(i===1){
for(let n of ids){let single=await PDFDocument.create();single.addPage((await single.copyPages(src,[n]))[0]);zip.file('pagina-'+(n+1)+'.pdf',await single.save())}
continue}
if([6,7,10].includes(i)){
let error='Indica páginas entre 1 y '+ids.length+', sin repetir y con rangos ascendentes.'
let nums=v.split(',').flatMap(s=>{
if(!/^\s*\d+(\s*-\s*\d+)?\s*$/.test(s))throw error
let [a,b=a]=s.split('-').map(Number)
if(a<1||b<a||b>ids.length)throw error
return Array.from({length:b-a+1},(_,j)=>a+j-1)})
if(new Set(nums).size!==nums.length||i===6&&nums.length!==ids.length||i===7&&nums.length===ids.length)throw error
ids=i===7?ids.filter(n=>!nums.includes(n)):nums
}
if([5,8,9].includes(i))out=src
else for(let p of await out.copyPages(src,ids))out.addPage(p)
}
if(i===8&&!v)throw 'Escribe el texto de la marca.'
out.getPages().forEach((p,j)=>{
let {width:w,height:h}=p.getSize()
if(i===5)p.setRotation(degrees((p.getRotation().angle+Number(v))%360))
if(i===8)p.drawText(v,{x:w*.12,y:h*.42,size:Math.min(54,w*.75/v.length),opacity:.24,rotate:degrees(22)})
if(i===9)p.drawText(String(j+1),{x:w/2-4,y:15,size:11})
})
}
if([1,3,11].includes(i))return [await zip.generateAsync({type:'blob'}),'zip']
return [new Blob([await out.save()],{type:'application/pdf'}),'pdf']
}
run.onclick=async()=>{
busy=true;run.disabled=$('close').disabled=pick.disabled=true;opts.inert=kind()!=='ocr';opts.querySelectorAll('select').forEach(e=>e.disabled=true);msg.textContent='Procesando…'
try{
let [blob,ext,note]=await (mode>=12?extra:processFiles)(mode,$('val')?.value||'')
if(url)URL.revokeObjectURL(url)
let a=document.createElement('a');a.href=url=URL.createObjectURL(blob);a.download='Folio-'+(kind()||tools[mode][0].replaceAll(' ','-'))+'.'+ext;a.textContent='Descargar '+ext.toUpperCase()+' ('+Math.ceil(blob.size/1024)+' KB)'
msg.textContent=note|| (mode===2&&blob.size>=list[0].size?'El original ya es más pequeño. ':'');msg.append(a)
}catch(e){msg.textContent=typeof e==='string'?e:'No se pudo procesar. Revisa el formato, la contraseña y los caracteres utilizados.';console.error(e)}
finally{opts.querySelectorAll('select').forEach(e=>e.disabled=false);busy=run.disabled=$('close').disabled=pick.disabled=opts.inert=false}
}
modal.addEventListener('close',()=>{
 if(modal.open)return
 generation++;paintId++
 source?.destroy();source=null;view=null;existing=[];changes=[]
 list=[];files.innerHTML=opts.innerHTML=msg.innerHTML=''
 if(url)URL.revokeObjectURL(url)
})
