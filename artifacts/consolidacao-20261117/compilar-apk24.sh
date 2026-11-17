#!/bin/sh
set -eu
cd /home/hygor/repp-consolidado-20261117-bundle
git init -b snapshot-repp-consolidado >/dev/null
printf 'apps/ponto-obra/node_modules/\napps/ponto-obra/android/\napps/ponto-obra/quality-out/\nnode_modules/\n' > .git/info/exclude
git add apps src package.json package-lock.json
git -c user.name='Ensaio local MARCELL' -c user.email='ensaio@example.invalid' commit -m 'Snapshot mobile do candidato local 05ddc31eeaa8245f861a9f70bab240980317de57' >/dev/null
export ANDROID_HOME=/home/hygor/marcell-android-local/sdk
export PONTO_SIGNING_FILE=/home/hygor/.codex/apk20-signing/signing.json
export PONTO_AMBIENTE=homologacao
export PONTO_API_URL=https://homologacao.127.0.0.1.nip.io/api/data
export PONTO_HOMOLOGACAO_VARIANT=repp20
export PONTO_USB_CA_FILE=/mnt/c/Users/hygor/.codex/private-config/ponto-apk20/usb-ca.pem
export NODE_EXTRA_CA_CERTS="$PONTO_USB_CA_FILE"
PONTO_USB_CA_SHA256=$(node -e 'const fs=require("fs"),c=require("crypto");process.stdout.write(c.createHash("sha256").update(new c.X509Certificate(fs.readFileSync(process.env.PONTO_USB_CA_FILE)).raw).digest("hex"))')
export PONTO_USB_CA_SHA256
export EXPO_OFFLINE=1 EXPO_NO_TELEMETRY=1
node apps/ponto-obra/scripts/build-apk-homologacao.mjs --version-code 24 --output /mnt/c/Users/hygor/Downloads/MARCELL-Ponto-Consolidado-20261117 --anterior /mnt/c/Users/hygor/Downloads/MARCELL-Ponto-APK20-Isolado/ponto-obra-homologacao-23.json
