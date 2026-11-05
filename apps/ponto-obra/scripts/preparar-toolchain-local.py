#!/usr/bin/env python3
"""Dependências de compilação Linux locais, fora do repositório e sem serviços cloud."""
import hashlib, json, pathlib, shutil, urllib.request, zipfile

root = pathlib.Path('/home/hygor/marcell-android-local')
root.mkdir(parents=True, exist_ok=True)
def fetch(url):
    with urllib.request.urlopen(url, timeout=90) as response:
        return response.read()
def download(url, target, checksum):
    if target.exists() and hashlib.sha256(target.read_bytes()).hexdigest() == checksum:
        return
    temp = target.with_suffix('.download')
    with urllib.request.urlopen(url, timeout=120) as response, temp.open('wb') as dest:
        while chunk := response.read(1024 * 1024): dest.write(chunk)
    if hashlib.sha256(temp.read_bytes()).hexdigest() != checksum:
        raise RuntimeError('Checksum divergente: '+target.name)
    temp.rename(target)
    print('Conferido: '+target.name, flush=True)

jdk=pathlib.Path('/usr/lib/jvm/java-21-openjdk-amd64')

sdk=root/'sdk';(sdk/'cmdline-tools').mkdir(parents=True,exist_ok=True)
archive=root/'commandlinetools-linux-13114758_latest.zip'
download('https://dl.google.com/android/repository/'+archive.name,archive,'7ec965280a073311c339e571cd5de778b9975026cfcbe79f2b1cdcb1e15317ee')
latest=sdk/'cmdline-tools/latest'
if not latest.exists():
    with zipfile.ZipFile(archive) as z: z.extractall(sdk/'cmdline-tools')
    (sdk/'cmdline-tools/cmdline-tools').rename(latest)
    for p in (latest/'bin').iterdir(): p.chmod(0o755)
print(json.dumps({'java':str(jdk),'node':shutil.which('node'),'sdk':str(sdk)}),flush=True)
