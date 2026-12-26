// Nenhuma tela do ERP protege planilha com senha; este stub impede carregar o
// SHA-512 no bundle. Ler um arquivo já protegido não passa por aqui.
const recusar=()=>{throw new Error("Proteção de planilha com senha não é carregada no navegador.");};
module.exports={randomBytes:recusar,convertPasswordToHash:recusar};
