import pathlib, json, hashlib, shutil
src = pathlib.Path('/mnt/c/dev/repp-consolidado-20261117')
dst = pathlib.Path('/home/hygor/repp-consolidado-20261117-bundle')
out = src / 'artifacts/consolidacao-20261117'
if dst.exists():
    raise RuntimeError('Diretorio de ensaio ja existe; nao sobrescrever')
files = json.loads((out/'fontes-bundle-lista.json').read_text(encoding='utf-8-sig'))
manifest = []
for rel in sorted(set(files)):
    p = pathlib.PurePosixPath(rel)
    if p.is_absolute() or '..' in p.parts or rel.startswith('apps/ponto-obra/android/') or any(x in p.parts for x in ['node_modules', 'quality-out', '__pycache__']):
        raise RuntimeError('Caminho inesperado')
    if p.name.startswith('.env') or p.suffix.lower() in ['.pfx', '.p12', '.keystore', '.jks']:
        raise RuntimeError('Arquivo privado recusado')
    origin = src/rel
    if not origin.is_file() or origin.is_symlink():
        raise RuntimeError('Fonte nao regular')
    target = dst/rel
    target.parent.mkdir(parents=True, exist_ok=True)
    data = origin.read_bytes(); target.write_bytes(data)
    manifest.append({'path': rel, 'sha256': hashlib.sha256(data).hexdigest()})
model = pathlib.Path('/home/hygor/marcell-apk20-build/apps/ponto-obra/assets/modelos/facenet_512.tflite')
digest = hashlib.sha256(model.read_bytes()).hexdigest()
if digest != 'f0dede2fdf5fd10248aad1d85393d2d40e3494464440bd8fccb2c957baa430b7':
    raise RuntimeError('Modelo local divergente')
shutil.copyfile(model, dst/'apps/ponto-obra/assets/modelos/facenet_512.tflite')
deps = pathlib.Path('/home/hygor/marcell-apk19-build/apps/ponto-obra/node_modules')
if not (deps/'expo/package.json').is_file(): raise RuntimeError('Dependencias locais ausentes')
(dst/'apps/ponto-obra/node_modules').symlink_to(deps, target_is_directory=True)
(out/'fontes-bundle.json').write_text(json.dumps({'arquivos': manifest, 'facenetSha256': digest, 'dependenciasLocais': str(deps)}, indent=2))
print(json.dumps({'fontes':len(manifest), 'destino':str(dst), 'rede':False}))
