const readActions={
 '/api/data':new Set(['profiles','auth-login','auth-refresh','load','financial-annual-dre-report','financial-dre-report','financial-company-dre-report','financial-management-report','financial-closing-preview','financial-inter-bank-balance','financial-inter-statement-preview','obras-custo-acumulado','labor-projection-report','financial-shadow-report','core-registry-report','equipment-registry-report','procurement-registry-report','attendance-registry-report','purchase-requests-report','list-quinzena-archives','load-quinzena-archive']),
 '/api/presence':new Set(['list','chat-list','ranking-list']),
 '/api/ai-agent':new Set(['status']),
 '/api/upload':new Set(['signed-url']),
 '/api/microsoft/onedrive':new Set(['status','file','file-link','list-folder']),
};
export function canReviewRequest(path,method,action){
 if(method==='GET')return path==='/api/microsoft/onedrive'&&action==='file';
 return method==='POST'&&Boolean(readActions[path]?.has(action));
}
// Bloqueia inclusive índices derivados e contadores remotos de autenticação.
// A autenticação já tem limitação de tentativas em memória.
export function canReviewDatabaseRequest(path,method){
 return ['GET','HEAD'].includes(method)&&!path.startsWith('/rest/v1/rpc/');
}
