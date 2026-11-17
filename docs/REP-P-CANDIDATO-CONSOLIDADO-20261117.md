# Candidato REP-P consolidado — 17/11/2026

Consolidação local autorizada pelo usuário. Não é liberação para produção. Branch local `local/repp-consolidado-20261117`, diretório `C:/dev/repp-consolidado-20261117`.

## Composição

- API, ARP, tratamento RH, AEJ e guardas fiscais: base `06b4df60d768f6a04352ef95fc4d3718e6dd5d2d` de `C:/dev/repp-tecnico-20261110`.
- Coletor: alterações de `apps/ponto-obra` da base móvel `04f279cba423898e62904a574cacb63f3c06dcee` e suas correções locais já ensaiadas no APK23, provenientes de `C:/dev/ponto-apk20-isolado`.
- Incluídos carregamento único dos modelos, diagnóstico SQLCipher, ajuste de escala da tela, configuração exclusiva de homologação USB e respectivos testes. O guia SQLCipher foi incorporado sem substituir os guias mais recentes do backend; manual regenerado.
- Nenhuma regra fiscal foi substituída pela versão antiga do checkout móvel. As fontes originais permanecem preservadas.

## Validação desta composição

| Grupo | Resultado |
|---|---|
| Aplicativo, domínio de ponto, API/ARP e fiscal | 865 testes aprovados; 10 de PostgreSQL inicialmente ignorados foram executados no grupo seguinte |
| PostgreSQL 17 descartável, concorrência real | 10 aprovados, sem ignorados; contêiner exclusivo removido ao término |
| Integração HTTP adicional com SQLite persistente | 1 aprovado |
| RH e conferência da jornada | 107 aprovados, sem ignorados |
| Assinador/cofre Python | 55 aprovados |
| Lint, design, manual e TypeScript | Aprovados; manual com 117 guias cobrindo 65 abas |
| Bundle Android offline | Exportação concluída: 786 módulos, bytecode Hermes e modelos locais conferidos |

Total: **983 testes JavaScript executados e aprovados**, mais **55 Python**. Os dez testes ignorados na primeira execução não são contados duas vezes. Relatórios em `artifacts/consolidacao-20261117/`.

O teste `server/ponto-eletronico/fiscal/coletor-http-local.test.js` usa o transporte real do app por HTTP loopback, handler real, SQLite em arquivo e SQL da ARP no PGlite. Fecha e reabre o SQLite, perde a resposta após o commit, reenvia sem duplicar NSR, envia duas fotos sintéticas e verifica filas zeradas. O RH integra entrada/saída de sexta 07h–16h, com 480 minutos, e a API devolve AEJ estruturalmente válido. A ARP e os eventos originais permanecem intactos. Um token de coletor não dá acesso administrativo aos documentos.

O mesmo ensaio aplica o histórico fiscal administrativo e confirma `INTERPRETACAO_AFD_MISTO_PENDENTE`; pedidos de AFD assinado e não assinado retornam 422, e o assinador não é chamado. Os testes anteriores cobrem também o histórico misto sem lacuna anterior e os vetores ainda não oficializados pelo MTE. Nenhum teste autoriza remover a guarda.

## Limites e reprodução

HTTP loopback não testa TLS Android, armazenamento remoto, relógio oficial ou disponibilidade de produção. O SQLite do Node não substitui a comprovação física do SQLCipher feita no APK23. As assinaturas sintéticas não autorizam documentos oficiais. Ensaios físicos que o usuário pediu para pular continuam não executados.

Com dependências locais existentes:

```powershell
$env:PONTO_INTEGRACAO_PYTHON='C:/dev/inpi-repp-python-local/Scripts/python.exe'
node node_modules/vitest/vitest.mjs run apps/ponto-obra src/domains/ponto-eletronico server/ponto-eletronico --maxWorkers=2
node artifacts/consolidacao-20261117/testar-postgres.mjs
node node_modules/vitest/vitest.mjs run server/attendance-command.test.js server/attendance-review.test.js server/attendance-review-source.test.js server/attendance-review-transaction.test.js src/domains/rh --maxWorkers=2
```

O runner PostgreSQL aceita somente contêiner novo com imagem local, porta loopback e credenciais efêmeras; não reutiliza URLs de produção. Não executar `npm run build`: o `prebuild` da raiz inclui migrações operacionais e não faz parte deste ensaio.

Permanecem fora desta autorização: implantação, publicação, novas despesas, regularização de cadastros em produção, assinatura final dos atestados e liberação do AFD misto. O certificado INPI já recebido não foi alterado. O candidato consolidado e os artefatos de teste não substituem o acervo registrado no INPI.

## Identificação congelada e APK24

- Commit das fontes consolidadas: `05ddc31eeaa8245f861a9f70bab240980317de57`.
- Manifesto dos 2.486 arquivos versionados: `artifacts/consolidacao-20261117/manifesto-fontes.json`; fingerprint `d3b2fe6ecda769ef6a3ccc9e7fd1eed0bdbd8d4b9fc840a7f8e4cd99476b632b`.
- As 257 fontes selecionadas para o build Linux foram comparadas por SHA-256 com o candidato, sem divergência. O snapshot de compilação tem commit próprio `2f49712ad284d892d2aa8abb5adbebb68ca5e211`; não confundir esse subconjunto com o commit completo da API e do aplicativo.
- [APK24 local](C:/Users/hygor/Downloads/MARCELL-Ponto-Consolidado-20261117/ponto-obra-homologacao-24.apk): 162.931.136 bytes, SHA-256 `bafc76ba2af092f630ddf279b591b5d4f354585f100e26b74cdb16bdbcb20933`.
- Pacote `br.com.arcd.pontoobra.homologacao.repp20`, versionCode 24, versionName 1.1.5. Mesma chave de homologação do APK23; assinatura, modelos, permissões finais e compatibilidade estática de atualização conferidos pelo script de build.
- Certificado de assinatura SHA-256 `19ceebef9fc4da9b210c6a1acb6a2feb097a27dc643f53ba47796c0db57e6ff0`.
- Endpoint embutido `https://homologacao.127.0.0.1.nip.io/api/data`: somente o ensaio local USB. A consulta pública de ambiente confirmou homologação; isso não substitui os testes da API consolidada descritos acima nem representa instalação do backend definitivo.
- Build Gradle concluído em 3m20s. Metadados completos em `artifacts/consolidacao-20261117/apk24.json` e no JSON junto ao APK.

**APK24 não instalado e não ensaiado fisicamente nesta rodada.** A compatibilidade de pacote/chave não substitui testar atualização e funcionamento no aparelho. A revisão visual reutilizou a captura do diagnóstico do APK23 e a conferência de identidade dos arquivos móveis; apenas o documento da matriz de testes diferiu do checkout original. Não se atribuem os ensaios físicos anteriores automaticamente ao novo binário.
