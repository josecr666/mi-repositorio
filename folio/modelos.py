from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.request import urlretrieve
import hashlib, zipfile
packages={
'en_es-1_0':'d698d0ef87ad70d5d184b7fa6965905bf4368f09a2bb9ffb165a79bac96af0c4',
'es_en-1_9':'c54df2b62fceaf54a3ce5d97db6bf56efd7940063329f6778f4212d2acb370d4'}
with TemporaryDirectory() as tmp:
    for name,digest in packages.items():
        f=Path(tmp)/'model.zip'
        print('Descargando',name)
        urlretrieve('https://argos-net.com/v1/translate-'+name+'.argosmodel',f)
        with f.open('rb') as source:
            if hashlib.file_digest(source,'sha256').hexdigest()!=digest:
                raise RuntimeError('Verifica la versión del modelo antes de instalarlo.')
        with zipfile.ZipFile(f) as z:
            z.extractall('models')
