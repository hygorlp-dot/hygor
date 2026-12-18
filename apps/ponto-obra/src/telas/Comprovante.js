// Comprovante na tela (a Portaria exige acesso do trabalhador ao registro).
// É um estado completo: confirma de longe ("Ponto registrado" + nome + hora),
// identifica quem emprega e onde, e guarda embaixo, em hierarquia menor, o que
// o comprovante sempre mostrou (registro local, CPF mascarado, código, aviso
// de hora/foto). Sem NSR: ele só existe depois que a ARP grava o evento.
// A consulta das últimas 48 horas abre daqui porque o rosto acabou de ser
// reconhecido: ninguém vê as marcações de outra pessoa.
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { linhasDoComprovante } from "../logica/apresentacao";
import { BarraTempo, BotaoSecundario, BotaoTexto, Cabecalho, COR, Corpo, ESPACO, EstadoCentral, LinhaAjuste, Mensagem, Rotulo, Secao, Status, Tela, Texto, TituloSecao } from "../ui";

// Marcações de uma pessoa neste aparelho, por dia. Usada na consulta logo após a
// batida e na consulta assistida pelo encarregado.
export function ListaDeBatidas({ dias = [] }) {
  return <ScrollView contentContainerStyle={estilo.historico}>
    {!dias.length && <Corpo secundario centro>Nenhuma marcação nas últimas 48 horas neste aparelho.</Corpo>}
    {dias.map(dia => <Secao key={dia.dia} titulo={dia.titulo}>
      {dia.itens.map(b => <LinhaAjuste key={b.id} rotulo={b.hora} valor={b.situacao} rotuloAcessivel={`Marcação às ${b.hora}. ${b.situacao}`} />)}
    </Secao>)}
    <Mensagem tom="info">Marcações feitas em outro aparelho não aparecem aqui. Peça o espelho de ponto ao RH.</Mensagem>
  </ScrollView>;
}

export default function Comprovante({ c, obra, estabelecimento, online, fuso, aoConcluir, aoConsultar = () => {}, duracaoMs = 0 }) {
  const [consultando, definirConsultando] = useState(false);
  const l = linhasDoComprovante(c, { obra, online, fuso, estabelecimento });
  const hora = l.hora;

  if (consultando) {
    return <Tela>
      <Cabecalho titulo="Minhas batidas" subtitulo={`${l.nome} · últimas 48 horas neste aparelho`} voltar={aoConcluir} rotuloVoltar="Concluir" />
      <ListaDeBatidas dias={l.historico} />
    </Tela>;
  }

  return <Tela>
    <EstadoCentral tom="sucesso" titulo={l.titulo} acoes={<>
      {duracaoMs > 0 && <BarraTempo duracaoMs={duracaoMs} />}
      <BotaoSecundario titulo="Concluir" onPress={aoConcluir} />
      {l.historico.length > 0 && <BotaoTexto titulo="Minhas batidas de 48 horas" chevron
        onPress={() => { aoConsultar(); definirConsultando(true); }} />}
    </>}>
      <TituloSecao centro>{l.saudacao}</TituloSecao>
      <Texto variante="horaComprovante" centro accessibilityLabel={`Registrado às ${hora}`} style={estilo.numeros}>{hora}</Texto>
      <View style={estilo.empregador} accessible accessibilityLabel={l.empregador ? `Empregador: ${l.empregador.nome}. ${l.empregador.inscricao}. Local: ${l.obra}` : `Local: ${l.obra}. Empregador não informado pelo MARCELL`}>
        {l.empregador
          ? <>
              <Corpo centro>{l.empregador.nome}</Corpo>
              {!!l.empregador.inscricao && <Rotulo secundario centro style={estilo.numeros}>{l.empregador.inscricao}</Rotulo>}
            </>
          : <Rotulo secundario centro>Empregador não informado pelo MARCELL</Rotulo>}
        {!!l.obra && <Corpo secundario centro>{l.obra}</Corpo>}
      </View>
      {l.batidasHoje.length > 0 && <Rotulo secundario centro accessibilityLabel={`Marcações de hoje: ${l.batidasHoje.join(", ")}`}>
        Hoje: <Texto variante="rotulo" cor={COR.texto} style={estilo.numeros}>{l.batidasHoje.join("  ·  ")}</Texto>
      </Rotulo>}
      <Status {...l.envio} detalhe="" rotuloAcessivel={[l.envio.texto, l.envio.detalhe].filter(Boolean).join(". ")} />
      {!!l.envio.detalhe && <Rotulo secundario centro>{l.envio.detalhe}</Rotulo>}
      {/* Aviso antes dos dados técnicos: em tela baixa, o que rola para fora é o detalhe, nunca o aviso. */}
      {l.avisos.map(a => <Mensagem key={a} tom="atencao">{a}</Mensagem>)}
      <View style={estilo.detalhes}>
        <Rotulo secundario centro accessibilityLabel={l.registro}>Registro local nº <Texto variante="rotulo" cor={COR.textoSecundario} style={estilo.numeros}>{l.numeroRegistro}</Texto></Rotulo>
        {l.detalhes.map(d => <Rotulo key={d.rotulo} secundario centro>{d.rotulo}: <Texto variante={d.mono ? "mono" : "rotulo"} cor={COR.textoSecundario}>{d.valor}</Texto></Rotulo>)}
      </View>
    </EstadoCentral>
  </Tela>;
}

const estilo = StyleSheet.create({
  numeros: { fontVariant: ["tabular-nums"] },
  empregador: { alignItems: "center", gap: ESPACO.xs },
  detalhes: { alignItems: "center", gap: ESPACO.xs },
  historico: { gap: ESPACO.xl, paddingBottom: ESPACO.xl },
});
