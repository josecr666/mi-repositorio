from io import BytesIO
from secrets import token_hex
import base64, os, json
import fitz
from docx import Document

def test_render():
    secret=token_hex(24)
    os.environ['FOLIO_PASSWORD']=secret
    from render_app import app
    def call(path, expected, op='', data=b'', login=True):
        body=json.dumps([op,'']).encode()+b'\n'+data
        env=dict(PATH_INFO=path,REQUEST_METHOD='POST' if op else 'GET',
                 CONTENT_LENGTH=str(len(body)),HTTP_X_FOLIO='1')
        env['wsgi.input']=BytesIO(body)
        if login:
            env['HTTP_AUTHORIZATION']='Basic '+base64.b64encode(('folio:'+secret).encode()).decode()
        status=[]
        response=app(env,lambda s,h:status.append(s))
        assert status[0].startswith(str(expected)),(status,op)
        return response[0]
    call('/healthz',200,login=False)
    call('/',401,login=False)
    call('/convert',401,'docx',login=False)
    assert b'renderFree=true' in call('/',200)
    call('/../server.py',404)
    call('/convert',400,'invalid')
    doc=Document()
    doc.add_paragraph('Folio 1234')
    stream=BytesIO()
    doc.save(stream)
    pdf=call('/convert',200,'docx',stream.getvalue())
    assert '1234' in fitz.open(stream=pdf,filetype='pdf')[0].get_text()
    assert b'pdfaid:part' in call('/convert',200,'archive',pdf)
    print('OK')

if __name__=='__main__':
    test_render()
