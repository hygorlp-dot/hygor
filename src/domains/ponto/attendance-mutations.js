import { normalizeAttendanceRecord } from "./records";

const EMPTY_RECORD = {
  status:null,
  ot:0,
  note:"",
  obraId:"",
};

const statusKeepsWorkedTime = status => ["P", "M"].includes(status);

const buildRecord = ({ previous, status, obraId }) => {
  const {faltaJustificada,faltaMotivo,...kept}=normalizeAttendanceRecord(previous) || EMPTY_RECORD;
  // A justificativa pertence à falta: outra situação apaga a marcação.
  const record=status==="F"&&kept.status==="F"&&faltaJustificada===true?{...kept,faltaJustificada,faltaMotivo}:kept;
  const keepsWorkedTime=statusKeepsWorkedTime(status);

  return {
    ...record,
    status,
    ot:keepsWorkedTime ? Number(record.ot || 0) : 0,
    entrada:keepsWorkedTime ? (record.entrada || "") : "",
    intervaloSaida:keepsWorkedTime ? (record.intervaloSaida || "") : "",
    intervaloRetorno:keepsWorkedTime ? (record.intervaloRetorno || "") : "",
    saida:keepsWorkedTime ? (record.saida || "") : "",
    workedMinutes:keepsWorkedTime ? Number(record.workedMinutes || 0) : 0,
    atrasoMin:keepsWorkedTime ? Number(record.atrasoMin || 0) : 0,
    obraId:status ? String(obraId || record.obraId || "") : String(record.obraId || ""),
  };
};

export const applyAttendanceStatus = ({
  data,
  employeeId,
  date,
  status,
  obraId,
  currentDate,
  toggle=true,
} = {}) => {
  const previous=data?.attendance?.[employeeId]?.[date];
  const normalizedPrevious=normalizeAttendanceRecord(previous);
  const nextStatus=toggle && normalizedPrevious?.status === status ? null : status;

  return {
    ...data,
    attendance:{
      ...(data?.attendance || {}),
      [employeeId]:{
        ...(data?.attendance?.[employeeId] || {}),
        [date]:buildRecord({previous,status:nextStatus,obraId}),
      },
    },
    // O primeiro lançamento do dia também confirma a equipe. Assim o
    // operador não precisa executar uma etapa separada antes de bater ponto.
    dailyCheckDate:date === currentDate ? currentDate : (data?.dailyCheckDate || ""),
  };
};

export const applyAttendanceStatusBatch = ({
  data,
  employees=[],
  date,
  status,
  obraId,
  currentDate,
} = {}) => {
  let next=data;
  for (const employee of employees) {
    next=applyAttendanceStatus({
      data:next,
      employeeId:employee.id,
      date,
      status,
      obraId,
      currentDate,
      toggle:false,
    });
  }
  return next;
};

export const applyAttendanceServerResult = (data, result = {}) => {
  let next=data;
  if(result.employeeAllocations?.length){
    next={...next,employees:(next.employees||[]).map(employee=>{
      const allocation=result.employeeAllocations.find(a=>String(a.employeeId)===String(employee.id));
      // Respostas atrasadas/repetidas não revertem uma transferência ou
      // edição de cadastro que o cliente já recebeu com versão posterior.
      if(!allocation||Number(employee.version||0)>=allocation.version)return employee;
      return {...employee,obra:allocation.obraId,version:allocation.version,updatedAt:allocation.updatedAt,
        ...(allocation.updatedBy?{updatedBy:allocation.updatedBy,updatedById:allocation.updatedById}:{}),
        obraHistory:[...(employee.obraHistory||[]),allocation.historyEntry]};
    })};
  }
  if(Array.isArray(result.attendance)){
    const attendance={...(next?.attendance||{})};
    for(const patch of result.attendance){
      const employeeId=String(patch?.employeeId||"");
      const date=String(patch?.date||"");
      if(!employeeId||!date)continue;
      const days={...(attendance[employeeId]||{})};
      if(patch.record)days[date]=normalizeAttendanceRecord(patch.record);
      else delete days[date];
      if(Object.keys(days).length)attendance[employeeId]=days;
      else delete attendance[employeeId];
    }
    next={...next,attendance};
  }
  if(result.dailyCheckDate)next={...next,dailyCheckDate:String(result.dailyCheckDate)};
  if(result.lock?.id){
    next={...next,attendanceLocks:{...(next?.attendanceLocks||{}),[result.lock.id]:result.lock}};
  }
  if(result.unlockRequest?.id){
    const requests=Array.isArray(next?.unlockRequests)?next.unlockRequests:[];
    const exists=requests.some(item=>String(item?.id)===String(result.unlockRequest.id));
    next={...next,unlockRequests:exists
      ?requests.map(item=>String(item?.id)===String(result.unlockRequest.id)?result.unlockRequest:item)
      :[...requests,result.unlockRequest],
    };
  }
  return next;
};
