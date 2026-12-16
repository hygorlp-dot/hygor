"""Identidade do comprovante incluída no PDF antes da assinatura.

Não substitui validação PAdES/ICP-Brasil: o worker a exige separadamente.
Não modifica PDF assinado nem migra recibos antigos.
"""
import io
import json
from datetime import datetime
from zoneinfo import ZoneInfo
from pyhanko.pdf_utils.reader import PdfFileReader

PREFIX='MARCELL-PONTO-VINCULO-1:'
FIELDS=('versao','companyId','employeeId','eventId','estabelecimentoId','nsr','marcadoEm','timezone')

def normalizar_vinculo(value):
    if not isinstance(value,dict):raise ValueError('VINCULO_PDF_AUSENTE')
    result={key:value.get(key) for key in FIELDS}
    if type(result['versao']) is not int or result['versao']!=1:raise ValueError('VERSAO_VINCULO_PDF_INVALIDA')
    for key in ('companyId','employeeId','eventId','estabelecimentoId','timezone'):
        if not isinstance(result[key],str) or not 1<=len(result[key])<=100 or result[key]!=result[key].strip():raise ValueError('IDENTIDADE_VINCULO_PDF_INVALIDA')
    if type(result['nsr']) is not int or not 1<=result['nsr']<=999999999:raise ValueError('NSR_VINCULO_PDF_INVALIDO')
    marked=result['marcadoEm']
    if not isinstance(marked,str) or len(marked)>40:raise ValueError('HORARIO_VINCULO_PDF_INVALIDO')
    parsed=datetime.fromisoformat(marked.replace('Z','+00:00'))
    if parsed.tzinfo is None:raise ValueError('FUSO_VINCULO_PDF_AUSENTE')
    ZoneInfo(result['timezone'])
    return result

def assunto_vinculo(value):
    return PREFIX+json.dumps(normalizar_vinculo(value),sort_keys=True,separators=(',',':'),ensure_ascii=True)

def validar_vinculo_pdf(raw,manifesto):
    expected=normalizar_vinculo(manifesto)
    reader=PdfFileReader(io.BytesIO(raw),strict=True)
    subject=str(reader.trailer['/Info']['/Subject'])
    if not subject.startswith(PREFIX) or len(subject)>3000:raise ValueError('VINCULO_PDF_AUSENTE')
    actual=json.loads(subject[len(PREFIX):])
    if not isinstance(actual,dict) or set(actual)!=set(FIELDS) or normalizar_vinculo(actual)!=expected:raise ValueError('VINCULO_PDF_DIVERGENTE')
    return expected
