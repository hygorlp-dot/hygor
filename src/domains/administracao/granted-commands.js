import { canManageD4Profiles } from "./d4-action-restrictions.js";

export const GRANTED_COMMANDS_AUDIT = "granted_commands_changed";

export const canManageGrantedCommands = user => canManageD4Profiles(user);

export const normalizeGrantedCommands = (value, validSet = null) => {
  if (!Array.isArray(value)) return [];
  const items = value
    .filter(item => typeof item === "string" && item.trim().length > 0)
    .filter(item => !validSet || validSet.has(item));
  return [...new Set(items)].sort();
};

export const grantedCommandsFor = (user, validSet = null) =>
  normalizeGrantedCommands(user?.grantedCommands, validSet);

export const hasGrantedCommand = (user, commandType, validSet = null) => Boolean(
  user &&
  user.active !== false &&
  typeof commandType === "string" &&
  Array.isArray(user.grantedCommands) &&
  user.grantedCommands.includes(commandType) &&
  (!validSet || validSet.has(commandType))
);
