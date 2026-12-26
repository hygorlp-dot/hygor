import {describe,it,expect} from "vitest";
import Encryptor from "./exceljs-encryptor.cjs";

describe("proteção ExcelJS no navegador",()=>{
  it("recusa proteger com senha em vez de gravar uma proteção inválida",()=>{
    expect(()=>Encryptor.randomBytes(16)).toThrow(/não é carregada/);
    expect(()=>Encryptor.convertPasswordToHash("Compras-2026","SHA512","",1)).toThrow(/não é carregada/);
  });
});
