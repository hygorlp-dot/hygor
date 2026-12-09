# K1-10 — Conferência do cronograma · Etapa 3

Consulta de 20/11/2026 no ERP publicado da MRC. Foram lidas 53 linhas do cronograma, das quais 42 são atividades executivas e 11 são resumos. Não houve gravação, replanejamento nem aprovação.

| Verificação | Evidência |
| --- | --- |
| Janela datada | 21/10/2026 a 30/07/2027, com 282 dias corridos transcorridos entre as datas. |
| Caminho crítico exibido | 12 atividades e 55 dias de duração lógica. O motor usa duração em dias úteis e vínculos término-início. A janela datada inclui os intervalos que o indicador lógico não mede. |
| Conectividade | 1 atividade inicial sem predecessora, Preparação do canteiro. 20 atividades sem sucessora registrada. Nenhuma linha observada mostrava conflito de datas com suas predecessoras cadastradas. |
| Calendário | Retirar feriados do cronograma estava marcado. A versão publicada apresenta os sete botões semanais com o mesmo estado visual e lista os feriados como dia e mês. |
| Orçamento | A tela publica R$ 739.528,42 de total planejado e 100% de cobertura sobre rascunho. Seis atividades aparecem como avulsas no campo de valor. Cobertura financeira agregada não demonstra correspondência por serviço. |
| Linha de base | Nenhuma versão registrada. A preparação da proposta está bloqueada até haver orçamento de controle aprovado e bloqueado. |

## Caminho crítico reconstruído

A rede foi refeita em memória com as predecessoras, sucessoras e durações visíveis. Os nomes repetidos foram conferidos pelos vínculos recíprocos. Foram processadas as 42 atividades sem ambiguidade pendente. O recálculo coincidiu com o indicador do ERP.

**Preparação do canteiro → Muros laterais → Locação de obra → Movimento de terra → Vigas baldrame → Lajes de 31/03/2027 → Alvenaria da cobertura → Sistema hidráulico → Sanitário/drenagem → Instalação de caixas elétricas → Enfiação elétrica → Instalação de quadros.**

O caminho lógico termina em **Instalação de quadros**, em 26/05/2027 no calendário exibido. O último término datado é **Limpeza e paisagismo**, em 30/07/2027. Na rede vigente, a folga total calculada é de **28 dias em Pilares do térreo**, **29 dias em Vigas do térreo** e **23 dias em Alvenaria do térreo**. Essas folgas dependem dos vínculos existentes e devem ser recalculadas após fechar a sequência técnica.

## Vínculos prioritários para conferência

1. **Estrutura do térreo.** Pilares, vigas e lajes declaram **Vigas baldrame** como única predecessora. Pilares e vigas terminam sem sucessora, enquanto a laje libera Alvenaria do primeiro pavimento. Esta folga aparente não demonstra que a execução pode ocorrer independentemente. Conferir frentes, liberação da concretagem e seções antes de registrar a antecedência entre pilares, vigas e lajes. O mesmo padrão reaparece nas atividades homônimas de outros pavimentos.
2. **Alvenaria do térreo.** A atividade começa em **19/01/2027**, com **Pilares da fundação** como única predecessora. Confira qual frente de estrutura precisa estar liberada e como a alvenaria se relaciona com instalações e revestimentos. A inexistência de alerta de data só se refere aos vínculos que já existem.
3. **Cobertura e fechamento.** Nenhuma atividade de impermeabilização da cobertura está visível, embora a R02 inclua manta e regularização com **R$ 54.374,90 com BDI**. Esquadrias só depende de Alvenaria da cobertura e libera Limpeza e paisagismo. Quebrar fabricação, entrega e instalação em marcos ou atividades verificáveis, conforme o plano de suprimentos. Conferir também a sequência dos acabamentos e testes até a entrega final.
4. **Calendário e feriados.** Tubulações enterradas está datada de **01/01/2027 a 07/01/2027**, com quatro dias trabalhados na coluna. A presença do feriado na fronteira do intervalo exige distinguir a data registrada do primeiro dia efetivo de trabalho. Revisar registros dessa natureza antes de congelar a versão.
5. **Serviços e custo.** Conferir a ligação por item e etapa da versão aprovada. As seis linhas avulsas são quatro atividades de instalação elétrica, Mão de obra e Revestimentos especiais. O rótulo informa ausência de custo no resumo da atividade e não basta para afirmar que inexiste vínculo. Não distribuir automaticamente o pacote de esquadrias nem os custos da cobertura.

## Critério para congelar

Conferir a R02 e aprovar o orçamento de controle para a finalidade escolhida. Confirmar o calendário e revisar os vínculos com a Engenharia. Ligar as frentes executivas aos marcos de conclusão aplicáveis. Resolver serviços sem tarefa ou com alocação duplicada. Recalcular caminho crítico e folgas a partir das dependências conferidas, e então usar o fluxo de proposta e aprovação de linha de base.

A correção local do calendário evidencia os dias selecionados também para tecnologia assistiva e mostra o ano dos feriados. O comportamento de salvar, as permissões e a regra de cálculo permanecem os mesmos. Consultar o calendário e revisar os vínculos não criam custo, compromisso, pagamento ou lançamento no DRE.

## Validação local

Passaram 61 testes de domínio e integração da linha de base e seis casos Playwright no tema Preciso (1440 px) e Noite (390 px), incluindo a distinção visual dos dias selecionados e a operação por teclado. A validação local passou em lint, arquitetura, tipos, design e compilação. Após a revisão final da ajuda, o manual e o build foram checados novamente. O bundle final totalizou 1.891.270 bytes gzip, abaixo do teto de 1.891.328 bytes.
