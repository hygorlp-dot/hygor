import {execFileSync} from 'node:child_process';
import {accessSync} from 'node:fs';
import {join} from 'node:path';

// Windows DPAPI with CurrentUser binds the encrypted file to this local user.
const readVault=String.raw`
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$path=Join-Path $env:LOCALAPPDATA 'MARCELL\local-review-inter.dpapi'
$bytes=[IO.File]::ReadAllBytes($path)
$clear=[Security.Cryptography.ProtectedData]::Unprotect(
  $bytes,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser
)
[Console]::Write([Convert]::ToBase64String($clear))
`;

export function localInterEnvironment(){
 if(process.platform!=='win32')throw new Error('O cofre local do Inter exige Windows.');
 try{
  const powershell=join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
  const encoded=execFileSync(powershell,['-NoProfile','-NonInteractive','-Command',readVault],{
   encoding:'ascii',windowsHide:true,timeout:10000,stdio:['ignore','pipe','ignore'],
  });
  const {clientId,clientSecret,archivePath}=JSON.parse(Buffer.from(encoded,'base64').toString('utf8'));
  if([clientId,clientSecret,archivePath].some(value=>typeof value!=='string'||!value.trim()))throw new Error();
  accessSync(archivePath);
  return {INTER_CLIENT_ID:clientId,INTER_CLIENT_SECRET:clientSecret,INTER_TLS_ARCHIVE_PATH:archivePath};
 }catch{
  throw new Error('Não foi possível abrir o cofre do Inter ou localizar o ZIP original.');
 }
}
