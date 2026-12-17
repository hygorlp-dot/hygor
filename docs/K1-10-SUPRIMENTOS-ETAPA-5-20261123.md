# K1-10 · Suprimentos do orçamento ao recebimento

Etapa 5 do roadmap de Orçamento e Planejamento. Consulta autenticada à empresa MRC, obra K1-10, no ERP publicado em 23/11/2026. Nenhuma aprovação, solicitação, emissão de pedido ou movimentação foi submetida.

| Ponto auditado | Evidência |
| --- | --- |
| Marcos e Curva A | Fonte V1 do orçamento de planejamento em rascunho, com 15 insumos analíticos identificados. Indicador Itens A em zero e geração de planos indisponível. O perfil visível indicava 35 dias úteis. Sem planos por item, esse prazo é um parâmetro de referência. |
| Sapatas | Necessidade no cronograma em 11/11/2026. Quatro linhas pendentes, incluindo 196 kg de armação CA-50 de 10 mm, 12,07 m³ de concretagem e 20,68 m² de forma. Preparar solicitação em Compras estava desabilitado. |
| Vigas baldrame | Necessidade em 24/12/2026. Cinco linhas pendentes, incluindo armações CA-60 de 5 mm (109 kg) e CA-50 de 10 mm (364 kg), 5,52 m³ de concretagem e 58,45 m² de forma. |
| Compras | K1-10 foi selecionada em Obra em foco e no filtro da tela. Solicitar, Cotar, Aprovações, Pedidos e Receber mostraram zero. As listas de Solicitações e Pedidos confirmaram a ausência de registros para a obra. |

As quantidades são as referências técnicas exibidas, na unidade do serviço. Uma linha de concretagem pode incluir produção ou aplicação e uma linha de forma pode incluir fabricação, reutilização e montagem. Quantidade de compra exige desdobramento da composição, confirmação do material e da unidade de fornecimento e revisão do estoque. Não foi estimada compra nem adotado vínculo por descrição. O alerta publicado agrupa vínculo e unidade, portanto a causa por linha precisa ser conferida no orçamento.

## Ajuste local

Em Planejamento, Materiais e compras mostra primeiro a ação sobre a solicitação da etapa. A lista Pedidos da etapa usa a identidade da solicitação e da obra. Mantém o acesso ao pedido depois do recebimento, mostra a próxima remessa pendente quando disponível e sinaliza saldo sem previsão ou recebimento sem data. Abrir pedido usa a ficha de Compras existente. As quantidades e a unidade de cada recebimento podem ser conferidas nessa ficha. Estoque livre e outros pedidos do material continuam sendo uma consulta da obra inteira.

Os campos compartilhados usam as superfícies do tema ao receber foco ou ao passar o ponteiro. A ajuda e o manual incluem a trilha de consulta.

## Integração financeira

Necessidade e orçamento são previsão. Solicitação e pedido identificam a demanda e o compromisso. Recebimento movimenta estoque. O custo reconhecido e a baixa financeira seguem suas próprias origens no razão. Os testes de recebimento e integração confirmam que estoque pode mudar no fluxo simulado sem gerar custo ou saída de caixa. A melhoria somente consulta registros e conserva as regras de permissão, estoque, reconhecimento e pagamento.

## Homologação real pendente

Conferir as composições dos grupos prioritários na revisão usada para controle, validar unidades e vínculos e só então revisar datas na Curva A. A etapa atinge o critério de 9,5 quando houver evidência de uma necessidade aprovada, vinculada a uma solicitação, a um pedido e a uma remessa ou recebimento, conferidos por Engenharia e Compras. A K1-10 consultada ainda não oferece essa cadeia.

## Validação local

- Passaram 65 testes Vitest de necessidade, solicitações, pedidos, remessas e recebimento. Passaram quatro cenários Playwright no build local, em Preciso (1440 px) e Noite (390 px). Foram revistos o atalho do pedido recebido, a troca de obra, o contraste mínimo de 4,5 do seletor e as capturas nos dois temas.
- `npm run validate:local` passou em lint, arquitetura, tipos e compilação. O manual foi regenerado e sincronizado. O detector do Impeccable não apontou desvios no painel.
- A verificação de bundle reprovou com 1.896.801 bytes gzip, 5.473 acima do teto. O build validado na etapa anterior já estava 4.489 bytes acima. O limite foi preservado. Nenhuma alteração foi publicada.
