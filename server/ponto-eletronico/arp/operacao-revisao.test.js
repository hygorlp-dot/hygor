// @vitest-environment node
import { it, expect, vi } from 'vitest';
import { criarArp } from './arp.js';
import { snapshotFixture, DEVICE } from '../fiscal/fixtures.test-helper.js';
import { sha256 } from '../fiscal/campos.js';
it('ARP repete apenas conflito de revisao, usando nova evidencia',async()=>{
 const s=await snapshotFixture();const rpc=vi.fn().mockResolvedValueOnce({error:{message:'REVISAO_RELOGIO_DESATUALIZADA'}}).mockResolvedValueOnce({data:[]});
 const fonte={evidencia:vi.fn().mockResolvedValueOnce({revisaoRelogio:0}).mockResolvedValueOnce({revisaoRelogio:1}),limparCache:vi.fn()};
 await criarArp({db:{rpc},company:s.companyId,fonteHora:fonte,hashFn:sha256}).registrarEventos({dispositivo:{id:DEVICE},eventos:[s.eventos[0].payload]});
 expect(rpc).toHaveBeenCalledTimes(2);expect(rpc.mock.calls[1][1].p_hora.revisaoRelogio).toBe(1);expect(fonte.limparCache).toHaveBeenCalledOnce();
});
it('ARP nunca volta ao RPC legado quando o estado do relogio falha',async()=>{
 const s=await snapshotFixture();const rpc=vi.fn();
 await expect(criarArp({db:{rpc},company:s.companyId,fonteHora:{evidencia:async()=>({status:'relogio_estado_indisponivel'})},hashFn:sha256}).registrarEventos({dispositivo:{id:DEVICE},eventos:[s.eventos[0].payload]})).rejects.toThrow('RELOGIO_OPERACIONAL_INDISPONIVEL');expect(rpc).not.toHaveBeenCalled();
});
