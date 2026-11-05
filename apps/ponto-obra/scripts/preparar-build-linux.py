#!/usr/bin/env python3
"""Copia fontes selecionados pelo Git, sem .env, certificados ou dependências."""
import hashlib,json,pathlib,shutil,subprocess,os
src=pathlib.Path('/mnt/c/dev/ponto-repp-apk19-local')
dst=pathlib.Path('/home/hygor/marcell-apk19-local-src')
index=src/'apps/ponto-obra/quality-out/fontes-build.json'
files=json.loads(index.read_text())
dst.mkdir(parents=True,exist_ok=True)
manifest=[]
for rel in files:
    path=pathlib.PurePosixPath(rel)
    if path.is_absolute() or '..' in path.parts:raise RuntimeError('Caminho inválido')
    original=src/rel
    if not original.is_file() or original.is_symlink():continue
    if rel.startswith('apps/ponto-obra/android/') or any(p in ['node_modules','.git','quality-out','__pycache__'] for p in path.parts):continue
    if path.name.startswith('.env'):continue
    if path.suffix.lower() in ['.pfx','.p12','.jks','.keystore']:raise RuntimeError('Arquivo privado recusado')
    data=original.read_bytes();target=dst/rel;target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(data)
    manifest.append({'path':rel,'sha256':hashlib.sha256(data).hexdigest(),'bytes':len(data)})
outside=pathlib.Path('/home/hygor/marcell-android-local/fontes-apk19.json')
outside.write_text(json.dumps({'base':'63dc929eb29cc4c69eae43471ab2fb7f3f5bf311','coletorBase':'ab25bbe710edc720d736f79500bbc3cb5e89e5c5','arquivos':manifest},indent=2))
if not (dst/'.git').exists():
    subprocess.run(['git','init','-b','candidato-apk19'],cwd=dst,check=True,stdout=subprocess.DEVNULL)
    (dst/'.git/info/exclude').write_text('node_modules/\napps/ponto-obra/node_modules/\napps/ponto-obra/android/\napps/ponto-obra/quality-out/\n')
print(json.dumps({'fontes':len(manifest),'bytes':sum(x['bytes'] for x in manifest),'destino':str(dst)}),flush=True)
