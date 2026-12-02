import { prisma } from "@/lib/prisma";

const DIAS_POR_MES = 30.44;

function diffDias(a: Date, b: Date): number {
  return Math.max(0, (b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export type PeriodoUso = {
  tipo: "LOCACAO" | "PARADO";
  inicio: Date;
  fim: Date | null; // null = em andamento até hoje
  patientNome?: string;
  patientId?: string;
  dias: number;
};

export type VidaUtilEquipamento = {
  marcoInicial: Date | null;
  periodos: PeriodoUso[];
  totalMesesLocacao: number;
  totalMesesParado: number;
};

/**
 * Monta a linha do tempo de uso de um equipamento: cada vínculo com
 * paciente (EquipmentAssignment) vira um período "em locação", e os
 * intervalos entre eles (ou antes do primeiro / depois do último) viram
 * período "parado". O ponto de partida é a "Data de início de uso" do
 * equipamento quando cadastrada, ou o início do primeiro vínculo conhecido.
 */
export async function getVidaUtilEquipamento(
  equipmentId: string
): Promise<VidaUtilEquipamento | null> {
  const equipment = await prisma.equipment.findUnique({ where: { id: equipmentId } });
  if (!equipment) return null;

  const assignments = await prisma.equipmentAssignment.findMany({
    where: { equipmentId },
    include: { patient: { select: { id: true, nome: true } } },
    orderBy: { inicio: "asc" },
  });

  const hoje = new Date();
  const marcoInicial = equipment.dataInicioUso ?? assignments[0]?.inicio ?? null;
  const periodos: PeriodoUso[] = [];
  let cursor = marcoInicial;

  for (let i = 0; i < assignments.length; i++) {
    const a = assignments[i];
    const proximo = assignments[i + 1];
    const fimEfetivo = a.fim ?? (proximo ? proximo.inicio : hoje);

    if (cursor && a.inicio.getTime() > cursor.getTime()) {
      periodos.push({
        tipo: "PARADO",
        inicio: cursor,
        fim: a.inicio,
        dias: diffDias(cursor, a.inicio),
      });
    }

    periodos.push({
      tipo: "LOCACAO",
      inicio: a.inicio,
      fim: a.fim,
      patientNome: a.patient?.nome,
      patientId: a.patientId ?? undefined,
      dias: diffDias(a.inicio, fimEfetivo),
    });

    cursor = fimEfetivo;
  }

  if (cursor && cursor.getTime() < hoje.getTime()) {
    periodos.push({ tipo: "PARADO", inicio: cursor, fim: null, dias: diffDias(cursor, hoje) });
  }

  const totalDiasLocacao = periodos
    .filter((p) => p.tipo === "LOCACAO")
    .reduce((s, p) => s + p.dias, 0);
  const totalDiasParado = periodos
    .filter((p) => p.tipo === "PARADO")
    .reduce((s, p) => s + p.dias, 0);

  return {
    marcoInicial,
    periodos,
    totalMesesLocacao: Math.round(totalDiasLocacao / DIAS_POR_MES),
    totalMesesParado: Math.round(totalDiasParado / DIAS_POR_MES),
  };
}
