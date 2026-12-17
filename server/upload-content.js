
import JSZip from 'jszip';

const images = new Set(['image/jpeg','image/png','image/webp','image/gif']);
const formats = new Map([
  ['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp'], ['image/gif', 'gif'],
  ['application/pdf', 'pdf'], ['application/xml', 'xml'], ['text/xml', 'xml'],
  ['text/plain', 'txt'], ['audio/webm', 'webm'], ['audio/ogg', 'ogg'], ['audio/mp4', 'm4a'],
  ['audio/mpeg', 'mp3'], ['audio/wav', 'wav'],
  ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'docx'],
  ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'xlsx'],
]);
const patrimony = new Set(['image/jpeg','image/png','image/webp','application/pdf','application/xml','text/xml']);
export const acceptsUploadType = (mime, destination) => destination === 'patrimonio'
  ? patrimony.has(mime)
  : destination === 'chat' ? formats.has(mime) && !mime.endsWith('/xml') : images.has(mime);

const ascii = (bytes, value, offset = 0) =>
  bytes.length >= offset + value.length && bytes.toString('ascii', offset, offset + value.length) === value &&
  bytes.subarray(offset, offset + value.length).equals(Buffer.from(value, 'ascii'));
const hex = (bytes, value) => bytes.subarray(0, value.length / 2).equals(Buffer.from(value, 'hex'));
const asText = bytes => new TextDecoder('utf-8', {fatal:true}).decode(bytes);
async function matchesFormat(bytes, ext) {
  switch (ext) {
    case 'jpg': return bytes.length >= 8 && hex(bytes, 'ffd8ff') && bytes.subarray(-2).equals(Buffer.from('ffd9', 'hex'));
    case 'png': return bytes.length >= 45 && hex(bytes, '89504e470d0a1a0a') && bytes.readUInt32BE(8) === 13 && ascii(bytes, 'IHDR', 12) && ascii(bytes, 'IEND', bytes.length - 8);
    case 'webp': return bytes.length >= 20 && ascii(bytes,'RIFF') && ascii(bytes,'WEBP',8) && bytes.readUInt32LE(4) === bytes.length - 8 && ['VP8 ','VP8L','VP8X'].some(type=>ascii(bytes,type,12));
    case 'gif': return bytes.length >= 14 && (ascii(bytes,'GIF87a') || ascii(bytes,'GIF89a')) && bytes.at(-1) === 0x3b;
    case 'pdf': return /^%PDF-\d\.\d/.test(bytes.subarray(0,16).toString('latin1')) && /%%EOF\s*$/.test(bytes.subarray(-1024).toString('latin1'));
    case 'webm': return hex(bytes,'1a45dfa3') && bytes.subarray(0,256).includes(Buffer.from('webm'));
    case 'ogg': return bytes.length >= 27 && ascii(bytes,'OggS') && bytes[4] === 0;
    case 'm4a': return bytes.length >= 16 && ascii(bytes,'ftyp',4) && ['M4A ','mp42','mp41','isom'].some(brand=>ascii(bytes,brand,8));
    case 'wav': return bytes.length >= 44 && ascii(bytes,'RIFF') && ascii(bytes,'WAVE',8) && bytes.readUInt32LE(4) === bytes.length - 8;
    case 'mp3': return bytes.length >= 16 && (ascii(bytes,'ID3') || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0 && (bytes[1] & 0x06) !== 0));
    case 'txt': return !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(asText(bytes));
    case 'xml': {
      const text = asText(bytes);
      return /^\s*(?:<\?xml[\s\S]*?\?>\s*)?<[A-Za-z_][\w.:-]*(?:\s|\/?>)/.test(text) &&
        !/<!DOCTYPE|<!ENTITY/i.test(text);
    }
    case 'docx':
    case 'xlsx': {
      if (!hex(bytes,'504b0304')) return false;
      const zip = await JSZip.loadAsync(bytes); // Não extrai nem descomprime entradas.
      const entries = Object.keys(zip.files);
      const main = ext === 'docx' ? 'word/document.xml' : 'xl/workbook.xml';
      return entries.length <= 2048 && !!zip.file('[Content_Types].xml') && !!zip.file(main) &&
        !entries.some(name=>/vbaProject|\/embeddings\/|\/activeX\//i.test(name));
    }
    default: return false;
  }
}

export async function validateUploadContent(dataUrl, destination, maxBytes) {
  if (typeof dataUrl !== 'string') return {status:400};
  const comma = dataUrl.indexOf(',');
  if (comma < 0 || comma > 160) return {status:400};
  const header = /^data:([a-z0-9.+-]+\/[a-z0-9.+-]+)(?:;codecs=([a-z0-9.-]+))?;base64$/i.exec(dataUrl.slice(0, comma));
  const mime = header?.[1].toLowerCase();
  if (header?.[2] && !(/^audio\/(webm|ogg|mp4)$/.test(mime))) return {status:400};
  if (!acceptsUploadType(mime, destination)) return {status:400};
  const encoded = dataUrl.slice(comma + 1);
  if (encoded.length > Math.ceil(maxBytes / 3) * 4) return {status:413};
  if (!encoded || encoded.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) return {status:400};
  const buffer = Buffer.from(encoded, 'base64');
  if (buffer.length > maxBytes) return {status:413};
  if (buffer.toString('base64') !== encoded) return {status:400};
  const ext = formats.get(mime);
  try {
    return await matchesFormat(buffer, ext) ? {status:200, mime, ext, buffer} : {status:400};
  } catch { return {status:400}; }
}
