// Revisão local da tela Ponto eletrônico (app) com aparelhos sintéticos: fila
// informada, fila vazia, batidas arquivadas e aplicativo antigo. Nada sai da
// página: as chamadas a /api/data são respondidas aqui.
import React from 'react';
import {createRoot} from 'react-dom/client';
import '../../src/index.css';
import {abrirSessao} from '../../src/api.js';
import {ThemeProvider} from '../../src/design-system/theme/ThemeProvider.jsx';
import PontoEletronicoView from '../../src/domains/ponto-eletronico/components/PontoEletronicoView.jsx';

const agora = Date.now(), ha = min => new Date(agora - min * 60000).toISOString();
const aparelho = (id, nome, extra) => ({ id, obraId: 'a', nome, status: 'ativo', appVersao: '1.1.5 (31)', ultimoContatoEm: ha(2), ultimoGps: null,
  estabelecimentoId: 'e1', ultimaSequenciaLocal: 42, ultimaSequenciaLegada: 0, criadoEm: ha(9000), criadoPor: 'rh', revogadoEm: null,
  aparelho: { marca: 'Samsung', modelo: 'Galaxy A15', android: '15' }, ...extra });
const dispositivos = [
  aparelho('d1', 'Portaria principal', { aparelho: { marca: 'Samsung', modelo: 'Galaxy A15', android: '15', fila: { pendentes: 0, fotos: 0, fotosComProblema: 0, arquivadasSemEnvio: 0, em: ha(2) } } }),
  aparelho('d2', 'Almoxarifado', { ultimoContatoEm: ha(190), aparelho: { marca: 'Motorola', modelo: 'Moto G54', android: '14', fila: { pendentes: 30, fotos: 12, fotosComProblema: 0, arquivadasSemEnvio: 0, em: ha(190) } } }),
  aparelho('d3', 'Canteiro bloco B com nome comprido para conferir a quebra', { aparelho: { marca: 'Samsung', modelo: 'Galaxy Tab A9', android: '15', fila: { pendentes: 1, fotos: 0, fotosComProblema: 0, arquivadasSemEnvio: 2, em: ha(4) } } }),
  aparelho('d4', 'Guarita (aplicativo antigo)', { appVersao: '1.0.0 (18)' }),
  aparelho('d5', 'Aparelho substituído', { status: 'revogado', revogadoEm: ha(5000) }),
];
const respostas = {
  'ponto-dispositivos': { dispositivos, servidorMs: agora },
  'ponto-marcacoes': { marcacoes: [], servidorMs: agora },
  'ponto-biometria-status': { biometrias: [] },
  'ponto-responsaveis': { responsaveis: [] },
  'ponto-estabelecimentos': { estabelecimentos: [{ id: 'e1', nome: 'EMPREGADOR SINTÉTICO', tipoInscricao: 'cnpj', numeroInscricao: '11222333000181', obras: ['a'], pendencias: [], ultimoNsr: 42, ativo: true, timezone: 'America/Bahia' }],
    repP: { conforme: false, rotulo: 'Programa registrado no INPI (BR512026010318-5) - conformidade REP-P não declarada', pendencias: [] } },
  'ponto-apropriacoes': { apropriacoes: [] },
  'ponto-banco-horas': { linhas: [] },
  'ponto-dispositivo-revogar': { revogado: true },
};
const fetchReal = window.fetch.bind(window);
window.fetch = async (url, opcoes = {}) => {
  if (!String(url).includes('/api/')) return fetchReal(url, opcoes);
  let corpo = {}; try { corpo = JSON.parse(opcoes.body || '{}'); } catch { corpo = {}; }
  const dados = respostas[corpo.action] || {};
  return new Response(JSON.stringify({ ok: true, ...dados }), { status: 200, headers: { 'content-type': 'application/json' } });
};
abrirSessao('rh-sintetico', '0000');
// ?tema=marcell (Preciso) ou ?tema=noite: aplicado pelo provedor de tema do próprio aplicativo.
const tema = new URLSearchParams(location.search).get('tema') || 'marcell';
const data = { employees: [{ id: 'p', name: 'Pessoa sintética', obraId: 'a', active: true }], obras: [{ id: 'a', name: 'Obra sintética A' }] };
createRoot(document.getElementById('root')).render(<ThemeProvider themeOverride={tema}><main className="arcd-main"><p>Cenário de validação local — dados sintéticos</p>
  <PontoEletronicoView data={data} currentUser={{ id: 'rh-sintetico', role: 'admin' }} showToast={() => {}} dispatchAttendanceCommand={async () => ({ ok: true })} onTab={() => {}} /></main></ThemeProvider>);
