// Modo encarregado: responsável da obra (PIN do app definido no MARCELL).
// Tudo o que é feito aqui fica registrado com o id do responsável.
import { useEffect, useRef, useState } from "react";
import { BackHandler, FlatList, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { pbkdf2 } from "@noble/hashes/pbkdf2.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import RelogioConfiavel from "../../modules/relogio-confiavel";
import { verificarPinResponsavel } from "../logica/pin";
import {protecaoPin} from '../servicos/protecao-pin.js';
import { iluminacaoDoRosto, vetorDoCadastro } from "../logica/rosto";
import { PARAMETROS_FACIAIS as P } from "../logica/calibracao";
import { mensagemDeErro } from "../logica/falhas";
import { resumoCadastro } from "../logica/cadastro";
import { acaoDoVoltar } from "../logica/voltar";
import { secoesDoDiagnostico } from "../logica/diagnostico";
import { PASSO_CADASTRO, avisoDeInatividade, formatarDataHora, fusoDoCadastro, passoDoCadastro, rotuloDaCaptura, secoesDoEncarregado, situacaoDosFuncionarios } from "../logica/apresentacao";
import { analisarFoto, apagarFotoLocal, lerFotoBase64, prepararFotoDaBatida } from "../servicos/rosto-nativo";
import { falaDeConfirmacao } from "../logica/apresentacao";
import { brilhoMaximo, brilhoNormal, falar, vibrar } from "../servicos/feedback";
import { capturarFotoComPrazo } from "../logica/captura-camera";
import {
  Botao, BotaoSecundario, BotaoTexto, COR, COR_DO_TOM, Cabecalho, Campo, Corpo, ESPACO, EstadoCentral, Icone, LinhaAjuste,
  Mensagem, MolduraCamera, Passos, Rotulo, Secao, Superficie, TOQUE, Tela, Texto, Titulo,
} from "../ui";
import Comprovante, { ListaDeBatidas } from "./Comprovante";

const pbkdf2EmJs = (pin, salt, iteracoes) => bytesToHex(pbkdf2(sha256, pin, salt, { c: iteracoes, dkLen: 32 }));
// Nativo primeiro; o cálculo em JavaScript fica de reserva (Android antigo).
const pbkdf2Hex = async (pin, salt, iteracoes) => {
  try { return await RelogioConfiavel.pbkdf2Sha256Hex(pin, String(salt), iteracoes); }
  catch { return pbkdf2EmJs(pin, salt, iteracoes); }
};
const INATIVIDADE_MS = 3 * 60_000;
const CAPTURAS_CADASTRO = P.capturasCadastro;

// Termo de consentimento (LGPD, dado biométrico). Versionado: a versão e o
// hash do texto vão junto com o cadastro. Revisar com o jurídico.
export const TERMO_VERSAO = "2026-10-26-mrc";
export const TERMO_TEXTO = "Autorizo a MARCELL a usar a imagem do meu rosto para gerar um código biométrico usado SOMENTE para registrar o meu ponto nas obras da empresa. O código e as fotos ficam protegidos, não são compartilhados com terceiros e serão apagados quando eu deixar a empresa ou se eu pedir. Posso pedir a exclusão a qualquer momento; nesse caso meu ponto passa a ser registrado pelo encarregado.";

export default function TelaEncarregado({ cadastro, modelos, registrar, sincronizarAgora, situacao, fechar, api, obra, diagnostico, voz = true, alternarVoz = () => {}, calibracao = null, consultarBatidas = async () => [] }) {
  const [responsavel, setResponsavel] = useState(null);   // { userId, nome } depois do PIN
  const [tela, setTela] = useState("menu");
  const [fixar, setFixar] = useState("");
  const ultimoToque = useRef(Date.now());
  const [fechaEmS, setFechaEmS] = useState(null);
  const tocar = () => { ultimoToque.current = Date.now(); setFechaEmS(null); };
  useEffect(() => {
    const t = setInterval(() => {
      const a = avisoDeInatividade(Date.now() - ultimoToque.current, INATIVIDADE_MS);
      if (a.fechar) fechar(); else setFechaEmS(a.restanteS);
    }, 5_000);
    return () => clearInterval(t);
  }, [fechar]);

  // Voltar do Android: subtela volta ao menu; menu e entrada por PIN voltam ao ponto.
  useEffect(() => {
    const a = BackHandler.addEventListener("hardwareBackPress", () => {
      ultimoToque.current = Date.now();
      if (acaoDoVoltar({ fase: "encarregado", autenticado: !!responsavel, tela }) === "menu") setTela("menu"); else fechar();
      return true;
    });
    return () => a.remove();
  }, [responsavel, tela, fechar]);

  if (!responsavel) return <EntrarComPin responsaveis={cadastro?.responsaveis || []} aoEntrar={setResponsavel} fechar={fechar} sincronizarAgora={sincronizarAgora} />;

  const voltar = () => setTela("menu");
  const abrir = id => {
    if (id === "voz") { alternarVoz(); return; }
    if (id !== "fixar") { setTela(id); return; }
    try { RelogioConfiavel.fixarNaTela(); setFixar("Pedido enviado: o aplicativo fica fixado na tela. Para soltar, siga a instrução do Android."); }
    catch { setFixar("Este aparelho não permite fixar o aplicativo."); }
  };
  const secoes = secoesDoEncarregado({ resumo: resumoCadastro(cadastro), situacao: { ...situacao, voz } });
  return (
    <View style={estilos.raiz} onTouchStart={tocar}>
      {fechaEmS != null && <View style={estilos.avisoInatividade}><Mensagem tom="atencao" titulo="Ainda está aí?">{`Esta área fecha em ${fechaEmS} s sem uso, e o que não foi salvo se perde. Toque na tela para continuar.`}</Mensagem></View>}
      {tela === "menu" && <Tela>
        <ScrollView contentContainerStyle={estilos.rolagem}>
          <View style={estilos.cabecaMenu}>
            <Titulo>Encarregado</Titulo>
            <Corpo secundario>{responsavel.nome}{obra?.nome ? ` · ${obra.nome}` : ""}</Corpo>
          </View>
          {secoes.map(secao => <Secao key={secao.titulo} titulo={secao.titulo}>
            {secao.linhas.map(l => <LinhaAjuste key={l.id} rotulo={l.rotulo} valor={l.valor} tom={l.tom} chevron={!l.acao} onPress={() => abrir(l.id)} />)}
          </Secao>)}
          {!!fixar && <Mensagem tom="info">{fixar}</Mensagem>}
          <BotaoTexto titulo="Sair do modo encarregado" onPress={fechar} />
        </ScrollView>
      </Tela>}
      {tela === "cadastro" && <CadastroFacial cadastro={cadastro} modelos={modelos} api={api} responsavel={responsavel} aoTerminar={async () => { await sincronizarAgora(); voltar(); }} voltar={voltar} />}
      {tela === "funcionarios" && <Funcionarios cadastro={cadastro} voltar={voltar} cadastrarRosto={() => setTela("cadastro")} consultarBatidas={consultarBatidas} />}
      {tela === "sincronizacao" && <Sincronizacao cadastro={cadastro} situacao={situacao} sincronizarAgora={sincronizarAgora} voltar={voltar} />}
      {tela === "diagnostico" && <Diagnostico diagnostico={diagnostico} voltar={voltar} calibracao={calibracao} />}
      {tela === "manual" && <RegistroPeloEncarregado pessoas={(cadastro?.funcionarios || []).map(f => ({ ...f, tipo: "funcionario" }))} titulo="Registrar funcionário" registrar={registrar} responsavel={responsavel} voltar={voltar} obra={obra} estabelecimento={cadastro?.estabelecimento} fuso={fusoDoCadastro(cadastro)} online={situacao.online} voz={voz} />}
      {tela === "terceiro" && <RegistroPeloEncarregado pessoas={(cadastro?.terceirizados || []).map(t => ({ ...t, tipo: "terceiro" }))} titulo="Acesso de terceirizado" registrar={registrar} responsavel={responsavel} voltar={voltar} obra={obra} estabelecimento={cadastro?.estabelecimento} fuso={fusoDoCadastro(cadastro)} online={situacao.online} voz={voz} />}
    </View>
  );
}

function EntrarComPin({ responsaveis, aoEntrar, fechar, sincronizarAgora }) {
  const [escolhido, setEscolhido] = useState(null);
  const [pin, setPin] = useState("");
  const [erro, setErro] = useState("");
  const [conferindo, setConferindo] = useState(false);
  const [buscando, setBuscando] = useState(false);

  const entrar = () => {
    if(conferindo)return;
    setConferindo(true);
    // Deixa a tela mostrar o carregando antes da conferência.
    setTimeout(async () => {
      try{
        const result=await protecaoPin.tentar(()=>verificarPinResponsavel(pin,[escolhido],pbkdf2Hex));
        setPin('');
        if(result.ok){aoEntrar(result.responsavel);return;}
        setErro(result.esperaMs?`Aguarde ${Math.ceil(result.esperaMs/1000)} s para tentar de novo.`:'PIN incorreto.');
      }catch{setErro('Não foi possível conferir a proteção do PIN. Avise o suporte.');}
      finally{setConferindo(false);}
    }, 50);
  };

  if (!responsaveis.length) return <Tela>
    <EstadoCentral tom="atencao" titulo="Sem responsáveis" acoes={<>
      {/* Só baixa o cadastro da obra: não precisa de PIN e é o único jeito de sair daqui. */}
      <Botao titulo="Buscar no MARCELL" carregando={buscando} onPress={async () => { setBuscando(true); try { await sincronizarAgora(); } finally { setBuscando(false); } }} />
      <BotaoTexto titulo="Voltar" onPress={fechar} />
    </>}>
      <Corpo secundario centro>Nenhum responsável com PIN autorizado para a obra deste aparelho. No MARCELL: Ponto eletrônico (app) → Responsáveis com PIN do app. Depois toque em "Buscar no MARCELL".</Corpo>
    </EstadoCentral>
  </Tela>;

  if (!escolhido) return <Tela>
    <ScrollView contentContainerStyle={estilos.rolagem}>
      <Cabecalho voltar={fechar} rotuloVoltar="Ponto" titulo="Quem é o responsável?" />
      <Secao>
        {responsaveis.map(r => <LinhaAjuste key={r.userId} rotulo={r.nome} onPress={() => setEscolhido(r)} />)}
      </Secao>
    </ScrollView>
  </Tela>;

  return (
    <KeyboardAvoidingView behavior="height" style={estilos.raiz}>
      <Tela>
        <Cabecalho voltar={() => { setEscolhido(null); setPin(""); setErro(""); }} rotuloVoltar="Responsáveis" titulo={escolhido.nome} subtitulo="Digite o PIN do app." />
        <Campo value={pin} onChangeText={v => setPin(v.replace(/\D/g, "").slice(0, 8))} keyboardType="number-pad" secureTextEntry autoFocus
          rotulo="PIN do app" placeholder="PIN" grande />
        {!!erro && <Mensagem tom="atencao">{erro}</Mensagem>}
        <Botao titulo="Entrar" onPress={entrar} carregando={conferindo} desabilitado={pin.length < 4} />
        <BotaoTexto titulo="Cancelar" onPress={fechar} />
      </Tela>
    </KeyboardAvoidingView>
  );
}

function ListaPessoas({ pessoas, aoEscolher, marcador, vazio = "Nenhum funcionário ativo no cadastro." }) {
  const [busca, setBusca] = useState("");
  const filtradas = pessoas.filter(p => p.nome.toLowerCase().includes(busca.toLowerCase()));
  return <>
    <Campo value={busca} onChangeText={setBusca} rotulo="Buscar pelo nome" placeholder="Buscar pelo nome" />
    <FlatList data={filtradas} keyExtractor={p => p.id} style={estilos.lista} contentContainerStyle={estilos.listaConteudo}
      ListEmptyComponent={<Corpo secundario centro>{busca ? "Ninguém com esse nome." : vazio}</Corpo>}
      ItemSeparatorComponent={() => <View style={estilos.separador} />}
      renderItem={({ item }) => <Pressable onPress={() => aoEscolher(item)} accessibilityRole="button"
        accessibilityLabel={`${item.nome}${item.funcao ? `, ${item.funcao}` : ""}${marcador ? `, ${marcador(item).texto}` : ""}`}
        style={({ pressed }) => [estilos.pessoa, pressed && estilos.pessoaPressionada]}>
        <View style={estilos.pessoaTexto}>
          <Texto variante="corpo">{item.nome}</Texto>
          {!!(item.funcao || item.lotacaoObraNome) && <Rotulo secundario>{[item.funcao, item.lotacaoObraNome ? `Lotação: ${item.lotacaoObraNome}` : ""].filter(Boolean).join(" · ")}</Rotulo>}
        </View>
        {marcador && <Marcador {...marcador(item)} />}
        <Icone nome="chevron" cor={COR.textoTerciario} tamanho={16} />
      </Pressable>} />
  </>;
}

const Marcador = ({ tom, icone, texto }) => <View style={estilos.marcador}>
  <Icone nome={icone} cor={COR_DO_TOM[tom]} tamanho={14} />
  <Rotulo secundario>{texto}</Rotulo>
</View>;

// Cadastro guiado: pessoa → apresentação → termo → 3 fotos → concluído.
// A captura, a análise e o envio são os mesmos de antes; só o percurso mudou.
function CadastroFacial({ cadastro, modelos, api, responsavel, aoTerminar, voltar }) {
  const camera = useRef(null);
  const [pessoa, setPessoa] = useState(null);
  const [introVista, setIntroVista] = useState(false);
  const [aceitoEm, setAceitoEm] = useState(null);
  const [capturas, setCapturas] = useState([]);
  const [fotoBase64, setFotoBase64] = useState(null);
  const [mensagem, setMensagem] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [concluido, setConcluido] = useState(false);
  const [pinAutorizacao,setPinAutorizacao]=useState('');
  const comBiometria = new Set((cadastro?.biometrias || []).map(b => b.employeeId));
  const recomecar = () => { setPessoa(null); setIntroVista(false); setAceitoEm(null); setCapturas([]); setFotoBase64(null); setMensagem(null); };
  const passo = passoDoCadastro({ pessoa, introVista, aceitoEm, concluido });
  const primeiroNome = pessoa?.nome?.split(" ")[0] || "";
  // A tela clara ajuda a iluminar o rosto durante as fotos, como na batida.
  useEffect(() => {
    if (passo !== PASSO_CADASTRO.CAPTURA) return undefined;
    brilhoMaximo();
    return () => { brilhoNormal(); };
  }, [passo]);

  if (passo === PASSO_CADASTRO.PESSOA) return <Tela>
    <Cabecalho voltar={voltar} rotuloVoltar="Encarregado" titulo="Cadastrar rosto" subtitulo="Cadastro unificado: qualquer funcionário ativo da empresa pode ser cadastrado neste aparelho, independentemente da lotação." />
    <ListaPessoas pessoas={cadastro?.funcionarios || []} aoEscolher={setPessoa}
      marcador={p => comBiometria.has(p.id) ? { tom: "sucesso", icone: "ok", texto: "Cadastrado" } : { tom: "neutro", icone: "offline", texto: "Sem rosto" }} />
  </Tela>;

  if (passo === PASSO_CADASTRO.INTRO) return <Tela>
    <Cabecalho voltar={recomecar} rotuloVoltar="Funcionários" />
    <EstadoCentral tom="info" selo={false} titulo={pessoa.nome} acoes={<Botao titulo="Continuar" onPress={() => setIntroVista(true)} />}>
      <Corpo secundario centro>Cadastrar o rosto para registrar o ponto olhando para a câmera. O cadastro poderá ser usado nos aparelhos das obras da empresa.</Corpo>
      {comBiometria.has(pessoa.id) && <Mensagem tom="info">Já existe um rosto cadastrado. O novo cadastro substitui o anterior.</Mensagem>}
    </EstadoCentral>
  </Tela>;

  if (passo === PASSO_CADASTRO.TERMO) return <Tela>
    <Cabecalho voltar={() => setIntroVista(false)} titulo="Termo de consentimento" subtitulo="Leia (ou leia para o funcionário). O cadastro só continua com a concordância dele." />
    <ScrollView style={estilos.termo} contentContainerStyle={estilos.termoConteudo}>
      <Superficie><Corpo>{TERMO_TEXTO}</Corpo></Superficie>
    </ScrollView>
    <Botao titulo="O funcionário concorda" onPress={() => setAceitoEm(new Date().toISOString())} />
    <BotaoTexto titulo="Não concorda - voltar" onPress={recomecar} />
  </Tela>;

  if (passo === PASSO_CADASTRO.CONCLUIDO) return <Tela>
    <EstadoCentral tom="sucesso" titulo="Cadastro concluído">
      <Corpo secundario centro>{primeiroNome} já pode registrar ponto.</Corpo>
    </EstadoCentral>
  </Tela>;

  const capturar = async () => {
    setOcupado(true); setMensagem(null);
    let crua = null;
    try {
      if (!modelos) { setMensagem({ tom: "erro", texto: mensagemDeErro("modelos") }); return; }
      if (!camera.current) throw new Error("câmera não está pronta");
      const foto = await camera.current.takePictureAsync({ quality: 0.8, shutterSound: false });
      crua = foto.uri;
      const a = await analisarFoto(modelos, foto);
      if (a.erro) { setMensagem({ tom: "info", texto: a.erro }); return; }
      if (Math.abs(a.giro) > P.giroMaximoDeFrente) { setMensagem({ tom: "info", texto: "Peça para olhar de frente para a câmera." }); return; }
      // Foto de referência ruim atrapalha todas as batidas seguintes.
      const luz = iluminacaoDoRosto(a.luminancia);
      if (luz === "escuro") { setMensagem({ tom: "info", texto: "O rosto ficou escuro na foto. Vire a pessoa de frente para a luz, sem sol nem janela atrás dela." }); return; }
      if (luz === "claro") { setMensagem({ tom: "info", texto: "Muita luz no rosto. Leve a pessoa para a sombra e tire a foto de novo." }); return; }
      if (!fotoBase64) {
        const preparada = await prepararFotoDaBatida(foto.uri, foto.width);
        try { setFotoBase64(await lerFotoBase64(preparada.uri)); } finally { apagarFotoLocal(preparada.uri); }
      }
      setCapturas(c => [...c, a.vetor]);
    } catch (e) {
      setMensagem({ tom: "erro", texto: mensagemDeErro("camera", e) });
    } finally { apagarFotoLocal(crua); setOcupado(false); }
  };

  const enviar = async () => {
    setOcupado(true);
    // O PIN pedido nesta tela autoriza de verdade: é conferido aqui, com a mesma
    // trava de tentativas da entrada, antes de qualquer envio. Sem isso, quem
    // pegasse o modo Encarregado aberto trocava o rosto de outra pessoa.
    try {
      const dono = (cadastro?.responsaveis || []).filter(x => x.userId === responsavel.userId);
      const conferido = await protecaoPin.tentar(() => verificarPinResponsavel(pinAutorizacao, dono, pbkdf2Hex));
      if (!conferido.ok) {
        setMensagem({ tom: "erro", texto: conferido.esperaMs ? `Aguarde ${Math.ceil(conferido.esperaMs / 1000)} s para tentar de novo.` : "PIN incorreto. O cadastro não foi salvo." });
        setPinAutorizacao(''); setOcupado(false); return;
      }
    } catch {
      setMensagem({ tom: "erro", texto: "Não foi possível conferir a proteção do PIN. Avise o suporte." });
      setPinAutorizacao(''); setOcupado(false); return;
    }
    let r;
    try {
      const textoSha256 = bytesToHex(sha256(new TextEncoder().encode(TERMO_TEXTO)));
      r = await api("ponto-cadastrar-biometria", {
        employeeId: pessoa.id, modelo: modelos.modelo, vetor: vetorDoCadastro(capturas), fotos: fotoBase64 ? [fotoBase64] : [],
        consentimento: { termoVersao: TERMO_VERSAO, aceitoEm, textoSha256 }, responsavelId: responsavel.userId,pinResponsavel:pinAutorizacao,
      });
    } catch (e) {
      setMensagem({ tom: "erro", texto: mensagemDeErro("cadastro", e) }); return;
    } finally { setOcupado(false);setPinAutorizacao(''); }
    if (!r.ok) { setMensagem({ tom: r.status === 0 ? "atencao" : "erro", texto: r.status === 0 ? "O cadastro do rosto precisa de internet. Tente quando o aparelho estiver conectado." : r.status >= 500 ? "O MARCELL está temporariamente indisponível. Tente de novo em alguns minutos." : (r.error || "Falha ao cadastrar.") }); return; }
    setConcluido(true);
    vibrar("registro");
    setTimeout(aoTerminar, 2000);
  };

  const completas = capturas.length >= CAPTURAS_CADASTRO;
  return <Tela>
    <Cabecalho titulo={completas ? "Fotos prontas" : "Posicione o rosto"} subtitulo={completas ? `Salve o cadastro de ${primeiroNome}.` : "De frente, bem iluminado, sem boné e sem óculos escuros."} />
    <MolduraCamera guia={completas ? "confirmado" : capturas.length ? "detectado" : "neutro"}
      instrucao={completas ? "" : `Foto ${rotuloDaCaptura(capturas.length, CAPTURAS_CADASTRO)}`}>
      <CameraView ref={camera} style={estilos.camera} facing="front" mirror />
    </MolduraCamera>
    <Passos total={CAPTURAS_CADASTRO} feitos={capturas.length} />
    {mensagem && <Mensagem tom={mensagem.tom}>{mensagem.texto}</Mensagem>}
    {completas&&<View style={{ gap: ESPACO.xs }}>
      <Rotulo secundario>PIN do responsável</Rotulo>
      <Campo
        rotulo="PIN do responsável para autorizar o cadastro"
        placeholder="Digite o PIN para autorizar"
        value={pinAutorizacao}
        onChangeText={v=>setPinAutorizacao(v.replace(/\D/g,'').slice(0,8))}
        keyboardType="number-pad"
        secureTextEntry
      />
      <Rotulo secundario>Obrigatório para salvar o cadastro biométrico.</Rotulo>
    </View>}
    {completas
      ? <Botao titulo="Salvar cadastro" onPress={enviar} carregando={ocupado} desabilitado={pinAutorizacao.length<4}/>
      : <Botao titulo="Tirar foto" onPress={capturar} carregando={ocupado} />}
    <BotaoTexto titulo="Cancelar" onPress={voltar} />
  </Tela>;
}

function RegistroPeloEncarregado({ pessoas, titulo, registrar, responsavel, voltar, obra, estabelecimento, fuso, online, voz }) {
  const camera = useRef(null);
  const [permissao] = useCameraPermissions();
  const comCamera = !!permissao?.granted;
  const [pessoa, setPessoa] = useState(null);
  const [comprovante, setComprovante] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");

  if (comprovante) return <Comprovante c={comprovante} obra={obra} estabelecimento={estabelecimento} fuso={fuso} online={online} aoConcluir={voltar} />;
  if (!pessoa) return <Tela>
    <Cabecalho voltar={voltar} rotuloVoltar="Encarregado" titulo={titulo} />
    <ListaPessoas pessoas={pessoas} aoEscolher={setPessoa} vazio={titulo === "Acesso de terceirizado" ? "Nenhum terceirizado ativo nesta obra." : undefined} />
  </Tela>;

  const confirmar = async () => {
    setOcupado(true); setErro("");
    // A foto é a evidência de quem estava na frente do aparelho - mas câmera
    // com problema não impede a batida: registra sem foto e avisa.
    let foto = { falhou: true };
    if (comCamera && camera.current) {
      try { foto = await capturarFotoComPrazo(camera.current, { quality: 0.8, shutterSound: false }, apagarFotoLocal); } catch { foto = { falhou: true }; }
    }
    try {
      const c = await registrar({ pessoa, identificacao: { metodo: "encarregado", encarregadoId: responsavel.userId }, foto });
      setComprovante(c);
      vibrar("registro");
      if (voz) falar(falaDeConfirmacao(c.nome, Date.parse(c.marcadoEm), fuso));
    } catch (e) { vibrar("falha"); setErro(mensagemDeErro("batida", e)); }
    finally { apagarFotoLocal(foto.uri); setOcupado(false); }
  };

  return <Tela>
    <Cabecalho voltar={() => setPessoa(null)} rotuloVoltar={titulo} titulo={pessoa.nome} subtitulo={`Identificado por ${responsavel.nome}. A foto fica junto da batida.`} />
    {comCamera
      ? <MolduraCamera guia="neutro"><CameraView ref={camera} style={estilos.camera} facing="front" mirror /></MolduraCamera>
      : <View style={estilos.espaco}><Mensagem tom="atencao" titulo="Câmera sem permissão">A batida será registrada sem foto.</Mensagem></View>}
    {!!erro && <Mensagem tom="erro" titulo="O ponto não foi registrado">{erro}</Mensagem>}
    <Botao titulo={comCamera ? "Registrar com foto" : "Registrar sem foto"} onPress={confirmar} carregando={ocupado} />
  </Tela>;
}

// Funcionários (consulta): funcionário é global da empresa - todos os ativos
// estão neste aparelho. Mostra quem já tem rosto e quem falta, com atalho
// para o cadastro.
function Funcionarios({ cadastro, voltar, cadastrarRosto, consultarBatidas }) {
  const lista = situacaoDosFuncionarios(cadastro);
  const semRosto = lista.filter(f => f.rosto.icone !== "ok").length;
  // Consulta assistida: o trabalhador pede ao encarregado para ver as próprias
  // marcações das últimas 48 horas, sem precisar bater ponto de novo.
  const [consulta, setConsulta] = useState(null);   // { pessoa, dias } | null
  const abrirConsulta = async pessoa => {
    setConsulta({ pessoa, dias: null });
    let dias = [];
    try { dias = await consultarBatidas({ tipo: "funcionario", id: pessoa.id }); } catch { dias = []; }
    setConsulta(atual => (atual?.pessoa.id === pessoa.id ? { pessoa, dias } : atual));
  };
  if (consulta) return <Tela>
    <Cabecalho voltar={() => setConsulta(null)} rotuloVoltar="Funcionários" titulo="Batidas de 48 horas" subtitulo={`${consulta.pessoa.nome} · neste aparelho`} />
    {consulta.dias ? <ListaDeBatidas dias={consulta.dias} /> : <Corpo secundario centro>Consultando…</Corpo>}
  </Tela>;
  return <Tela>
    <Cabecalho voltar={voltar} rotuloVoltar="Encarregado" titulo="Funcionários"
      subtitulo={lista.length ? `${lista.length} ativos · ${semRosto ? `${semRosto} sem rosto` : "todos com rosto"}` : "Nenhum funcionário ativo no cadastro."} />
    <FlatList data={lista} keyExtractor={f => f.id} style={estilos.lista} contentContainerStyle={estilos.listaConteudo}
      ItemSeparatorComponent={() => <View style={estilos.separador} />}
      renderItem={({ item }) => <Pressable onPress={() => abrirConsulta(item)} accessibilityRole="button"
        accessibilityLabel={`${item.nome}${item.funcao ? `, ${item.funcao}` : ""}, ${item.rosto.texto}${item.lotacao ? `, ${item.lotacao}` : ""}. Ver batidas de 48 horas`}
        style={({ pressed }) => [estilos.pessoa, pressed && estilos.pessoaPressionada]}>
        <View style={estilos.pessoaTexto}>
          <Texto variante="corpo">{item.nome}</Texto>
          {!!(item.funcao || item.lotacao) && <Rotulo secundario>{[item.funcao, item.lotacao].filter(Boolean).join(" · ")}</Rotulo>}
        </View>
        <Marcador {...item.rosto} />
        <Icone nome="chevron" cor={COR.textoTerciario} tamanho={16} />
      </Pressable>} />
    {semRosto > 0 && <BotaoSecundario titulo="Cadastrar rosto" onPress={cadastrarRosto} />}
  </Tela>;
}
function Sincronizacao({ cadastro, situacao, sincronizarAgora, voltar }) {
  const [enviando, setEnviando] = useState(false);
  const ultima = cadastro?.sincronizadoEm ? formatarDataHora(Date.parse(cadastro.sincronizadoEm), fusoDoCadastro(cadastro)) : "nunca";
  return <Tela>
    <ScrollView contentContainerStyle={estilos.rolagem}>
      <Cabecalho voltar={voltar} rotuloVoltar="Encarregado" titulo="Sincronização" />
      <Mensagem tom={situacao.online ? "sucesso" : "info"} titulo={situacao.online ? "Conectado ao MARCELL" : "Offline"}>
        {situacao.online ? "As batidas são enviadas imediatamente após o registro. Em repouso, o terminal faz uma verificação a cada hora, de segunda a sexta, das 7h às 18h." : "O ponto continua funcionando. As batidas ficam guardadas e são enviadas quando a conexão voltar."}
      </Mensagem>
      {!!situacao.aviso && <Mensagem tom="atencao" titulo="Envio pendente">{situacao.aviso}</Mensagem>}
      <Secao titulo="Fila">
        <LinhaAjuste rotulo="Batidas a enviar" valor={String(situacao.pendentes || 0)} mono />
        <LinhaAjuste rotulo="Fotos a enviar" valor={String(situacao.fotos || 0)} mono />
        {!!situacao.fotosComProblema && <LinhaAjuste rotulo="Fotos com problema" valor={String(situacao.fotosComProblema)} mono tom="atencao" />}
      </Secao>
      <Secao titulo="Cadastro">
        <LinhaAjuste rotulo="Última atualização" valor={ultima} />
      </Secao>
    </ScrollView>
    <BotaoSecundario titulo="Sincronizar agora" carregando={enviando}
      onPress={async () => { setEnviando(true); try { await sincronizarAgora(); } finally { setEnviando(false); } }} />
  </Tela>;
}

// Diagnóstico do aparelho para o suporte - sem dado pessoal ou biométrico
// (lista fechada em src/logica/diagnostico.js), em seções de leitura.
function Diagnostico({ diagnostico, voltar, calibracao }) {
  const [itens, setItens] = useState(null);
  const [erro, setErro] = useState("");
  const carregar = () => { setErro(""); diagnostico().then(setItens).catch(() => setErro("Não foi possível ler o diagnóstico.")); };
  useEffect(carregar, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <Tela>
    <ScrollView contentContainerStyle={estilos.rolagem}>
      <Cabecalho voltar={voltar} rotuloVoltar="Encarregado" titulo="Diagnóstico" />
      {!!erro && <Mensagem tom="erro">{erro}</Mensagem>}
      {!itens && !erro && <Corpo secundario>Lendo...</Corpo>}
      {itens && secoesDoDiagnostico(itens).map(s => <Secao key={s.titulo} titulo={s.titulo}>
        {s.itens.map(i => <LinhaAjuste key={i.rotulo} rotulo={i.rotulo} valor={i.valor} mono={i.mono} tom={i.atencao ? "atencao" : null} />)}
      </Secao>)}
      {!!calibracao && <CalibracaoDeCampo calibracao={calibracao} />}
    </ScrollView>
    <BotaoSecundario titulo="Atualizar" onPress={carregar} />
  </Tela>;
}

// Modo técnico: liga a coleta anônima de métricas na tela de ponto (só
// números, só memória) e mostra o resumo. Ver docs/calibracao-facial.md.
function CalibracaoDeCampo({ calibracao }) {
  const [, atualizar] = useState(0);
  const linhas = calibracao.resumo();
  return <Secao titulo="Calibração de campo" rodape={calibracao.ativa
    ? "Ligada: cada tentativa na tela de ponto guarda só números (scores, margem, luz, duração). Nada de rosto, nome ou foto."
    : "Desligada. Ligue durante a homologação para medir o reconhecimento neste aparelho."}>
    <LinhaAjuste rotulo="Coleta" valor={calibracao.ativa ? "Ligada" : "Desligada"} tom={calibracao.ativa ? "atencao" : null}
      onPress={() => { calibracao.alternar(); atualizar(n => n + 1); }} chevron={false} rotuloAcessivel={`Calibração de campo, ${calibracao.ativa ? "ligada, toque para desligar" : "desligada, toque para ligar"}`} />
    {linhas.map(l => <LinhaAjuste key={l.rotulo} rotulo={l.rotulo} valor={l.valor} mono />)}
    <LinhaAjuste rotulo="Limpar métricas" onPress={() => { calibracao.limpar(); atualizar(n => n + 1); }} chevron={false} />
  </Secao>;
}

const estilos = StyleSheet.create({
  raiz: { flex: 1, backgroundColor: COR.fundo },
  avisoInatividade: { paddingHorizontal: ESPACO.xl, paddingTop: ESPACO.sm },
  rolagem: { gap: ESPACO.xxl, paddingBottom: ESPACO.lg },
  cabecaMenu: { gap: ESPACO.xs },
  lista: { flex: 1 },
  listaConteudo: { paddingBottom: ESPACO.lg },
  separador: { height: StyleSheet.hairlineWidth, backgroundColor: COR.divisor },
  pessoa: { minHeight: TOQUE.linha, paddingVertical: ESPACO.md, flexDirection: "row", alignItems: "center", gap: ESPACO.md },
  pessoaPressionada: { opacity: 0.6 },
  pessoaTexto: { flex: 1, gap: ESPACO.xs },
  marcador: { flexDirection: "row", alignItems: "center", gap: ESPACO.xs },
  termo: { flex: 1 },
  termoConteudo: { paddingBottom: ESPACO.sm },
  camera: { flex: 1 },
  espaco: { flex: 1, justifyContent: "center" },
});
