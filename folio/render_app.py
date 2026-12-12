"""Folio personal en Render. Solo /healthz admite tráfico anónimo."""
import base64, hmac, json, mimetypes, os, threading
from tempfile import TemporaryDirectory
from pathlib import Path
from server import convert

password = os.environ.pop('FOLIO_PASSWORD')
if len(password)<16:
    raise RuntimeError('Configura FOLIO_PASSWORD con 16 caracteres o más')
auth = b'Basic '+base64.b64encode(('folio:'+password).encode())
del password
gate = threading.Lock()
root = Path('web').resolve()

def app(env, start):
    path = env['PATH_INFO']
    method = env['REQUEST_METHOD']
    def reply(status, data=b'', mime='text/plain; charset=utf-8', extra=()):
        headers=[('Content-Type',mime),('Content-Length',str(len(data))),
                 ('Cache-Control','private, no-store'),('X-Content-Type-Options','nosniff'),
                 ('X-Frame-Options','DENY'),('Referrer-Policy','no-referrer')]
        start(status,headers+list(extra))
        return [data if method!='HEAD' else b'']
    if path=='/healthz' and method in ('GET','HEAD'):
        return reply('200 OK',b'ok')
    if not hmac.compare_digest(auth,env.get('HTTP_AUTHORIZATION','').encode()):
        return reply('401 Unauthorized',extra=[('WWW-Authenticate','Basic realm="Folio"')])
    if method in ('GET','HEAD'):
        name='index.html' if path=='/' else path[1:]
        if not name or '/' in name or chr(0) in name or not (root/name).is_file():
            return reply('404 Not Found')
        data=(root/name).read_bytes()
        if name=='index.html':
            data=data.replace(b'<script src=extra.js>',b'<script>window.renderFree=true</script><script src=extra.js>')
        mime=mimetypes.guess_type(name)[0] or 'application/octet-stream'
        if name.endswith(('.js','.mjs')): mime='text/javascript'
        return reply('200 OK',data,mime)
    if path!='/convert' or method!='POST' or env.get('HTTP_X_FOLIO')!='1':
        return reply('403 Forbidden')
    length=int(env.get('CONTENT_LENGTH') or 0)
    if not 0<length<=10*1024**2+4096:
        return reply('413 Payload Too Large')
    if not gate.acquire(False):
        return reply('429 Too Many Requests')
    try:
        opts,data=env['wsgi.input'].read(length).split(b'\n',1)
        op,v=json.loads(opts)
        if op not in ('docx','pptx','xlsx','word','sheet','slides','archive','repair','lock','unlock','md','summary'):
            return reply('400 Bad Request')
        if op=='summary' and v not in ('3','5','10'):
            return reply('400 Bad Request')
        with TemporaryDirectory() as tmp:
            result=convert(data,op,v,Path(tmp))
        return reply('200 OK',result,'application/octet-stream')
    except Exception:
        return reply('422 Unprocessable Entity','Revisa el formato, el tamaño o la contraseña. Para escaneos usa OCR primero.'.encode())
    finally:
        gate.release()
