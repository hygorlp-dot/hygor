import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { consultarAcoesLiberadas, salvarAcoesLiberadas } from "../../../api.js";
import { contar } from "../../../design-system/copy.js";
import { FormSection } from "../../../design-system/patterns/FormSection.jsx";
import { ScopeNote } from "../../../design-system/patterns/ScopeNote.jsx";
import { TaskDisclosure } from "../../../design-system/patterns/TaskDisclosure.jsx";
import { Button } from "../../../design-system/primitives/Button.jsx";
import { Checkbox } from "../../../design-system/primitives/Checkbox.jsx";
import { Dialog } from "../../../design-system/primitives/Dialog.jsx";
import { Input } from "../../../design-system/primitives/Input.jsx";
import { Select } from "../../../design-system/primitives/Select.jsx";
import { Textarea } from "../../../design-system/primitives/Textarea.jsx";
import { activeCompany } from "../../../lib/company-scope.js";
import { allowedTabsForUser } from "../abas-acesso.js";
import "./d4-restrictions.css";

const timeFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
const normalize = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function GrantedCommandsDialog({
  memberId,
  companyId,
  companyLabel,
  roleLabel,
  workLabel,
  tabLabel = tab => tab,
  onClose,
  update,
}) {
  const [profile, setProfile] = useState(null);
  const [catalog, setCatalog] = useState([]);
  const [draft, setDraft] = useState([]);
  const [history, setHistory] = useState([]);
  const [query, setQuery] = useState("");
  const [area, setArea] = useState("all");
  const [enableRequiredTabs, setEnableRequiredTabs] = useState(false);
  const [reason, setReason] = useState("");
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const reviewRef = useRef(null);
  const reviewButton = useRef(null);
  const noticeRef = useRef(null);
  const submission = useRef(false);
  const version = useRef(0);

  const load = useCallback(async () => {
    if (activeCompany() !== companyId) return;
    const request = ++version.current;
    setLoading(true);
    setError("");
    try {
      const response = await consultarAcoesLiberadas(memberId);
      if (request !== version.current) return;
      if (response.status !== 200) throw new Error(response.error || "Não foi possível consultar as ações liberadas.");
      setProfile(response.profile);
      setCatalog(Array.isArray(response.catalog) ? response.catalog : []);
      setDraft(response.profile.grantedCommands || []);
      setHistory(Array.isArray(response.history) ? response.history : []);
      setEnableRequiredTabs(false);
      setReason("");
      setReview(false);
      setConflict(false);
    } catch (failure) {
      if (request === version.current) setError(failure.message);
    } finally {
      if (request === version.current) setLoading(false);
    }
  }, [memberId, companyId]);

  useEffect(() => {
    load();
    return () => { version.current += 1; };
  }, [load]);
  useEffect(() => { if (review) reviewRef.current?.focus(); }, [review]);
  useEffect(() => { if (notice && !loading) noticeRef.current?.focus(); }, [notice, loading]);

  const byType = useMemo(() => new Map(catalog.map(item => [item.type, item])), [catalog]);
  const areas = useMemo(() => [...new Set(catalog.map(item => item.area))], [catalog]);
  const memberTabs = useMemo(() => {
    if (!profile) return new Set();
    return new Set(allowedTabsForUser({
      role: profile.role,
      obraId: profile.obraId,
      accessTabs: profile.tabs,
    }));
  }, [profile]);

  const added = useMemo(() => (
    profile ? draft.filter(type => !(profile.grantedCommands || []).includes(type)) : []
  ), [profile, draft]);
  const removed = useMemo(() => (
    profile ? (profile.grantedCommands || []).filter(type => !draft.includes(type)) : []
  ), [profile, draft]);
  const hasChanges = added.length > 0 || removed.length > 0;

  const missingTabsForAdded = useMemo(() => {
    if (!profile || profile.role === "admin") return [];
    const missing = new Set();
    for (const type of added) {
      const item = byType.get(type);
      for (const tab of item?.requiredTabs || []) {
        if (tab !== "config" && !memberTabs.has(tab)) missing.add(tab);
      }
    }
    return [...missing];
  }, [profile, added, byType, memberTabs]);

  const groups = useMemo(() => {
    const term = normalize(query).trim();
    const filtered = catalog.filter(item =>
      (area === "all" || item.area === area) &&
      (!term || normalize(`${item.label} ${item.area} ${item.type}`).includes(term))
    );
    const map = new Map();
    for (const item of filtered) {
      if (!map.has(item.area)) map.set(item.area, []);
      map.get(item.area).push(item);
    }
    return [...map.entries()];
  }, [catalog, query, area]);

  const labelOf = type => byType.get(type)?.label || type;
  const formatActionList = ids => (Array.isArray(ids) && ids.length ? ids.map(labelOf).join(", ") : "Nenhuma");
  const toggleCommand = type => {
    setDraft(current => (current.includes(type) ? current.filter(item => item !== type) : [...current, type].sort()));
    setNotice("");
  };

  const confirm = async () => {
    if (submission.current || !profile || !hasChanges || !reason.trim() || conflict) return;
    submission.current = true;
    setBusy(true);
    setError("");
    const request = version.current;
    try {
      const ready = await update({ __aguardarFila: true });
      if (request !== version.current || activeCompany() !== companyId) return;
      if (!ready?.ok) throw new Error("Conclua o salvamento pendente antes de confirmar as ações liberadas.");
      const response = await salvarAcoesLiberadas(
        memberId,
        profile,
        draft,
        Boolean(enableRequiredTabs && missingTabsForAdded.length),
        reason.trim(),
      );
      if (request !== version.current) return;
      if (response.status !== 200) {
        setConflict(response.status === 409);
        throw new Error(response.error || "Não foi possível confirmar as ações liberadas.");
      }
      if (response.data) await update({ __adotarServidor: true, data: response.data, updatedAt: response.updatedAt });
      setNotice("Ações liberadas confirmadas.");
      await load();
    } catch (failure) {
      if (request === version.current) setError(failure.message);
    } finally {
      submission.current = false;
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      title="Ações liberadas"
      size="wide"
      protectEdits={false}
      onOpenChange={() => { if (!busy) onClose(); }}
      footer={review ? (
        <>
          <Button variant="ghost" disabled={busy} onClick={() => { setReview(false); requestAnimationFrame(() => reviewButton.current?.focus()); }}>
            Voltar à edição
          </Button>
          <Button disabled={busy || conflict || !reason.trim()} onClick={confirm}>
            {busy ? "Confirmando…" : "Confirmar liberações"}
          </Button>
        </>
      ) : (
        <>
          <Button variant="ghost" disabled={busy} onClick={onClose}>Fechar</Button>
          <Button ref={reviewButton} disabled={loading || conflict || !hasChanges} onClick={() => setReview(true)}>
            Revisar alterações
          </Button>
        </>
      )}
    >
      <div className="d4-restrictions">
        {notice && <p role="status" tabIndex={-1} ref={noticeRef}>{notice}</p>}
        {error && (
          <div>
            <p role="alert">{error}</p>
            {(!profile || conflict || (!loading && !review)) && (
              <Button variant="outline" disabled={loading || busy} onClick={load}>
                Recarregar configuração
              </Button>
            )}
          </div>
        )}
        {loading && <p role="status">Consultando ações liberadas…</p>}
        {profile && (
          <>
            <ScopeNote title={profile.name}>
              {companyLabel} · {roleLabel(profile.role)} · {workLabel(profile.obraId)}
            </ScopeNote>
            {review ? (
              <FormSection>
                <h3 tabIndex={-1} ref={reviewRef}>Conferir alterações</h3>
                {added.length > 0 && (
                  <p><strong>Liberar ({contar(added.length, "ação", "ações")}):</strong> {formatActionList(added)}</p>
                )}
                {removed.length > 0 && (
                  <p><strong>Retirar ({contar(removed.length, "ação", "ações")}):</strong> {formatActionList(removed)}</p>
                )}
                {enableRequiredTabs && missingTabsForAdded.length > 0 && (
                  <p role="note">Abas habilitadas junto com a liberação: {missingTabsForAdded.map(tabLabel).join(", ")}.</p>
                )}
                <Textarea
                  label="Motivo da alteração"
                  required
                  value={reason}
                  disabled={busy}
                  maxLength={500}
                  onChange={event => setReason(event.target.value)}
                />
              </FormSection>
            ) : (
              <>
                <p>
                  Ações do perfil-base permanecem disponíveis automaticamente. Liberações extras ampliam apenas o comando escolhido, mantendo a restrição de obra e as travas D4.
                </p>
                {missingTabsForAdded.length > 0 && (
                  <FormSection title="Abas necessárias">
                    <p role="note">
                      As ações marcadas exigem acesso às abas: {missingTabsForAdded.map(tabLabel).join(", ")}.
                    </p>
                    <Checkbox
                      label="Liberar também as abas necessárias para as ações concedidas"
                      checked={enableRequiredTabs}
                      disabled={busy || conflict}
                      onChange={event => setEnableRequiredTabs(event.target.checked)}
                    />
                  </FormSection>
                )}
                <div className="d4-restrictions__filters">
                  <Input
                    label="Buscar ação"
                    type="search"
                    placeholder="Nome, área ou código"
                    value={query}
                    onChange={event => setQuery(event.target.value)}
                  />
                  <Select
                    label="Área"
                    value={area}
                    onChange={event => setArea(event.target.value)}
                    options={[
                      { value: "all", label: "Todas as áreas" },
                      ...areas.map(item => ({ value: item, label: item })),
                    ]}
                  />
                </div>
                {groups.map(([groupArea, items]) => (
                  <FormSection key={groupArea} title={groupArea}>
                    <div className="d4-restrictions__list">
                      {items.map(item => {
                        const fromRole = item.defaultRoles.includes(profile.role);
                        const grantedExtra = draft.includes(item.type);
                        const missingTabs = (item.requiredTabs || []).filter(tab => tab !== "config" && !memberTabs.has(tab));
                        const sourceLabel = fromRole
                          ? "Já incluída no perfil"
                          : grantedExtra
                            ? "Liberação extra ativa"
                            : "Não incluída no perfil";
                        return (
                          <div key={item.type} className="d4-restrictions__item">
                            <Checkbox
                              label={item.label}
                              checked={fromRole || grantedExtra}
                              disabled={fromRole || loading || busy || conflict}
                              onChange={() => toggleCommand(item.type)}
                            />
                            <p className="d4-restrictions__meta">
                              {sourceLabel}
                              {!fromRole && missingTabs.length > 0 && ` · Aba necessária: ${missingTabs.map(tabLabel).join(", ")}`}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </FormSection>
                ))}
                {!groups.length && <p role="status">Nenhuma ação encontrada para este filtro.</p>}
                <TaskDisclosure summary="Histórico das liberações">
                  {history.length ? (
                    <ol className="d4-restrictions__history">
                      {history.map(entry => (
                        <li key={entry.id}>
                          <strong>{entry.actorName}</strong> · <time dateTime={entry.createdAt}>{timeFormat.format(new Date(entry.createdAt))}</time>
                          <p>{entry.reason}</p>
                          <p>Liberadas · {formatActionList(entry.added)}</p>
                          <p>Retiradas · {formatActionList(entry.removed)}</p>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p>Nenhuma alteração registrada.</p>
                  )}
                </TaskDisclosure>
              </>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
}
