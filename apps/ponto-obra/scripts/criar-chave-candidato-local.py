#!/usr/bin/env python3
"""Chave Android exclusiva do candidato. Não usa certificado ICP-Brasil."""
import json,os,pathlib,secrets,subprocess
root=pathlib.Path('/home/hygor/.local/share/marcell-apk19-signing')
root.mkdir(parents=True,exist_ok=True,mode=0o700);root.chmod(0o700)
config=root/'signing.json';key=root/'candidato19.jks'
if config.exists() or key.exists():
    if not(config.exists() and key.exists()):raise RuntimeError('Assinatura local incompleta; conferir manualmente sem sobrescrever')
    print('Assinatura candidata já existente, preservada.')
else:
    password=secrets.token_urlsafe(40)
    env={**os.environ,'MARCELL_CANDIDATE_PASSWORD':password}
    subprocess.run(['/usr/lib/jvm/java-21-openjdk-amd64/bin/keytool','-genkeypair','-keystore',str(key),'-storetype','JKS','-alias','marcell-candidato19','-keyalg','RSA','-keysize','3072','-validity','3650','-storepass:env','MARCELL_CANDIDATE_PASSWORD','-keypass:env','MARCELL_CANDIDATE_PASSWORD','-dname','CN=MARCELL Ponto Candidato 19,O=Compilacao local,C=BR'],env=env,check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    key.chmod(0o600)
    config.write_text(json.dumps({'path':str(key),'password':password,'keyPassword':password,'alias':'marcell-candidato19'}));config.chmod(0o600)
    print('Nova chave Android candidata preservada fora do repositório. APK18 não alterado.')
