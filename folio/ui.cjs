const {chromium}=require('playwright'),assert=require('node:assert/strict'),{PDFDocument}=require('pdf-lib')
;(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium'})
try{
const p=await b.newPage()
p.on('pageerror',e=>console.error(e))
await p.goto('http://localhost:3000')
let d=await PDFDocument.create(),pg=d.addPage()
pg.drawText('Este documento es importante. El pago vence el lunes.',{size:17,x:40,y:600})
d.getForm().createTextField('Nombre').addToPage(pg,{x:40,y:200,width:120,height:25})
let file={name:'ejemplo.pdf',mimeType:'application/pdf',buffer:Buffer.from(await d.save())}
for(let name of ['OCR PDF','Formularios PDF','Traducir PDF','Editar PDF']){
await p.locator('strong').getByText(name,{exact:true}).click()
await p.locator('#pick').setInputFiles(file)
if(name==='OCR PDF')await p.selectOption('#output','txt')
if(name==='Formularios PDF')await p.getByLabel('Nombre').fill('José')
if(name==='Editar PDF'){await p.fill('#content','Cambio');await p.click('#surface',{position:{x:55,y:55}})}
await p.click('#run');await p.waitForSelector('#msg a',{timeout:60000})
console.log(name,await p.evaluate(async()=>{
let blob=await (await fetch(url)).blob()
if(kind()==='ocr')return blob.text()
if(kind()==='form')return (await PDFDocument.load(await blob.arrayBuffer())).getForm().getTextField('Nombre').getText()
let doc=await openPDF(blob);return (await (await doc.getPage(1)).getTextContent()).items.map(i=>i.str).join(' ')
}))
await p.click('#close')
}
}finally{await b.close()}
})()
