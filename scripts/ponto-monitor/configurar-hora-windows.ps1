#Requires -RunAsAdministrator
[CmdletBinding()]
param(
    [string]$EvidenciaDiretorio = (Join-Path $env:USERPROFILE '.codex/private-config/repp-hora-windows')
)

$ErrorActionPreference = 'Stop'
# Nao substituir a hierarquia de tempo de um dominio corporativo.
if ((Get-CimInstance Win32_ComputerSystem).PartOfDomain) {
    throw 'COMPUTADOR_EM_DOMINIO: conferir a fonte de tempo com o administrador do dominio.'
}
$taskEvidence = New-Item -ItemType Directory -Path $EvidenciaDiretorio -Force
$taskStamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$taskBefore = Get-ItemProperty -LiteralPath 'HKLM:/SYSTEM/CurrentControlSet/Services/W32Time/Parameters'
[pscustomobject]@{
    NtpServer = $taskBefore.NtpServer
    Tipo = $taskBefore.Type
    InicioServico = [string](Get-Service W32Time).StartType
    DataUtc = [DateTime]::UtcNow.ToString('o')
} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $taskEvidence.FullName "antes-$taskStamp.json") -Encoding UTF8

# Em workgroup os gatilhos padrao podem encerrar W32Time mesmo com inicio
# automatico. Guardar a configuracao e aplicar a orientacao da Microsoft:
# https://learn.microsoft.com/en-us/troubleshoot/windows-client/active-directory/w32time-not-start-on-workgroup
& sc.exe qtriggerinfo W32Time | Set-Content -LiteralPath (Join-Path $taskEvidence.FullName "gatilhos-antes-$taskStamp.txt") -Encoding UTF8
if (Test-Path -LiteralPath 'HKLM:/SYSTEM/CurrentControlSet/Services/W32Time/TriggerInfo') {
    & reg.exe export 'HKLM\SYSTEM\CurrentControlSet\Services\W32Time\TriggerInfo' (Join-Path $taskEvidence.FullName "gatilhos-antes-$taskStamp.reg") /y
    if ($LASTEXITCODE -ne 0) { throw 'BACKUP_GATILHOS_NTP_FALHOU' }
}
& sc.exe triggerinfo W32Time delete
if ($LASTEXITCODE -ne 0) { throw 'AJUSTE_GATILHOS_NTP_FALHOU' }
Set-Service -Name W32Time -StartupType Automatic
Start-Service -Name W32Time
(Get-Service W32Time).WaitForStatus('Running', [TimeSpan]::FromSeconds(15))
& w32tm /config '/manualpeerlist:a.st1.ntp.br,0x8 b.st1.ntp.br,0x8 c.st1.ntp.br,0x8' /syncfromflags:manual /update
if ($LASTEXITCODE -ne 0) { throw 'CONFIGURACAO_NTP_RECUSADA' }
& w32tm /resync /rediscover
if ($LASTEXITCODE -ne 0) { throw 'SINCRONIZACAO_NTP_NAO_CONFIRMADA: conferir rede, firewall e servico.' }

$taskStatus = & w32tm /query /status /verbose 2>&1
if ($LASTEXITCODE -ne 0) { throw 'CONSULTA_STATUS_NTP_FALHOU' }
$taskStatus | Set-Content -LiteralPath (Join-Path $taskEvidence.FullName "status-$taskStamp.txt") -Encoding UTF8
$taskSource = & w32tm /query /source 2>&1
if ($LASTEXITCODE -ne 0 -or ($taskSource -join ' ') -notmatch '(a|b|c)\.st1\.ntp\.br') {
    throw 'FONTE_NTP_AINDA_NAO_CONFIRMADA: preservar evidencia e conferir antes de liberar.'
}
Write-Output 'Fonte NTP.br confirmada para este Windows. Repetir medicao e ensaiar falha/reinicio.'
Write-Output 'Isso nao valida o relogio da API, PostgreSQL ou coletor e nao libera comprovantes.'
