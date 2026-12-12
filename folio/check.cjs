const {chromium}=require('playwright')
;(async()=>{
let b=await chromium.launch({executablePath:'/usr/bin/chromium',args:[]})
try{
let p=await b.newPage()
p.on('pageerror',console.error);p.on('console',m=>{if(true)console.log(m.text())})
await p.goto('http://localhost:3000')
console.log(await p.locator('article').count())
for(let width of [1280,375,320]){
await p.setViewportSize({width,height:850})
console.log(width,await p.evaluate(()=>document.body.scrollWidth))}
console.log(await p.evaluate(async()=>{
let d=await PDFDocument.create();d.addPage().drawText('Hola');d.addPage()
let f=new File([await d.save()],'a.pdf'), results=[]
for(let i=0;i<12;i++){
console.log("start",i);start(i);add(i===0?[f,f]:i===4?[new File([await new Promise(r=>document.createElement('canvas').toBlob(r))],'a.png')]:[f])
if($('val'))$('val').value=({6:'2,1',7:'1',8:'Hola',10:'1'})[i]||$('val').value
await run.onclick();results.push(msg.textContent);modal.close()}
return results}))
}finally{await b.close()}
})()
