# Publicação de usabilidade — 15/11/2026

Pacote isolado de `dpl_HjA3Mb8hbs5MWsFueDoYXy1Wmv52`, mantendo os 1.335 arquivos do manifesto publicado. Nove arquivos existentes foram atualizados e três padrões de interface adicionados; os outros 1.326 mantêm os mesmos hashes. API, servidor, políticas de OneDrive, upload/exclusão em lote, histórico e permissões permanecem byte a byte como publicados. O workspace principal não foi substituído.

Inclui navegação da obra, destino de faturamento, contexto de documentos, busca de serviços, explicação dos percentuais, ferramentas expansíveis, lista inicial móvel de terceirizados, filtros do quadro, consulta de equipe, ajuda e manual. Não inclui funcionalidades locais não publicadas de outros trabalhos. Não cria fatos de previsão, compromisso, estoque, custo reconhecido, receita ou pagamento no DRE.

Validação do pacote: 92 testes, dez jornadas no navegador em 390px/1440px, dois fluxos de exclusão em lote com proteção e retomada, 209 verificações de inicialização em sessões novas, lint, tipos, manual e design aprovados. Grafo sem ciclos em 883 arquivos. Ajuda/manual publicados continuam com 118 guias e cobertura das 65 abas; não incorporam os guias de funcionalidades locais fora do escopo.

Bundle: 1.903.875 bytes gzip, abaixo do teto vigente de 1.908.736 bytes, sem mudança de limite ou dependência. Uma compilação local do pacote final para validação; um único deployment de produção autorizado. Manifesto e comprovação de preservação em `artifacts/upload-manifest.json` e `artifacts/preservation-report.json`. Nenhum push ou preview necessário.

A verificação de produção conferirá carregamento, assets, responsividade e recusa de API sem autenticação, sem criar nem excluir documentos reais. Testes operacionais desta publicação usam dados fictícios locais; não representam uma nova homologação transacional com dados reais.
