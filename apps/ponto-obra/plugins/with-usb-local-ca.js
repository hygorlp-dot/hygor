// CA de ensaio limitada ao host USB e somente a pacote separado de homologacao.
const fs=require('node:fs');
const path=require('node:path');
const {X509Certificate,createHash}=require('node:crypto');
const {withAndroidManifest,withDangerousMod}=require('@expo/config-plugins');
const HOST='homologacao.127.0.0.1.nip.io';
module.exports=config=>{
  const arquivo=process.env.PONTO_USB_CA_FILE;
  if(!arquivo)return config;
  if(config.extra?.ambiente!=='homologacao'||new URL(config.extra.apiUrl).hostname!==HOST||!config.android?.package?.includes('.homologacao.'))throw Error('CA_USB_RECUSADA_FORA_DA_HOMOLOGACAO_SEPARADA');
  const pem=fs.readFileSync(arquivo);const cert=new X509Certificate(pem);
  const digest=createHash('sha256').update(cert.raw).digest('hex');
  if(!cert.ca||digest!==process.env.PONTO_USB_CA_SHA256)throw Error('CA_USB_NAO_CONFERIDA');
  config=withAndroidManifest(config,mod=>{
    const app=mod.modResults.manifest.application[0];
    app.$['android:networkSecurityConfig']='@xml/ponto_usb_network_security';
    app.$['android:usesCleartextTraffic']='false';
    return mod;
  });
  return withDangerousMod(config,['android',async mod=>{
    const res=path.join(mod.modRequest.platformProjectRoot,'app/src/main/res');
    fs.mkdirSync(path.join(res,'raw'),{recursive:true});fs.mkdirSync(path.join(res,'xml'),{recursive:true});
    fs.writeFileSync(path.join(res,'raw/ponto_usb_ca.pem'),pem);
    fs.writeFileSync(path.join(res,'xml/ponto_usb_network_security.xml'),`<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false"><trust-anchors><certificates src="system" /></trust-anchors></base-config>
  <domain-config cleartextTrafficPermitted="false"><domain includeSubdomains="false">${HOST}</domain><trust-anchors><certificates src="@raw/ponto_usb_ca" /></trust-anchors></domain-config>
</network-security-config>\n`);
    return mod;
  }]);
};
