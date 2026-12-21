import {
  FINANCIAL_COMMAND_ROLES,
  GRANTABLE_FINANCIAL_COMMANDS,
  GRANTABLE_OPERATIONAL_COMMANDS,
  OPERATIONAL_COMMAND_ROLES,
} from "./command-role-policy.js";

// Metadados visuais (nome, área, abas e seções mínimas de leitura) dos comandos
// elegíveis. A autorização e a elegibilidade derivam sempre de command-role-policy.js.
// Formato: [label, area, requiredTabs, readSections?]
const COMMAND_META = {
  // Financeiro (motor canônico)
  CREATE_FINANCIAL_TITLE: ["Criar título financeiro", "Financeiro", ["fin"], ["obras"]],
  REGISTER_SETTLEMENT: ["Registrar baixa no razão financeiro", "Financeiro", ["fin"], ["obras"]],
  REVERSE_SETTLEMENT: ["Estornar baixa no razão financeiro", "Financeiro", ["fin"], ["obras"]],

  // Financeiro (operacional)
  BASE_CONTABIL_IMPORTADA: ["Importar base contábil", "Financeiro", ["fin"], ["obras"]],
  BASE_CONTABIL_CONFERIDA: ["Conferir base contábil", "Financeiro", ["fin"], ["obras"]],
  ORIGEM_FECHAMENTO_CORRIGIDA: ["Corrigir origem de fechamento", "Financeiro", ["fin"], ["obras"]],
  APROPRIACAO_CUSTO_SALVA: ["Salvar apropriação de custo", "Financeiro", ["fin"], ["obras", "orcamentos"]],
  PREVISAO_CONCLUSAO_SALVA: ["Salvar previsão de conclusão", "Financeiro", ["fin"], ["obras", "orcamentos"]],
  VINCULO_PREVISAO_TERCEIRO_SALVO: ["Vincular compromisso à previsão", "Financeiro", ["fin"], ["obras", "orcamentos"]],
  RECEBIMENTO_MANUAL_CRIADO: ["Registrar recebimento manual", "Financeiro", ["fin"], ["obras", "payments"]],
  RECEBIMENTO_MANUAL_ESTORNADO: ["Estornar recebimento manual", "Financeiro", ["fin"], ["obras", "payments"]],
  MEDICAO_FINANCEIRA_SALVA: ["Salvar medição a faturar", "Financeiro", ["medicoes"], ["obras", "medicoes"]],
  MEDICOES_FINANCEIRAS_GERADAS: ["Gerar medições a faturar", "Financeiro", ["medicoes"], ["obras", "medicoes"]],
  MEDICAO_FINANCEIRA_CANCELADA: ["Cancelar medição a faturar", "Financeiro", ["medicoes"], ["obras", "medicoes"]],
  RECEBIMENTOS_MEDICAO_ALTERADOS: ["Alterar recebimentos de medição", "Financeiro", ["medicoes"], ["obras", "medicoes"]],
  ADMINISTRACAO_MEDICAO_FECHADA: ["Fechar taxa de administração da medição", "Financeiro", ["medicoes"], ["obras", "medicoes"]],
  MEDICAO_TECNICA_FATURADA: ["Faturar medição técnica", "Financeiro", ["medicoes"], ["obras", "medicoes", "medicoesObra"]],
  DESPESA_OBRA_CRIADA: ["Lançar despesa da obra", "Financeiro", ["dre"], ["obras", "outrasDesp", "categoriasDesp"]],
  DESPESA_OBRA_VENCIMENTO_DEFINIDO: ["Definir vencimento de despesa da obra", "Financeiro", ["fin"], ["obras", "outrasDesp"]],
  DESPESA_OBRA_CANCELADA: ["Cancelar despesa da obra", "Financeiro", ["dre"], ["obras", "outrasDesp"]],
  DESPESA_EMPRESA_SALVA: ["Salvar despesa da empresa", "Financeiro", ["dre_emp"], ["despesasEmpresa", "categoriasDesp"]],
  DESPESA_EMPRESA_CANCELADA: ["Cancelar despesa da empresa", "Financeiro", ["dre_emp"], ["despesasEmpresa"]],
  DESPESAS_EMPRESA_RECORRENTES_REPLICADAS: ["Replicar despesas recorrentes da empresa", "Financeiro", ["dre_emp"], ["despesasEmpresa"]],
  MOVIMENTO_CAIXA_OBRA_CRIADO: ["Registrar movimento no caixa da obra", "Financeiro", ["caixa"], ["obras", "caixaObra"]],
  MOVIMENTO_CAIXA_OBRA_CANCELADO: ["Cancelar movimento no caixa da obra", "Financeiro", ["caixa"], ["obras", "caixaObra"]],
  ADIANTAMENTO_PEDIDO_ALOCADO: ["Alocar adiantamento de pedido", "Financeiro", ["fin"], ["obras", "pedidos", "notasFiscais"]],
  PAGAMENTO_OBRIGACAO_REGISTRADO: ["Registrar pagamento de obrigação", "Financeiro", ["fin"], ["obras", "pedidos", "notasFiscais"]],
  PAGAMENTO_COMPRA_RECLASSIFICADO: ["Reclassificar pagamento de compra", "Financeiro", ["fin"], ["obras", "pedidos", "notasFiscais"]],
  PAGAMENTO_OBRIGACAO_ESTORNADO: ["Estornar pagamento de obrigação", "Financeiro", ["fin"], ["obras", "pedidos", "notasFiscais"]],
  COMPROVANTE_PAGAMENTO_ANEXADO: ["Anexar comprovante de pagamento", "Financeiro", ["fin"], ["obras", "pedidos", "notasFiscais"]],
  COMPRA_CANCELADA: ["Cancelar compra", "Financeiro", ["cmp"], ["obras", "pedidos", "notasFiscais"]],
  NOTA_FISCAL_SALVA: ["Salvar nota fiscal", "Financeiro", ["fin"], ["obras", "notasFiscais", "fornecedores"]],
  NOTA_FISCAL_APROVADA: ["Aprovar nota fiscal (conferência fiscal)", "Financeiro", ["fin"], ["obras", "notasFiscais", "fornecedores"]],
  NOTA_FISCAL_REJEITADA: ["Rejeitar nota fiscal", "Financeiro", ["fin"], ["obras", "notasFiscais", "fornecedores"]],
  ADITIVO_CONTRATO_SALVO: ["Salvar aditivo contratual da obra", "Financeiro", ["obras"], ["obras"]],
  ADITIVO_CONTRATO_CANCELADO: ["Cancelar aditivo contratual da obra", "Financeiro", ["obras"], ["obras"]],

  // Conciliação bancária
  DOCUMENTO_MOVIMENTO_REGISTRADO: ["Registrar documento no movimento bancário", "Conciliação", ["conc"], ["transacoes"]],
  TRANSACOES_BANCARIAS_IMPORTADAS: ["Importar extrato bancário", "Conciliação", ["conc"], ["transacoes"]],
  TRANSACOES_BANCARIAS_IGNORADAS: ["Ignorar transações bancárias", "Conciliação", ["conc"], ["transacoes"]],
  TRANSACOES_BANCARIAS_REABERTAS: ["Reabrir transações bancárias", "Conciliação", ["conc"], ["transacoes"]],

  // Terceirizados
  PAGAMENTO_TERCEIRO_REGISTRADO: ["Registrar pagamento de terceirizado", "Terceirizados", ["terc"], ["obras", "terceirizados", "pagsTerceiros"]],
  PAGAMENTO_TERCEIRO_ESTORNADO: ["Estornar pagamento de terceirizado", "Terceirizados", ["terc"], ["obras", "terceirizados", "pagsTerceiros"]],
  MEDICAO_TERCEIRO_REGISTRADA: ["Registrar medição de terceirizado", "Terceirizados", ["terc"], ["obras", "terceirizados", "medicoesTerc"]],
  MEDICAO_TERCEIRO_CANCELADA: ["Cancelar medição de terceirizado", "Terceirizados", ["terc"], ["obras", "terceirizados", "medicoesTerc"]],
  MEDICAO_TERCEIRO_PAGA: ["Pagar medição de terceirizado", "Terceirizados", ["terc"], ["obras", "terceirizados", "medicoesTerc", "pagsTerceiros"]],
  GARANTIA_TERCEIRO_DEFINIDA: ["Definir garantia técnica de terceirizado", "Terceirizados", ["fin", "terc"], ["obras", "terceirizados", "medicoesTerc"]],
  GARANTIA_TERCEIRO_LIBERADA: ["Liberar garantia técnica de terceirizado", "Terceirizados", ["fin", "terc"], ["obras", "terceirizados", "medicoesTerc"]],
  GARANTIA_TERCEIRO_PAGA: ["Pagar garantia técnica de terceirizado", "Terceirizados", ["fin", "terc"], ["obras", "terceirizados", "medicoesTerc", "pagsTerceiros"]],
  MEDICAO_TERCEIRO_APROVADA: ["Aprovar medição de terceirizado", "Terceirizados", ["terc"], ["obras", "terceirizados", "medicoesTerc"]],
  MEDICAO_TERCEIRO_REJEITADA: ["Rejeitar medição de terceirizado", "Terceirizados", ["terc"], ["obras", "terceirizados", "medicoesTerc"]],
  MEDICAO_TERCEIRO_REENVIADA: ["Reenviar medição de terceirizado", "Terceirizados", ["terc"], ["obras", "terceirizados", "medicoesTerc"]],
  NOTA_MEDICAO_TERCEIRO_VINCULADA: ["Vincular nota à medição de terceirizado", "Terceirizados", ["terc"], ["obras", "terceirizados", "medicoesTerc", "notasFiscais"]],
  ETAPAS_CONTRATO_TERCEIRO_SALVAS: ["Salvar etapas do contrato de terceirizado", "Terceirizados", ["terc"], ["obras", "terceirizados"]],

  // Compras e Estoque
  PEDIDO_RECEBIMENTO_REGISTRADO: ["Registrar recebimento de pedido", "Compras e Estoque", ["cmp"], ["obras", "pedidos", "estoque", "movEstoque"]],
  COMPRA_REALIZADA_REGISTRADA: ["Registrar compra já realizada", "Compras e Estoque", ["cmp"], ["obras", "pedidos", "fornecedores", "materiais"]],
  PEDIDO_COMPRA_SALVO: ["Salvar pedido de compra", "Compras e Estoque", ["cmp"], ["obras", "pedidos", "fornecedores", "materiais"]],
  APROVACAO_DECIDIDA: ["Decidir etapa de aprovação elegível", "Compras e Estoque", ["aprov_pend"], ["obras", "solicitacoesCompra", "pedidos"]],
  SOLICITACAO_COMPRA_SALVA: ["Salvar solicitação de compra", "Compras e Estoque", ["cmp"], ["obras", "solicitacoesCompra", "materiais"]],
  SOLICITACAO_COMPRA_CANCELADA: ["Cancelar solicitação de compra", "Compras e Estoque", ["cmp"], ["obras", "solicitacoesCompra"]],
  SOLICITACAO_COMPRA_EM_ANALISE: ["Assumir análise de solicitação", "Compras e Estoque", ["cmp"], ["obras", "solicitacoesCompra"]],
  SOLICITACAO_COMPRA_CONTATO_REGISTRADO: ["Registrar contato com fornecedor", "Compras e Estoque", ["cmp"], ["obras", "solicitacoesCompra", "fornecedores"]],
  FORNECEDOR_SALVO: ["Cadastrar ou editar fornecedor", "Compras e Estoque", ["fornecedores"], ["fornecedores"]],
  CONTRATO_FORNECIMENTO_SALVO: ["Salvar contrato de fornecimento", "Compras e Estoque", ["cmp"], ["contratosFornecimento", "fornecedores"]],
  CONTRATO_FORNECIMENTO_ENCERRADO: ["Encerrar contrato de fornecimento", "Compras e Estoque", ["cmp"], ["contratosFornecimento"]],
  INSUMO_CATALOGO_SALVO: ["Cadastrar ou editar insumo", "Compras e Estoque", ["est"], ["materiais"]],
  PEDIDO_COMPRA_GERADO_COTACAO: ["Gerar pedido a partir da cotação", "Compras e Estoque", ["cmp"], ["obras", "cotacoes", "pedidos", "fornecedores"]],
  RESPOSTA_FORNECEDOR_COTACAO_REVISADA: ["Revisar resposta de fornecedor na cotação", "Compras e Estoque", ["cmp"], ["obras", "cotacoes"]],
  ENVIO_COTACAO_FORNECEDOR_REGISTRADO: ["Registrar envio de cotação ao fornecedor", "Compras e Estoque", ["cmp"], ["obras", "cotacoes"]],
  ENVIO_COTACAO_FORNECEDOR_RETIFICADO: ["Retificar envio de cotação ao fornecedor", "Compras e Estoque", ["cmp"], ["obras", "cotacoes"]],
  MAPA_COTACAO_DECIDIDO: ["Decidir mapa de cotação", "Compras e Estoque", ["cmp"], ["obras", "cotacoes"]],
  DOCUMENTO_PEDIDO_COMPRA_ANEXADO: ["Anexar documento ao pedido", "Compras e Estoque", ["cmp"], ["obras", "pedidos"]],
  PEDIDO_COMPRA_ENVIADO_FORNECEDOR: ["Marcar pedido enviado ao fornecedor", "Compras e Estoque", ["cmp"], ["obras", "pedidos"]],
  PEDIDO_COMPRA_ACEITO_FORNECEDOR: ["Registrar aceite do pedido pelo fornecedor", "Compras e Estoque", ["cmp"], ["obras", "pedidos"]],
  COTACAO_COMPRA_CANCELADA: ["Cancelar cotação de compra", "Compras e Estoque", ["cmp"], ["obras", "cotacoes"]],
  COTACAO_COMPRA_SALVA: ["Salvar cotação de compra", "Compras e Estoque", ["cmp"], ["obras", "cotacoes", "fornecedores", "materiais"]],
  DOCUMENTO_COTACAO_COMPRA_ANEXADO: ["Anexar documento à cotação", "Compras e Estoque", ["cmp"], ["obras", "cotacoes"]],
  MOVIMENTO_ESTOQUE_REGISTRADO: ["Registrar movimento de estoque", "Compras e Estoque", ["est"], ["obras", "materiais", "estoque", "movEstoque"]],
  EXECUCAO_SERVICO_REGISTRADA: ["Registrar execução de serviço no estoque", "Compras e Estoque", ["est"], ["obras", "materiais", "estoque", "movEstoque"]],
  MOVIMENTO_ESTOQUE_ESTORNADO: ["Estornar movimento de estoque", "Compras e Estoque", ["est"], ["obras", "materiais", "estoque", "movEstoque"]],
  TRANSFERENCIA_ESTOQUE_ENVIADA: ["Enviar transferência de material entre obras", "Compras e Estoque", ["est"], ["obras", "materiais", "estoque", "movEstoque"]],
  TRANSFERENCIA_ESTOQUE_RECEBIDA: ["Confirmar chegada de transferência de material", "Compras e Estoque", ["est"], ["obras", "materiais", "estoque", "movEstoque"]],
  COMPOSICAO_SALVA: ["Salvar composição de serviço", "Compras e Estoque", ["est"], ["composicoesEmpresa", "materiais"]],
  COMPOSICAO_EXCLUIDA: ["Excluir composição de serviço", "Compras e Estoque", ["est"], ["composicoesEmpresa"]],

  // Engenharia, Obras e Planejamento
  OBRA_SALVA: ["Editar cadastro da obra", "Engenharia e Obras", ["obras"], ["obras"]],
  MEDICAO_TECNICA_CRIADA: ["Registrar medição técnica", "Engenharia e Obras", ["med"], ["obras", "medicoesObra"]],
  MEDICAO_TECNICA_CANCELADA: ["Cancelar medição técnica", "Engenharia e Obras", ["med"], ["obras", "medicoesObra"]],
  RDO_CAMPO_ALTERADO: ["Registrar ou editar Diário de Obra", "Engenharia e Obras", ["rdo"], ["obras", "rdos"]],
  RDO_CANCELADO: ["Cancelar Diário de Obra", "Engenharia e Obras", ["rdo"], ["obras", "rdos"]],
  AVANCO_FISICO_REGISTRADO: ["Registrar avanço físico", "Engenharia e Obras", ["med"], ["obras", "planos"]],
  AVANCO_FISICO_CANCELADO: ["Cancelar avanço físico", "Engenharia e Obras", ["med"], ["obras", "planos"]],
  BASE_PLANEJAMENTO_PROPOSTA: ["Propor linha de base do planejamento", "Engenharia e Obras", ["plan"], ["obras", "planos"]],
  BASE_PLANEJAMENTO_APROVADA: ["Aprovar linha de base do planejamento", "Engenharia e Obras", ["plan"], ["obras", "planos"]],
  COMPROMISSO_SEMANAL_CRIADO: ["Criar compromisso semanal", "Engenharia e Obras", ["plan"], ["obras", "planos"]],
  COMPROMISSO_SEMANAL_CONCLUIDO: ["Concluir compromisso semanal", "Engenharia e Obras", ["plan"], ["obras", "planos"]],
  COMPROMISSO_SEMANAL_LIBERADO: ["Liberar compromisso semanal", "Engenharia e Obras", ["plan"], ["obras", "planos"]],
  LOOKAHEAD_CRIADO: ["Criar janela de lookahead", "Engenharia e Obras", ["plan"], ["obras"]],
  RESTRICAO_LOOKAHEAD_ADICIONADA: ["Adicionar restrição ao lookahead", "Engenharia e Obras", ["plan"], ["obras"]],
  RESTRICAO_LOOKAHEAD_LIBERADA: ["Liberar restrição do lookahead", "Engenharia e Obras", ["plan"], ["obras"]],
  PACOTE_LOOKAHEAD_COMPROMETIDO: ["Comprometer pacote do lookahead", "Engenharia e Obras", ["plan"], ["obras"]],

  // Projetos
  PROJETO_ENGENHARIA_SALVO: ["Salvar projeto de engenharia", "Projetos", ["projetos"], ["obras"]],
  PROJETO_LINK_ADICIONADO: ["Adicionar link ao projeto", "Projetos", ["projetos"], ["obras"]],
  PROJETO_REVISAO_ADICIONADA: ["Adicionar revisão ao projeto", "Projetos", ["projetos"], ["obras"]],
  PROJETO_REVISAO_AVALIADA: ["Avaliar revisão do projeto", "Projetos", ["projetos"], ["obras"]],
  PROJETO_CRONOMETRO_INICIADO: ["Iniciar cronômetro do projeto", "Projetos", ["projetos"], ["obras"]],
  PROJETO_CRONOMETRO_PAUSADO: ["Pausar cronômetro do projeto", "Projetos", ["projetos"], ["obras"]],
  PROJETO_HORAS_AJUSTADAS: ["Ajustar horas do projeto", "Projetos", ["projetos"], ["obras"]],
  PROJETO_ATIVIDADE_SALVA: ["Salvar atividade do projeto", "Projetos", ["projetos"], ["obras"]],
  PROJETO_CARTAO_MOVIDO: ["Mover cartão do projeto", "Projetos", ["projetos"], ["obras"]],
  PROJETO_ATIVIDADE_MOVIDA: ["Mover atividade do projeto", "Projetos", ["projetos"], ["obras"]],
  PROJETO_CHECKLIST_ALTERADO: ["Alterar checklist do projeto", "Projetos", ["projetos"], ["obras"]],
  PROJETO_COMENTARIO_ADICIONADO: ["Adicionar comentário ao projeto", "Projetos", ["projetos"], ["obras"]],

  // Arquivos
  ARQUIVOS_PASTA_SALVA: ["Criar ou editar pasta de documentos", "Arquivos", ["arquivos"], ["obras"]],
  ARQUIVOS_MODELO_APLICADO: ["Aplicar estrutura padrão de pastas", "Arquivos", ["arquivos"], ["obras"]],
  ARQUIVOS_DOCUMENTO_ADICIONADO: ["Adicionar documento da obra", "Arquivos", ["arquivos"], ["obras"]],
  ARQUIVOS_LOTE_ADICIONADO: ["Enviar documentos em lote", "Arquivos", ["arquivos"], ["obras"]],
  ARQUIVOS_REVISAO_ADICIONADA: ["Adicionar revisão de documento", "Arquivos", ["arquivos"], ["obras"]],
  ARQUIVOS_DOCUMENTO_MOVIDO: ["Mover documento entre pastas", "Arquivos", ["arquivos"], ["obras"]],
  ARQUIVOS_EXCLUSAO_SOLICITADA: ["Solicitar exclusão de documento", "Arquivos", ["arquivos"], ["obras"]],
  ARQUIVOS_EXCLUSAO_CONCLUIDA: ["Concluir exclusão de documento", "Arquivos", ["arquivos"], ["obras"]],

  // Licenciamento
  DOSSIE_ITEM_SALVO: ["Salvar item do dossiê de licenciamento", "Licenciamento", ["licenca"], ["obras", "licencas"]],
  DOSSIE_ANEXO_ADICIONADO: ["Anexar documento ao dossiê de licenciamento", "Licenciamento", ["licenca"], ["obras", "licencas"]],
  DOSSIE_EXPORTACAO_REGISTRADA: ["Registrar exportação do dossiê", "Licenciamento", ["licenca"], ["obras", "licencas"]],
  LICENCA_CHECKLIST_SALVA: ["Salvar checklist de licenciamento", "Licenciamento", ["licenca"], ["obras", "licencas"]],
  CONDOMINIO_SALVO: ["Cadastrar ou editar condomínio", "Licenciamento", ["licenca"], ["condominios"]],

  // Qualidade e Segurança
  CONFERENCIA_CRIADA: ["Criar conferência técnica", "Qualidade e Segurança", ["conferencia"], ["obras", "conferencias"]],
  CONFERENCIA_CANCELADA: ["Cancelar conferência técnica", "Qualidade e Segurança", ["conferencia"], ["obras", "conferencias"]],
  CONFERENCIA_METADADOS_ATUALIZADOS: ["Atualizar dados da conferência", "Qualidade e Segurança", ["conferencia"], ["obras", "conferencias"]],
  CONFERENCIA_CONCLUIDA: ["Concluir conferência técnica", "Qualidade e Segurança", ["conferencia"], ["obras", "conferencias"]],
  CONFERENCIA_REABERTA: ["Reabrir conferência técnica", "Qualidade e Segurança", ["conferencia"], ["obras", "conferencias"]],
  ACHADO_CONFERENCIA_SALVO: ["Registrar achado na conferência", "Qualidade e Segurança", ["conferencia"], ["obras", "conferencias"]],
  ACHADO_CONFERENCIA_CANCELADO: ["Cancelar achado na conferência", "Qualidade e Segurança", ["conferencia"], ["obras", "conferencias"]],
  EVIDENCIA_ACHADO_ADICIONADA: ["Adicionar evidência a achado", "Qualidade e Segurança", ["conferencia"], ["obras", "conferencias"]],
  ACHADO_CONFERENCIA_VALIDADO: ["Validar correção de achado", "Qualidade e Segurança", ["conferencia"], ["obras", "conferencias"]],
  PLANO_QUALIDADE_GERADO: ["Gerar plano de qualidade", "Qualidade e Segurança", ["conferencia"], ["obras", "qualidadeRegistros"]],
  ITEM_QUALIDADE_INSPECIONADO: ["Inspecionar item de qualidade", "Qualidade e Segurança", ["conferencia"], ["obras", "qualidadeRegistros"]],
  NAO_CONFORMIDADE_RESOLVIDA: ["Resolver não conformidade", "Qualidade e Segurança", ["conferencia"], ["obras", "qualidadeRegistros"]],
  FICHA_QUALIDADE_LIBERADA: ["Liberar ficha de qualidade", "Qualidade e Segurança", ["conferencia"], ["obras", "qualidadeRegistros"]],
  FICHA_QUALIDADE_ATUALIZADA: ["Atualizar ficha de qualidade", "Qualidade e Segurança", ["conferencia"], ["obras", "qualidadeRegistros"]],
  APR_SALVA: ["Salvar análise preliminar de risco (APR)", "Qualidade e Segurança", ["conferencia"], ["obras"]],
  PERMISSAO_TRABALHO_SALVA: ["Salvar permissão de trabalho", "Qualidade e Segurança", ["conferencia"], ["obras"]],

  // Equipamentos e Patrimônio
  EQUIPAMENTO_SALVO: ["Cadastrar ou editar equipamento", "Equipamentos e Patrimônio", ["equip"], ["obras", "equipamentos"]],
  EQUIPAMENTO_INATIVADO: ["Inativar equipamento", "Equipamentos e Patrimônio", ["equip"], ["obras", "equipamentos"]],
  PROPRIETARIO_EQUIPAMENTO_SALVO: ["Cadastrar ou editar proprietário de equipamento", "Equipamentos e Patrimônio", ["equip"], ["equipamentos"]],
  CLIENTE_LOCACAO_SALVO: ["Cadastrar ou editar cliente de locação", "Equipamentos e Patrimônio", ["equip_fin"], ["equipamentos", "locacoesEquip"]],
  LOCACAO_EQUIPAMENTO_SALVA: ["Cadastrar ou editar locação de equipamento", "Equipamentos e Patrimônio", ["equip"], ["obras", "equipamentos", "locacoesEquip"]],
  LOCACAO_EQUIPAMENTO_ENCERRADA: ["Encerrar locação de equipamento", "Equipamentos e Patrimônio", ["equip"], ["obras", "equipamentos", "locacoesEquip"]],
  LOCACAO_EQUIPAMENTO_CANCELADA: ["Cancelar locação de equipamento", "Equipamentos e Patrimônio", ["equip"], ["obras", "equipamentos", "locacoesEquip"]],
  LOCACAO_EQUIPAMENTO_ESTADO_ALTERADO: ["Alterar estado da locação", "Equipamentos e Patrimônio", ["equip"], ["obras", "equipamentos", "locacoesEquip"]],
  LOCACAO_EQUIPAMENTO_CHECKLIST_REGISTRADO: ["Registrar checklist de locação", "Equipamentos e Patrimônio", ["equip"], ["obras", "equipamentos", "locacoesEquip"]],
  LOCACAO_EQUIPAMENTO_ADITIVADA: ["Aditivar contrato de locação", "Equipamentos e Patrimônio", ["equip"], ["obras", "equipamentos", "locacoesEquip"]],
  LOCACAO_EQUIPAMENTO_UNIDADE_SUBSTITUIDA: ["Substituir unidade locada", "Equipamentos e Patrimônio", ["equip"], ["obras", "equipamentos", "locacoesEquip"]],
  LOCACAO_EQUIPAMENTO_LINHA_COBRANCA_SALVA: ["Salvar linha de cobrança de locação", "Equipamentos e Patrimônio", ["equip_fin"], ["obras", "equipamentos", "locacoesEquip", "rentalInvoices"]],
  LOCACAO_EQUIPAMENTO_COBRANCA_MEDIDA: ["Medir cobrança de locação", "Equipamentos e Patrimônio", ["equip_fin"], ["obras", "equipamentos", "locacoesEquip", "rentalInvoices"]],
  LOCACAO_EQUIPAMENTO_FATURA_EMITIDA: ["Emitir fatura de locação", "Equipamentos e Patrimônio", ["equip_fin"], ["obras", "equipamentos", "locacoesEquip", "rentalInvoices"]],
  LOCACAO_EQUIPAMENTO_DESCONTO_REVISADO: ["Revisar desconto de fatura de locação", "Equipamentos e Patrimônio", ["equip_fin"], ["obras", "equipamentos", "locacoesEquip", "rentalInvoices"]],
  LOCACAO_EQUIPAMENTO_RECEBIMENTO_VINCULADO: ["Vincular recebimento à fatura de locação", "Equipamentos e Patrimônio", ["equip_fin"], ["obras", "equipamentos", "locacoesEquip", "rentalInvoices"]],
  MANUTENCAO_EQUIPAMENTO_SALVA: ["Registrar manutenção de equipamento", "Equipamentos e Patrimônio", ["equip"], ["obras", "equipamentos", "manutencoesEquip"]],
  MANUTENCAO_EQUIPAMENTO_CANCELADA: ["Cancelar manutenção de equipamento", "Equipamentos e Patrimônio", ["equip"], ["obras", "equipamentos", "manutencoesEquip"]],
  EQUIPAMENTO_TRANSFERIDO: ["Transferir equipamento entre obras", "Equipamentos e Patrimônio", ["equip"], ["obras", "equipamentos", "transferenciasEquip"]],
  RESERVA_EQUIPAMENTO_SALVA: ["Salvar reserva de equipamento", "Equipamentos e Patrimônio", ["equip"], ["obras", "equipamentos"]],
  RESERVA_EQUIPAMENTO_CANCELADA: ["Cancelar reserva de equipamento", "Equipamentos e Patrimônio", ["equip"], ["obras", "equipamentos"]],
  INDISPONIBILIDADE_EQUIPAMENTO_SALVA: ["Registrar indisponibilidade de equipamento", "Equipamentos e Patrimônio", ["equip"], ["obras", "equipamentos"]],
  INDISPONIBILIDADE_EQUIPAMENTO_CANCELADA: ["Cancelar indisponibilidade de equipamento", "Equipamentos e Patrimônio", ["equip"], ["obras", "equipamentos"]],
  PATRIMONIO_EMPRESA_SALVO: ["Salvar item de patrimônio", "Equipamentos e Patrimônio", ["patrimonio"], ["companyAssets"]],
  PATRIMONIO_EMPRESA_IMPORTADO_NF: ["Importar patrimônio por nota fiscal", "Equipamentos e Patrimônio", ["patrimonio"], ["companyAssets"]],
  PATRIMONIO_EMPRESA_MOVIMENTADO: ["Movimentar item de patrimônio", "Equipamentos e Patrimônio", ["patrimonio"], ["companyAssets"]],
  PATRIMONIO_EMPRESA_STATUS_ALTERADO: ["Alterar situação de item de patrimônio", "Equipamentos e Patrimônio", ["patrimonio"], ["companyAssets"]],

  // Recursos Humanos e Folha
  RESCISAO_TRABALHISTA_CRIADA: ["Registrar rescisão trabalhista", "RH e Folha", ["resc"], ["obras", "employees", "rescisoes"]],
  RESCISAO_TRABALHISTA_CANCELADA: ["Cancelar rescisão trabalhista", "RH e Folha", ["resc"], ["obras", "employees", "rescisoes"]],
  FUNCIONARIO_SALVO: ["Cadastrar ou editar funcionário", "RH e Folha", ["equipe"], ["obras", "employees"]],
  FUNCIONARIO_MODALIDADE_DEFINIDA: ["Definir modalidade de pagamento do funcionário", "RH e Folha", ["equipe"], ["obras", "employees"]],
  ADIANTAMENTO_FOLHA_CRIADO: ["Registrar adiantamento salarial", "RH e Folha", ["folha"], ["obras", "employees", "advances"]],
  ADIANTAMENTO_FOLHA_CANCELADO: ["Cancelar adiantamento salarial", "RH e Folha", ["folha"], ["obras", "employees", "advances"]],
  QUINZENA_FOLHA_FECHADA: ["Fechar quinzena da folha", "RH e Folha", ["folha"], ["obras", "employees", "attendance", "titulosFolha"]],
  QUINZENA_FOLHA_REABERTA: ["Reabrir quinzena da folha", "RH e Folha", ["folha"], ["obras", "employees", "attendance", "titulosFolha"]],
  TITULO_FOLHA_CLT_CRIADO: ["Gerar título CLT a pagar", "RH e Folha", ["folha"], ["obras", "employees", "titulosFolha"]],
  TITULO_FOLHA_CLT_CANCELADO: ["Cancelar título CLT a pagar", "RH e Folha", ["folha"], ["obras", "employees", "titulosFolha"]],

  // Comercial
  COMERCIAL_INSTRUMENTO_SALVO: ["Salvar contrato comercial", "Comercial", ["com_deals", "com_contratos"], ["obras"]],
  COMERCIAL_INSTRUMENTO_REVISAO: ["Enviar contrato comercial para revisão", "Comercial", ["com_deals", "com_contratos"], ["obras"]],
  COMERCIAL_INSTRUMENTO_OBRA: ["Vincular obra ao contrato comercial", "Comercial", ["com_deals", "com_contratos"], ["obras"]],
  COMERCIAL_INSTRUMENTO_NOVA_REVISAO: ["Abrir nova revisão do contrato comercial", "Comercial", ["com_deals", "com_contratos"], ["obras"]],
  CONTRATO_COMERCIAL_ATIVADO: ["Ativar contrato comercial", "Comercial", ["com_deals", "com_contratos"], ["obras", "comercial"]],
};

const AREA_ORDER = [
  "Financeiro",
  "Conciliação",
  "Compras e Estoque",
  "Terceirizados",
  "Engenharia e Obras",
  "Projetos",
  "Arquivos",
  "Equipamentos e Patrimônio",
  "Qualidade e Segurança",
  "Licenciamento",
  "RH e Folha",
  "Comercial",
  "Outros",
];

const humanizeCommand = type => type
  .toLowerCase()
  .split("_")
  .filter(Boolean)
  .map((part, index) => (index === 0 ? part[0].toUpperCase() + part.slice(1) : part))
  .join(" ");

const buildEntry = (type, roles, kind) => {
  const meta = COMMAND_META[type];
  return {
    type,
    label: meta?.[0] || humanizeCommand(type),
    area: meta?.[1] || "Outros",
    requiredTabs: meta?.[2] ? [...meta[2]] : [],
    readSections: meta?.[3] ? [...meta[3]] : [],
    defaultRoles: [...roles],
    kind,
  };
};

export function buildGrantableCommandCatalog() {
  const entries = [
    ...Object.entries(FINANCIAL_COMMAND_ROLES)
      .filter(([type]) => GRANTABLE_FINANCIAL_COMMANDS.has(type))
      .map(([type, roles]) => buildEntry(type, roles, "financial")),
    ...Object.entries(OPERATIONAL_COMMAND_ROLES)
      .filter(([type]) => GRANTABLE_OPERATIONAL_COMMANDS.has(type))
      .map(([type, roles]) => buildEntry(type, roles || [], "operational")),
  ];
  return entries.sort((left, right) => {
    const areaDiff = AREA_ORDER.indexOf(left.area) - AREA_ORDER.indexOf(right.area);
    return areaDiff || left.label.localeCompare(right.label, "pt-BR");
  });
}

export const COMMAND_CATALOG_BY_TYPE = new Map(
  buildGrantableCommandCatalog().map(item => [item.type, item]),
);

export const hasCommandMetadata = type => Boolean(COMMAND_META[type]);

export function requiredSectionsForGrantedCommands(user, canAccessTab = () => false) {
  if (!user || user.active === false || !Array.isArray(user.grantedCommands)) return [];
  const sections = new Set();
  for (const type of user.grantedCommands) {
    const entry = COMMAND_CATALOG_BY_TYPE.get(type);
    if (!entry) continue;
    const hasRequiredTab = !entry.requiredTabs.length || entry.requiredTabs.some(tab => canAccessTab(tab));
    if (!hasRequiredTab) continue;
    for (const section of entry.readSections) sections.add(section);
  }
  return [...sections];
}
