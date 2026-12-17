import {createServer} from 'vite';
import {profile,data} from './fixtures/management-forecasts-data.mjs';
const port=Number(process.env.MARCELL_FORECAST_PORT||4220);
const server=await createServer({server:{host:'127.0.0.1',port,strictPort:true,watch:{ignored:['**/artifacts/**']}},plugins:[{name:'forecasts-fictional-local-api',configureServer(vite){
  vite.middlewares.use('/api',async(req,res)=>{
    res.setHeader('content-type','application/json; charset=utf-8');res.setHeader('cache-control','no-store');
    try{
      let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>1024*1024)throw new Error('Requisição muito grande.');}const body=raw?JSON.parse(raw):{};
      if(['save','save-sections','operational-command'].includes(body.action)){res.statusCode=403;return res.end(JSON.stringify({error:'Esta demonstração de previsões é somente consulta. Nenhum registro foi alterado.'}));}
      const extra=body.action==='profiles'?{usuarios:[profile],precisaSetup:false}:{};
      res.end(JSON.stringify({ok:true,items:[],bases:[],presencas:[],data,usuario:profile,...extra,accessToken:'local-forecast-preview',refreshToken:'local-forecast-preview',updatedAt:new Date().toISOString()}));
    }catch{res.statusCode=400;res.end(JSON.stringify({ok:false,error:'Falha ao processar a consulta fictícia local.'}));}
  });
}}]});
await server.listen();
console.log(`Previsões gerenciais — dados fictícios: http://127.0.0.1:${port}`);
console.log(`Acesso: ${profile.email} / piloto-local. APIs isoladas; nenhuma conexão com produção.`);
