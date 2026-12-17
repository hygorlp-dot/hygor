import {acceptsUploadType} from "./upload-content.js";
import {podeAcessarAba} from "../src/domains/administracao/abas-acesso.js";
import {canWriteWorkFiles} from './work-file-permissions.js';

export const UPLOAD_DESTINATION = Object.freeze({
  WORK: "work",
  CHAT: "chat",
  PATRIMONIO: "patrimonio",
});

export const uploadDestination = folder => {
  if(folder===UPLOAD_DESTINATION.CHAT)return UPLOAD_DESTINATION.CHAT;
  if(folder===UPLOAD_DESTINATION.PATRIMONIO)return UPLOAD_DESTINATION.PATRIMONIO;
  return UPLOAD_DESTINATION.WORK;
};

export function canUploadToDestination(user, { obraId, folder } = {}) {
  if (!user || user.active === false) return false;
  const destination=uploadDestination(folder);
  if (destination === UPLOAD_DESTINATION.CHAT) return podeAcessarAba(user, "chat");
  if (destination === UPLOAD_DESTINATION.PATRIMONIO) {
    return ["admin","financeiro","compras"].includes(user.role) && (user.role==="admin" || !user.obraId);
  }
  if (!canWriteWorkFiles(user)) return false;
  if (!user.obraId) return true;
  return String(obraId || "") === String(user.obraId);
}

export const isAcceptedUploadMime = (mime, folder) => acceptsUploadType(String(mime || "").toLowerCase(), uploadDestination(folder));

export function uploadStoragePrefix({ obraId, folder } = {}) {
  const destination=uploadDestination(folder);
  if (destination === UPLOAD_DESTINATION.CHAT) return "chat";
  if (destination === UPLOAD_DESTINATION.PATRIMONIO) return "patrimonio";
  return String(obraId || "geral").replace(/[^a-zA-Z0-9_-]/g, "") || "geral";
}
