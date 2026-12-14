#!/usr/bin/env python3
"""Reutiliza os bytes exatos dos modelos do APK18 preservado; não o modifica."""
import hashlib,json,pathlib,zipfile
app=pathlib.Path(__file__).resolve().parents[1]
apk=pathlib.Path('C:/Users/hygor/Downloads/MARCELL-Ponto-APK18-Camera/MARCELL-Ponto-Camera-Corrigida-APK18.apk')
expected='c44704a3be2cd3a98f82f9a09009ad68a7b3bc1251a9dde4bba113ac30a64e51'
if hashlib.sha256(apk.read_bytes()).hexdigest()!=expected:raise RuntimeError('APK18 não corresponde à referência preservada')
models={'3bc182eb9f33925d9e58b5c8d59308a760f4adea8f282370e428c51212c26633':'face_detection_front.tflite','f0dede2fdf5fd10248aad1d85393d2d40e3494464440bd8fccb2c957baa430b7':'facenet_512.tflite'}
found=[]
with zipfile.ZipFile(apk) as z:
    for entry in z.namelist():
        if not entry.endswith('.tflite'):continue
        data=z.read(entry);digest=hashlib.sha256(data).hexdigest()
        if digest in models:
            target=app/'assets/modelos'/models[digest]
            if target.exists() and hashlib.sha256(target.read_bytes()).hexdigest()!=digest:raise RuntimeError('Modelo local divergente: '+target.name)
            target.parent.mkdir(exist_ok=True,parents=True);target.write_bytes(data);found.append(target.name)
if sorted(found)!=sorted(models.values()):raise RuntimeError('Modelo de referência ausente')
print(json.dumps({'apk18Preservado':True,'modelosIdenticos':found}),flush=True)
