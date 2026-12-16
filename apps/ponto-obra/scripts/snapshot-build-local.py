#!/usr/bin/env python3
"""Snapshot intermediário de compilação; não é o ZIP definitivo do INPI."""
import pathlib,subprocess,zipfile,json,hashlib
root=pathlib.Path(__file__).resolve().parents[3]
out=root/'apps/ponto-obra/quality-out';out.mkdir(exist_ok=True)
files=subprocess.check_output(['git','ls-files','--cached','--others','--exclude-standard','-z'],cwd=root).decode().split('\0')
selected=sorted(set(p for p in files if p and (p.startswith(('apps/ponto-obra/','src/domains/ponto-eletronico/','src/domains/rh/date-validation')) or p in ['package.json','package-lock.json','.gitignore'])))
selected=sorted(set(selected+['apps/ponto-obra/assets/modelos/facenet_512.tflite']))
manifest=[]
with zipfile.ZipFile(out/'fontes-compilacao-intermediario.zip','w',compression=zipfile.ZIP_STORED) as z:
    for rel in selected:
        source=root/rel;p=pathlib.PurePosixPath(rel)
        if not source.is_file() or source.is_symlink() or rel.startswith('apps/ponto-obra/android/') or any(s in ['node_modules','quality-out','__pycache__'] for s in p.parts):continue
        if p.name.startswith('.env') or p.suffix.lower() in ['.pfx','.p12','.jks','.keystore']:raise RuntimeError('Arquivo privado recusado')
        data=source.read_bytes();z.writestr(rel,data);manifest.append({'path':rel,'sha256':hashlib.sha256(data).hexdigest(),'bytes':len(data)})
    z.writestr('ORIGEM-COMPILACAO.json',json.dumps({'base':'63dc929eb29cc4c69eae43471ab2fb7f3f5bf311','coletorBase':'ab25bbe710edc720d736f79500bbc3cb5e89e5c5','natureza':'Snapshot intermediário de build; não é material definitivo INPI','arquivos':manifest},ensure_ascii=False,indent=2))
print(json.dumps({'arquivos':len(manifest),'bytes':sum(p['bytes'] for p in manifest),'snapshot':str(out/'fontes-compilacao-intermediario.zip')},ensure_ascii=False))
