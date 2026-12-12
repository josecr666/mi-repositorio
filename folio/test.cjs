const {chromium}=require('playwright')
;(async()=>{
let b=await chromium.launch({executablePath:'/usr/bin/chromium'})
try{
let p=await b.newPage()
p.on('pageerror',console.error);p.on('console',m=>{if(['error','log'].includes(m.type()))console.log(m.text())})
await p.goto('http://localhost:3000')
await p.evaluate(async()=>{
let d=await PDFDocument.create();d.addPage().drawText('Este documento es importante. El pago vence el lunes. Hola mundo.');d.addPage().drawText('Otra página.')
let f=new File([await d.save()],'a.pdf'),map={},c=document.createElement('canvas')
c.width=1900;c.height=800;let ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,1900,800);ctx.font='58px Arial';ctx.fillStyle='black'
ctx.fillText('Información de España. Año 2026. Factura 1842.',90,160);ctx.fillText('El próximo miércoles habrá una reunión.',90,270)
let scan=await PDFDocument.create();await addCanvas(scan,c,570,240);await addCanvas(scan,c,570,240)
let s=new File([await scan.save()],'scan.pdf')
for(let i=12;i<tools.length;i++){
console.log("start",i);start(i);let k=kind()
try{
add(k==='ocr'?[s]:k==='scan'?[new File([await new Promise(r=>c.toBlob(r))],'a.png')]:k==='compare'?[f,f]:k==='html'?[new File(['<h1>Hola</h1>Texto'],'x.html')]:[map[k]||f])
if(['lock','unlock'].includes(k))$('val').value='Hola123'
if(visual()){
for(let t=0;t<50&&!view;t++)await new Promise(r=>setTimeout(r,50))
if(!view)throw Error('canvas')
changes.push({x:.1,y:.1,a:.5,b:.3,n:1,path:[[.1,.1],[.5,.3]],type:({edit:'text',form:'field'})[k]||k,text:'Prueba'})
}
await run.onclick()
if(!msg.querySelector('a'))throw Error(msg.innerText)
let blob=await (await fetch(url)).blob()
let ext=msg.querySelector('a').download.split('.').pop()
if(ext!=='pdf')map[ext]=new File([blob],'test.'+ext)
else if(k==='lock')map.unlock=new File([blob],'lock.pdf')
else {
let pdf=await openPDF(blob)
if(k==='ocr'||k==='translate')console.log(k,JSON.stringify((await (await pdf.getPage(1)).getTextContent()).items.map(x=>x.str).join(' ')),pdf.numPages)
await pdf.destroy()
}
console.log(k,blob.size)
}catch(e){console.log('FAIL',k,String(e))}
modal.close()
}
start(22);add([map.unlock]);$('val').value='Hola123';await run.onclick();console.log('unlock password',msg.innerText)
})
}finally{await b.close()}
})()
