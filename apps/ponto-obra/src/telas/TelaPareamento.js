// Primeira tela do aparelho: vincula o celular a uma obra com o código de 8
// números gerado no MARCELL (aba Ponto eletrônico → Parear aparelho).
// Depois do OK do MARCELL, mostra "Aparelho vinculado" enquanto o App guarda a
// sessão e baixa o cadastro (aoParear) - a ordem das operações não mudou.
import { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { classificarResposta, mensagemDeErro } from "../logica/falhas";
import { casasDoCodigo } from "../logica/apresentacao";
import { AMBIENTE, infoDoAparelho, infoDoApp } from "../servicos/conexao";
import { decidirAmbienteDoPareamento } from "../../config/ambiente";
import { Botao, COR, CampoCodigo, Corpo, ESPACO, EstadoCentral, Legenda, Mensagem, Tela, Texto, Titulo } from "../ui";

export default function TelaPareamento({ api, aoParear, aviso = "" }) {
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [vinculado, setVinculado] = useState(null);   // { obra } depois do OK

  const parear = async () => {
    setEnviando(true); setErro("");
    try {
      const respostaAmbiente = await api("ponto-ambiente");
      const ambiente = decidirAmbienteDoPareamento(respostaAmbiente, AMBIENTE);
      if (!ambiente.ok) {
        setErro(ambiente.mensagem || classificarResposta(respostaAmbiente).mensagem);
        return;
      }
      const app = infoDoApp(), aparelho = infoDoAparelho();
      const r = await api("ponto-parear", {
        codigo,
        appVersao: app.build ? `${app.versao} (${app.build})` : app.versao,
        aparelho: { marca: aparelho.marca, modelo: aparelho.modelo, android: aparelho.android, build: app.build, commit: app.commit },
      });
      if (!r.ok) {
        const c = classificarResposta(r);
        setErro(c.tipo === "sem_rede" ? "Não foi possível conectar ao servidor. Confira a conexão; o pareamento precisa de acesso ao sistema." : c.mensagem);
        return;
      }
      setVinculado({ obra: r.obra });
      await aoParear({ token: r.token, dispositivoId: r.dispositivoId, obra: r.obra, nome: r.nome });
    } catch (e) {
      setVinculado(null);
      setErro(mensagemDeErro("pareamento", e));
    } finally {
      setEnviando(false);
    }
  };

  if (vinculado) return <Tela>
    <EstadoCentral tom="sucesso" titulo="Aparelho vinculado">
      {!!vinculado.obra?.nome && <Texto variante="tituloSecao" cor={COR.textoSecundario} centro>{vinculado.obra.nome}</Texto>}
      <View style={estilos.preparando} accessible accessibilityLabel="Preparando o aparelho">
        <ActivityIndicator color={COR.textoSecundario} />
        <Corpo secundario>Preparando o aparelho</Corpo>
      </View>
    </EstadoCentral>
  </Tela>;

  // No Android com barras translúcidas, adjustResize pode não reduzir a janela.
  // Na raiz, o KAV mede também a posição abaixo do banner do App; dentro de
  // Tela, a origem do pai e seu padding confundiriam a coordenada do teclado.
  // A área segura fica dentro da altura ajustada, e o conteúdo excedente rola.
  return (
    <KeyboardAvoidingView style={estilos.areaTeclado} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Tela>
        <ScrollView style={estilos.rolagem} contentContainerStyle={estilos.conteudo}
          keyboardShouldPersistTaps="handled" keyboardDismissMode="none">
          <View style={estilos.cabeca}>
            <Texto variante="secao" cor={COR.ouro}>PONTO DE OBRA</Texto>
            <Titulo>Vincular aparelho</Titulo>
            <Corpo secundario>Digite o código exibido no MARCELL.</Corpo>
          </View>
          <CampoCodigo casas={casasDoCodigo(codigo)} valor={codigo} rotulo="Código de pareamento, 8 números"
            aoMudar={v => { setCodigo(v.replace(/\D/g, "").slice(0, 8)); if (erro) setErro(""); }} />
          <Legenda>No MARCELL: Recursos humanos → Ponto eletrônico (app) → Parear aparelho.</Legenda>
          {/* Banco deste aparelho ainda tem batidas de um vínculo anterior que não foram enviadas. */}
          {!!aviso && <Mensagem tom="atencao">{aviso}</Mensagem>}
          {!!erro && <Mensagem tom="erro" titulo="Não foi possível vincular">{erro}</Mensagem>}
          <Botao titulo="Vincular aparelho" onPress={parear} carregando={enviando} desabilitado={codigo.length !== 8} />
        </ScrollView>
      </Tela>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  areaTeclado: { flex: 1 },
  rolagem: { flex: 1 },
  conteudo: { flexGrow: 1, justifyContent: "center", gap: ESPACO.lg },
  cabeca: { gap: ESPACO.sm },
  preparando: { flexDirection: "row", alignItems: "center", gap: ESPACO.sm, paddingTop: ESPACO.lg },
});
