const specs=[
['ocr','OCR PDF','Reconoce texto en escaneos y fotos. Guarda un PDF con texto seleccionable o un TXT.',2,'scan-text'],
['word','PDF a Word','Extrae el texto editable por páginas en un DOCX.',3,'file-text','docx'],
['slides','PDF a PowerPoint','Crea una diapositiva por página como imagen.',3,'presentation','pptx'],
['sheet','PDF a Excel','Extrae tablas o líneas de texto en hojas de cálculo.',3,'table','xlsx'],
['docx','Word a PDF','Convierte un documento DOCX a PDF.',3,'file-text','pdf'],
['pptx','PowerPoint a PDF','Guarda tu presentación PPTX en PDF.',3,'presentation','pdf'],
['xlsx','Excel a PDF','Convierte un libro XLSX en PDF.',3,'table','pdf'],
['edit','Editar PDF','Añade texto, imágenes y resaltados sobre la página.',4,'pen-line'],
['sign','Firmar PDF','Dibuja una firma visual. No incluye certificado digital.',5,'signature'],
['html','HTML a PDF','Convierte texto y formato básico de un archivo HTML sin recursos externos.',3,'file-code'],
['unlock','Desbloquear PDF','Retira el cifrado con la contraseña del documento.',5,'lock-open','pdf'],
['lock','Proteger PDF','Cifra tu PDF con contraseña AES de 256 bits.',5,'lock','pdf'],
['archive','PDF a PDF/A','Convierte a PDF/A-2b para archivo. Verifica la conformidad antes de archivar.',3,'archive','pdf'],
['repair','Reparar PDF','Intenta reconstruir la estructura de un archivo dañado.',2,'wrench','pdf'],
['scan','Escanear a PDF','Usa la cámara o importa fotos y mejora el contraste.',3,'scan-line'],
['compare','Comparar PDF','Destaca en rojo los cambios visuales entre dos PDF.',5,'columns-2'],
['redact','Censurar PDF','Oculta áreas y reconstruye el PDF como imágenes sin texto subyacente.',5,'eraser'],
['crop','Recortar PDF','Selecciona el área visible de una página. El contenido exterior se conserva.',4,'crop'],
['form','Formularios PDF','Rellena campos de texto y casillas o añade otros nuevos.',4,'form'],
['summary','Resumir PDF','Selecciona las frases más representativas por similitud de texto (TF-IDF).',6,'wand-sparkles','pdf'],
['translate','Traducir PDF','Traduce el texto entre español e inglés. Revisa el resultado antes de usarlo.',6,'languages','pdf'],
['md','PDF a Markdown','Exporta texto y detecta títulos por su tamaño.',3,'heading','md'],
['flow','Flujos de trabajo','Combina giro, marca de agua y numeración. Guarda tu configuración.',4,'workflow']]
const palette=['ff5849','3282ec','ff8836','13a574','4285df','ef6646','19a56c','845fe6','197bb6','fa913f','15ad94','4571e5']
const spec=i=>specs[i-12]||[]
const kind=()=>spec(mode)[0]
const visual=()=>['edit','sign','redact','crop','form'].includes(kind())
function select(id,label,items){
return '<label>'+label+'<select id="'+id+'">'+Object.entries(items).map(([v,s])=>'<option value="'+v+'">'+s+'</option>').join('')+'</select></label>'
}
function configure(){
let [k,,,,,remote]=spec(mode)
$('privacy').textContent=(remote&&!(window.renderFree&&k==='translate'))?'Al pulsar el botón de conversión se enviará el archivo al servidor privado de Folio. Límite de '+(window.renderFree?10:50)+' MB. Los archivos temporales se eliminan al terminar.':'El archivo se procesa en este navegador.'
if(!k)return
pick.multiple=['compare','scan','ocr'].includes(k)
pick.accept=({scan:'image/*',ocr:'application/pdf,image/jpeg,image/png',docx:'.docx',xlsx:'.xlsx',pptx:'.pptx',html:'.html,.htm'})[k]||'application/pdf'
opts.innerHTML=({
ocr:select('val','Idioma del documento',{spa:'Español','spa+eng':'Español e inglés',eng:'Inglés',fra:'Francés',por:'Portugués',ita:'Italiano',deu:'Alemán'})+select('output','Resultado',{pdf:'PDF con búsqueda',txt:'Texto plano'} )+select('layout','Distribución',{3:'Automática',6:'Un bloque de texto',11:'Texto disperso'})+'<button id=cancelOCR hidden>Cancelar reconocimiento</button>',
scan:'<label class=camera>Abrir cámara<input type=file accept="image/*" capture=environment hidden onchange="add(this.files);this.value=\'\'"></label>'+select('val','Filtro',{contrast:'Contraste alto',gray:'Escala de grises',color:'Color original'}),
lock:'Nueva contraseña<input type=password autocomplete=new-password id=val>',
unlock:'Contraseña actual<input type=password autocomplete=off id=val>',
summary:select('val','Longitud',{3:'3 frases',5:'5 frases',10:'10 frases'}),
translate:select('val','Dirección',{en:'Español → Inglés',es:'Inglés → Español'}),
flow:select('val','Giro horario',{0:'Sin giro',90:'90°',180:'180°',270:'270°'})+'<input id=mark placeholder="Marca de agua opcional" maxlength=50><label><input type=checkbox checked id=num>Numerar páginas</label>'
})[k]||''
if(k==='flow'&&localStorage.workflow){let [v,m,n]=JSON.parse(localStorage.workflow);val.value=v;mark.value=m;num.checked=n}
if(visual())initEditor(k)
}
async function openPDF(file){
const lib=await import('./pdf.min.mjs')
lib.GlobalWorkerOptions.workerSrc='./pdf.worker.min.mjs'
return lib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise
}
async function renderPage(doc,n,scale=2){
let page=await doc.getPage(n),base=page.getViewport({scale:1})
scale=Math.min(scale,Math.sqrt(13000000/base.width/base.height))
let viewport=page.getViewport({scale}),canvas=document.createElement('canvas')
canvas.width=viewport.width;canvas.height=viewport.height
await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise
page.cleanup()
return canvas
}
async function photo(file,filter='color'){
let img=await createImageBitmap(file),c=document.createElement('canvas'),ctx=c.getContext('2d')
let scale=Math.min(1,4000/Math.max(img.width,img.height))
c.width=img.width*scale;c.height=img.height*scale
ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height)
ctx.filter=filter==='contrast'?'grayscale(1) contrast(1.45) brightness(1.1)':filter==='gray'?'grayscale(1)':'none'
ctx.drawImage(img,0,0,c.width,c.height);img.close()
return c
}
async function addCanvas(out,c,w=c.width*.5,h=c.height*.5){
const image=await out.embedJpg(c.toDataURL('image/jpeg',.95))
out.addPage([w,h]).drawImage(image,{width:w,height:h})
}
async function ocr(out,v){
let worker,stop=false,status='Preparando el reconocimiento',texts=[],conf=[]
let cancel=$('cancelOCR');cancel.hidden=false
cancel.onclick=()=>{stop=true;msg.textContent='Cancelando al terminar esta página…'}
try{
msg.textContent='Cargando modelo de idioma…'
worker=await Tesseract.createWorker(v,1,{workerPath:location.origin+'/worker.min.js',corePath:location.origin,langPath:location.origin,logger:m=>{if(!stop&&m.status==='recognizing text')msg.textContent=status+' · '+Math.round(m.progress*100)+' %'}})
await worker.setParameters({tessedit_pageseg_mode:$('layout').value,user_defined_dpi:'300',preserve_interword_spaces:'1'})
for(let file of list){
let doc=/\.pdf$/i.test(file.name)||file.type==='application/pdf'?await openPDF(file):null
try{
for(let n=1;n<=(doc?.numPages||1);n++){
if(stop)throw 'OCR cancelado.'
status=file.name+' · Página '+n+' de '+(doc?.numPages||1)
msg.textContent=status
let c=doc?await renderPage(doc,n,300/72):await photo(file)
let {data}=await worker.recognize(c,{rotateAuto:true},{text:true,pdf:$('output').value==='pdf'})
if(stop)throw 'OCR cancelado.'
texts.push(data.text);conf.push(data.confidence)
if(data.pdf){
let pageDoc=await PDFDocument.load(data.pdf)
let [p]=await out.copyPages(pageDoc,[0])
if(doc){
let b=(await doc.getPage(n)).getViewport({scale:1})
p.scale(b.width/p.getWidth(),b.height/p.getHeight())
}
out.addPage(p)
}
c.width=0
}
}finally{await doc?.destroy()}
}
if(!texts.join('').trim())throw 'No se detectó texto. Prueba otro idioma o distribución.'
const note='Confianza media estimada del OCR: '+Math.round(conf.reduce((a,b)=>a+b,0)/conf.length)+' %. Revisa nombres y cifras. '
return $('output').value==='txt'?[new Blob([texts.join('\n\n')]),'txt',note]:[new Blob([await out.save()]),'pdf',note]
}finally{cancel.hidden=true;await worker?.terminate()}
}
async function extra(i,v){
const [k,,,,,ext]=spec(i),out=await PDFDocument.create()
if(window.renderFree&&k==='translate'){
 if(!window.Translator)throw 'La traducción necesita un navegador con traducción integrada como Chrome de escritorio.'
 const tr=await Translator.create({sourceLanguage:v==='en'?'es':'en',targetLanguage:v})
 const pdf=await openPDF(list[0])
 try{
 for(let n=1;n<=pdf.numPages;n++){
 let text=(await (await pdf.getPage(n)).getTextContent()).items.map(item=>item.str).join(' ').trim()
 if(!text)throw 'Aplica OCR antes de traducir.'
 let el=document.createElement('p')
 el.textContent=await tr.translate(text)
 await htmlPDF(out,new Blob([el.outerHTML]))
 }
 }finally{tr.destroy();await pdf.destroy()}
 return [new Blob([await out.save()]),'pdf']
}
if(ext){
if(list[0].size>(window.renderFree?10:50)*1024**2)throw 'El límite es de '+(window.renderFree?10:50)+' MB.'
if(k==='lock'&&!v)throw 'Escribe una contraseña.'
let res=await fetch('/convert',{method:'POST',headers:{'X-Folio':'1'},body:new Blob([JSON.stringify([k,v])+'\n',list[0]])})
if(res.status===429)throw 'Hay una conversión en curso. Espera a que termine.'
if(!res.ok)throw res.status===422?await res.text():'El servidor no está disponible o el archivo es demasiado grande.'
return [await res.blob(),ext]
}
if(k==='html')await htmlPDF(out,list[0])
if(k==='ocr')return ocr(out,v)
if(visual())return saveEditor(out)
if(k==='scan')for(let file of list)await addCanvas(out,await photo(file,v))
if(k==='flow'){
let d=await PDFDocument.load(await list[0].arrayBuffer()),m=mark.value,n=num.checked
localStorage.workflow=JSON.stringify([v,m,n])
d.getPages().forEach((p,j)=>{
let {width:w,height:h}=p.getSize()
p.setRotation(degrees((p.getRotation().angle+Number(v))%360))
if(m)p.drawText(m,{x:w*.1,y:h*.5,size:Math.min(48,w*.8/m.length),opacity:.25})
if(n)p.drawText(String(j+1),{x:w/2,y:14,size:12})
})
return [new Blob([await d.save()]),'pdf']
}
if(k==='compare'){
if(list.length!==2)throw 'Selecciona exactamente dos PDF.'
let a=await openPDF(list[0]),b=await openPDF(list[1])
try{
for(let j=1;j<=Math.max(a.numPages,b.numPages);j++){
let x=j<=a.numPages?await renderPage(a,j,1.5):null,y=j<=b.numPages?await renderPage(b,j,1.5):null
let c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true})
c.width=Math.max(x?.width||0,y?.width||0);c.height=Math.max(x?.height||0,y?.height||0)
function pixels(img){ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);if(img)ctx.drawImage(img,0,0);return ctx.getImageData(0,0,c.width,c.height)}
let first=pixels(x).data,image=pixels(y),second=image.data
for(let t=0;t<second.length;t+=4)if(!x||!y||[0,1,2].some(z=>Math.abs(first[t+z]-second[t+z])>36)){
second[t]=240;second[t+1]=second[t+2]=Math.min(first[t],second[t])*.73}
ctx.putImageData(image,0,0);await addCanvas(out,c)
}
}finally{await a.destroy();await b.destroy()}
}
return [new Blob([await out.save()]),'pdf']
}
