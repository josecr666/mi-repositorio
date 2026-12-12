from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from io import BytesIO
import sys, subprocess, json, re, zipfile, glob, html, threading
sys.path.insert(0,'vendor')
import fitz
limit=threading.BoundedSemaphore(2)

def translate(text,direction):
    import ctranslate2
    if direction=='en':
        import pyonmttok
        root='models/translate-es_en-1_9/'
        tok=pyonmttok.Tokenizer('space',bpe_model_path=root+'bpe.model',joiner_annotate=True,joiner='@@')
        encode=lambda s:tok.tokenize(re.sub(r'([^\w\s])',r' \1 ',s))[0]
        decode=lambda t:re.sub(r' +([,.!?;:])',r'\1',html.unescape(' '.join(t).replace('@@ ','')))
    else:
        import sentencepiece
        root='models/en_es/'
        tok=sentencepiece.SentencePieceProcessor(model_file=root+'sentencepiece.model')
        encode=tok.encode_as_pieces
        decode=tok.decode_pieces
    model=ctranslate2.Translator(root+'model',compute_type='float32',intra_threads=2)
    items=[]
    for s in re.split(r'(?<=[.!?])\s+|\n+',text):
        tokens=encode(s.strip()) if s.strip() else []
        items.extend(tokens[i:i+180] for i in range(0,len(tokens),180))
    if len(items)>600: raise ValueError('Divide el documento para traducirlo en partes.')
    return ' '.join(decode(r.hypotheses[0]) for r in model.translate_batch(items,max_batch_size=8,beam_size=5))

def convert(data,op,v,tmp):
    buf=BytesIO()
    if op in ('docx','xlsx','pptx'):
        with zipfile.ZipFile(BytesIO(data)) as z:
            if sum(x.file_size for x in z.infolist())>120000000 or any('vbaproject' in x.lower() for x in z.namelist()): raise ValueError('Usa un documento sin macros de menor tamaño.')
            if {'docx':'word/document.xml','pptx':'ppt/presentation.xml','xlsx':'xl/workbook.xml'}[op] not in z.namelist():raise ValueError('El formato de Office no coincide.')
        source=tmp/('original.'+op)
        source.write_bytes(data)
        subprocess.run(['soffice','-env:UserInstallation='+(tmp/'profile').as_uri(),'--headless','--convert-to','pdf','--outdir',str(tmp),str(source)],timeout=70,check=True,capture_output=True)
        return source.with_suffix('.pdf').read_bytes()
    if op=='archive':
        icc='/usr/share/color/icc/ghostscript/srgb.icc'
        ps=tmp/'settings.ps'
        ps.write_text(Path(glob.glob('/usr/share/ghostscript/*/lib/PDFA_def.ps')[0]).read_text().replace('(srgb.icc)','('+icc+')'))
        path=tmp/'out.pdf'
        subprocess.run(['gs','-dSAFER','--permit-file-read='+icc,'-dBATCH','-dNOPAUSE','-dPDFA=2','-sColorConversionStrategy=RGB','-sDEVICE=pdfwrite','-dPDFACompatibilityPolicy=1','-sOutputFile='+str(path),str(ps),'-'],input=data,timeout=60,capture_output=True,check=True)
        result=path.read_bytes()
        if b'pdfaid:part' not in result: raise ValueError('No se pudo generar PDF/A.')
        return result
    doc=fitz.open(stream=data,filetype='pdf')
    if doc.needs_pass and (op!='unlock' or not doc.authenticate(v)):raise ValueError('Comprueba la contraseña del documento.')
    if op=='lock':
        if not v or len(v.encode())>40:raise ValueError('Usa una contraseña de 1 a 40 bytes.')
        return doc.tobytes(encryption=fitz.PDF_ENCRYPT_AES_256,user_pw=v,owner_pw=v)
    if op in ('repair','unlock'):return doc.tobytes(garbage=4,deflate=True,encryption=fitz.PDF_ENCRYPT_NONE)
    if op=='slides':
        from pptx import Presentation
        deck=Presentation()
        w,h=doc[0].rect.width,doc[0].rect.height
        deck.slide_width=int(deck.slide_height*w/h)
        for p in doc:
            pix=p.get_pixmap(matrix=fitz.Matrix(1.7,1.7))
            slide=deck.slides.add_slide(deck.slide_layouts[6])
            ratio=min(deck.slide_width/pix.width,deck.slide_height/pix.height)
            a,b=int(pix.width*ratio),int(pix.height*ratio)
            slide.shapes.add_picture(BytesIO(pix.tobytes('png')),int((deck.slide_width-a)/2),int((deck.slide_height-b)/2),a,b)
        deck.save(buf)
        return buf.getvalue()
    pages=[p.get_text(sort=True).strip() for p in doc]
    text='\n'.join(pages)
    if not text.strip():raise ValueError('No hay texto seleccionable. Aplica OCR PDF primero.')
    if op=='word':
        from docx import Document
        word=Document()
        for n,t in enumerate(pages):
            if n:word.add_page_break()
            for line in t.splitlines():word.add_paragraph(re.sub('[\\x00-\\x08\\x0b-\\x1f]','',line))
        word.save(buf)
    elif op=='sheet':
        import xlsxwriter
        book=xlsxwriter.Workbook(buf,{'in_memory':True,'strings_to_urls':False,'strings_to_formulas':False})
        for n,p in enumerate(doc):
            s=book.add_worksheet('Página '+str(n+1))
            s.set_column(0,12,25)
            rows=[row for t in p.find_tables().tables for row in t.extract()] or [re.split(r'\s{2,}',line) for line in pages[n].splitlines()]
            for j,row in enumerate(rows):s.write_row(j,0,row)
        book.close()
    elif op=='md':
        out=[]
        for p in doc:
            for block in p.get_text('dict',flags=0,sort=True)['blocks']:
                for line in block.get('lines',[]):
                    spans=line['spans']
                    size=max([s['size'] for s in spans]+[0])
                    out.append(('# ' if size>=18 else '## ' if size>=14 else '')+''.join(s['text'] for s in spans))
                out.append('')
        return '\n'.join(out).encode()
    elif op in ('summary','translate'):
        if op=='translate':result=translate(text,v)
        else:
            import numpy as np
            from sklearn.feature_extraction.text import TfidfVectorizer
            sentences=[s.strip() for s in re.split(r'(?<=[.!?])\s+|\n\n+',text) if s.strip()]
            mat=TfidfVectorizer(analyzer='char_wb',ngram_range=(3,4),max_features=15000).fit_transform(sentences)
            scores=mat@np.asarray(mat.mean(axis=0)).ravel()
            chosen=[]
            for _ in range(min(int(v),len(sentences))):
                j=int(scores.argmax())
                chosen.append(j)
                scores-=.35*(mat@mat[j].T).toarray().ravel()
                scores[chosen]=-100
            result='\n\n'.join(sentences[j] for j in sorted(chosen))
        story=fitz.Story('<h1>'+('Resumen' if op=='summary' else 'Translation' if v=='en' else 'Traducción')+'</h1><p>'+html.escape(result).replace('\n','<br>')+'</p>')
        writer=fitz.DocumentWriter(buf)
        more=True
        while more:
            device=writer.begin_page(fitz.paper_rect('a4'))
            more,_=story.place(fitz.Rect(45,50,550,790))
            story.draw(device)
            writer.end_page()
        writer.close()
    else: raise ValueError('Operación desconocida.')
    return buf.getvalue()

class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):super().__init__(*args,directory='web',**kwargs)
    def do_POST(self):
        if self.path!='/convert' or self.headers.get('X-Folio')!='1':return self.send_error(403)
        size=int(self.headers.get('Content-Length',0))
        if not 0<size<=55_000_000:return self.send_error(413)
        with limit,TemporaryDirectory() as tmp:
            try:
                raw=self.rfile.read(size)
                opts,data=raw.split(b'\n',1)
                op,v=json.loads(opts)
                result=convert(data,op,v,Path(tmp))
                self.send_response(200)
            except Exception as e:
                self.send_response(422)
                result=(str(e) if type(e)==ValueError and str(e).startswith(('Usa ','Comprueba ','El formato','No ','Divide ')) else 'No se pudo convertir. Revisa el formato y el tamaño del archivo.').encode()
            self.send_header('Cache-Control','no-store')
            self.send_header('Content-Type','application/octet-stream')
            self.send_header('Content-Length',str(len(result)))
            self.end_headers()
            self.wfile.write(result)
if __name__=='__main__':ThreadingHTTPServer(('0.0.0.0',3000),Handler).serve_forever()
