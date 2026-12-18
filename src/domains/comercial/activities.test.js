import { describe, expect, it } from "vitest";
import { activityPriority, canonicalActivities, nextActivityFor } from "./activities.js";

describe("atividades comerciais", () => {
  const commercial = {
    atividades: [{ id: "a1", titulo: "Ligar", leadId: "L1", dataHora: "2026-12-10T10:00:00Z" }, { id: "a2", status: "concluida", dataHora: "2026-12-01T10:00:00Z", leadId: "L1" }],
    reunioes: [
      { id: "r1", tipo: "online", leadId: "L1", dataHora: "2026-12-09T15:00:00Z", status: "realizada", resumo: "ok" },
      { id: "r2", tipo: "presencial", leadId: "L2", dataHora: "2026-12-11T15:00:00Z", status: "cancelada" },
      { id: "r3", leadId: "L1", dataHora: "2026-12-12T15:00:00Z" },
    ],
  };
  const list = canonicalActivities(commercial);

  it("une atividades e reuniões antigas no mesmo formato", () => {
    expect(list).toHaveLength(5);
    expect(list[0]).toMatchObject({ title: "Ligar", kind: "tarefa", status: "pendente" });
    expect(list.find(a => a.legacyMeetingId === "r1")).toMatchObject({ kind: "reuniao_online", status: "concluida", resultado: "ok" });
    expect(list.find(a => a.legacyMeetingId === "r2")).toMatchObject({ kind: "reuniao_presencial", status: "cancelada" });
    expect(list.find(a => a.legacyMeetingId === "r3")).toMatchObject({ status: "pendente", title: "Reunião" });
    expect(canonicalActivities(undefined)).toEqual([]);
  });

  it("escolhe a próxima atividade pendente do lead", () => {
    expect(nextActivityFor(list, { leadId: "L1" })?.id).toBe("a1");
    expect(nextActivityFor(list, { leadId: "L2" })).toBeNull();
    expect(nextActivityFor(list, { opportunityId: "nada" })).toBeNull();
  });

  it("prioriza atrasada, depois a de hoje, e trata ausência como baixa", () => {
    const agora = new Date("2026-12-10T12:00:00Z").getTime();
    expect(activityPriority({ dataHora: "2026-12-09T10:00:00Z" }, agora)).toBe(0);
    expect(activityPriority({ dataHora: new Date(agora + 60_000).toISOString() }, agora)).toBe(1);
    expect(activityPriority({ dataHora: "2026-12-20T10:00:00Z" }, agora)).toBe(3);
    expect(activityPriority(null, agora)).toBe(3);
  });
});
