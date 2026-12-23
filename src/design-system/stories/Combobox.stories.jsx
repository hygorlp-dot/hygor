import { useState } from "react";
import { Combobox } from "../primitives/Combobox.jsx";
import { Dialog } from "../primitives/Dialog.jsx";
import { Button } from "../primitives/Button.jsx";

const fornecedores = [
  { value: "f1", label: "Água Limpa Materiais de Construção", description: "CNPJ 11.111.111/0001-11" },
  { value: "f2", label: "Concreto Agreste", description: "Caruaru · concreto usinado" },
  { value: "f3", label: "Elétrica São João", keywords: "fios cabos disjuntores" },
  { value: "f4", label: "Madeireira Ipojuca", description: "Formas e escoramento" },
  ...Array.from({ length: 40 }, (_, index) => ({ value: `x${index}`, label: `Fornecedor de teste ${index + 1}` })),
];

function Exemplo(props) {
  const [value, setValue] = useState("");
  return <div style={{ maxWidth: "24rem" }}><Combobox label="Fornecedor" options={fornecedores} value={value} onChange={setValue} {...props}/></div>;
}
// Seleção com busca para listas longas (fornecedor, insumo, obra). Digite "agua" para ver a busca sem acento.
export default { title: "Primitivos/Combobox", component: Combobox, tags: ["autodocs"] };
export const Default = { render: () => <Exemplo description="Busca por nome, CNPJ ou palavra-chave."/> };
export const ComErro = { render: () => <Exemplo required error="Escolha um fornecedor."/> };
export const Desabilitado = { render: () => <Exemplo disabled/> };
function NoDialogo() {
  const [open, setOpen] = useState(true);
  return <><Button onClick={() => setOpen(true)}>Nova compra</Button>
    <Dialog open={open} onOpenChange={setOpen} title="Nova compra" protectEdits={false}><Exemplo/></Dialog></>;
}
// Dentro do diálogo: Escape fecha só a lista; o segundo Escape fecha o diálogo.
export const DentroDoDialogo = { render: () => <NoDialogo/> };
