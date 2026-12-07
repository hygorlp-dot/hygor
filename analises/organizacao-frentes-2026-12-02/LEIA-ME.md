# Organização das frentes do MARCELL

Inventário de 02/12/2026. Checkout principal em `C:/dev/repositorio-mrc`. Base usada para verificar incorporação de commits `d712bfd3`. A lista de [worktrees](worktrees.csv) registra o commit, a branch e o estado local de cada ambiente em `C:/dev/releases`.

Foram conferidas 117 worktrees registradas, das quais 96 tiveram o estado local verificado em `C:/dev/releases`. O checkout principal tinha 440 alterações em arquivos rastreados. Entre os arquivos não rastreados, havia 41,906 entradas em `artifacts` e 296 em `output`. Os números são uma fotografia desta revisão.

## O que está incorporado ou merece ser preservado

| Frente | Evidência | Destino |
| --- | --- | --- |
| Documentos do movimento | Entrega local isolada em `mrc-documentos-movimento-20261202`, com validação de permissões e DRE. | Guardar como referência da publicação. |
| Carteira financeira por obra, checklist e proteção da frota | Os commits da carteira e do checklist estão na base. A correção de desligamento do RH aparece como patch equivalente na base (`55d1c7c3` e `dcb2f15d`). | Preservar os arquivos locais adicionais. Arquivar as cópias de trabalho após separar evidências e mudanças próprias. |
| Financeiro e Conciliação | Saldo OFX `6d9c6810`, revisão integrada de duplicidades `7d265014` e perfil Financeiro de Suprimentos `010c3054` estão na base. A revisão avulsa de duplicidades `f2ca1440` ainda tem um patch distinto. | Usar a versão integrada como referência. Comparar o patch avulso e os arquivos locais antes de descartar a cópia. |
| Obras, Planejamento, Orçamento, Ponto, Folha, Compras, interface e empresas | O checkout principal contém alterações e arquivos novos misturados nessas áreas. A presença local indica trabalho preservado. | Separar por fluxo e validar na base atual antes de publicar ou excluir código, testes, migrações ou manuais. |

## Candidatos à limpeza

1. **Worktrees limpas e já incorporadas**. 24 são candidatas a remover a pasta de trabalho após conferir se não há processo usando a pasta ou configuração ignorada que valha guardar. Exemplos `dre-conciliacao-baseline-20261202` e `mrc-saldo-ofx-baseline-20261202`. Preserve a branch ou o commit de referência.
2. **Saídas de compilação reproduzíveis**. Priorize `artifacts/bundle-reduction` e os subdiretórios de compilação em `artifacts/financeiro`, após preservar os relatórios finais e os casos de regressão. Foram identificados 20,067 arquivos em pastas `assets` ou `dist`, ou com extensão de mapa, em `artifacts` e `output`. Verifique referências de cada pasta antes de excluir.
3. **Capturas, relatórios e evidências**. Arquive os resultados finais de homologação, os registros de erro e os documentos originais. As cópias intermediárias sem referência podem ser descartadas após a conferência. Trate dados reais e anexos como material sensível.
4. **Configuração local e alterações únicas**. Preserve os diretórios sinalizados no CSV com mudanças, evidências, bloqueio ou commits que exigem comparação. Uma worktree vazia no status pode ter arquivos ignorados.

Nenhum arquivo ou branch foi excluído nesta revisão. O inventário fica fora da entrega publicada.

## Publicação desta sessão

A ficha de Documentos do movimento foi publicada em um único deploy da versão isolada, commit `33e22817`. O domínio principal aponta para esse deploy. A página inicial e o arquivo da ficha retornaram HTTP 200. O acesso à API documental sem sessão retornou HTTP 401. A publicação não inclui os arquivos deste inventário.

## Arquivamento e limpeza executados em 02/12/2026

As 24 worktrees foram movidas para C:/dev/releases/_arquivo-worktrees-2026-12-02 e continuam registradas no Git. Os commits, as branches e o estado limpo foram reconferidos. [Origem e destino](arquivo-worktrees.csv).

Foram excluídos 4.843 arquivos gerados por Vite em 22 builds, somando 616.019.245 bytes. A conferência incluiu referências por caminho e por nomes exclusivos dos arquivos gerados, processos da máquina e arquivos rastreados. Outros 140 candidatos da varredura foram preservados por referência ou associação com evidências. Capturas, relatórios, dados e alterações locais foram preservados. [Decisões](decisoes-de-limpeza.csv) · [Arquivos excluídos](arquivos-de-build-excluidos.csv).

## Limpeza de temporários e testes antigos

Foram removidos 311 arquivos, somando 80,6 MiB. A lista cobre caches reproduzíveis de ferramentas, capturas e traces intermediários de casos com execução final preservada, e marcadores automáticos antigos. Foram preservados os testes versionados, os diagnósticos em Markdown, as evidências finais, os caches em uso ou recentes e o PDF sem identificação chamado NUL. [Arquivos excluídos](temporarios-e-testes-excluidos.csv).
