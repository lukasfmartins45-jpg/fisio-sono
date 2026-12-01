import { prisma } from "@/lib/prisma";
import { MESES_LONGOS } from "@/lib/constants";
import { markElapsedMonthsAsPending } from "@/lib/actions/payments";

export type PendingItem = { ano: number; mes: number; paymentId: string };

export type PendingGroup = {
  patientId: string;
  patientName: string;
  telefone: string | null;
  itens: PendingItem[];
  paymentIds: string[];
  novosPaymentIds: string[]; // ainda sem lembrete enviado
  valorTotal: number;
  ultimoLembreteEm: Date | null;
};

/**
 * Pagamentos pendentes de meses já decorridos (não cobra meses futuros),
 * agrupados por paciente. Propositalmente NÃO filtra pela situação da
 * locação (EM_LOCACAO/FINALIZADO): um paciente que já encerrou a locação
 * mas ainda deve algum mês continua aparecendo aqui — só some quando quitar
 * a dívida (o pagamento deixa de ter status PENDENTE).
 */
export async function listPendingByPatient(): Promise<PendingGroup[]> {
  await markElapsedMonthsAsPending();
  const now = new Date();
  const anoAtual = now.getFullYear();
  const mesAtual = now.getMonth() + 1;

  const [payments, priceTables] = await Promise.all([
    prisma.monthlyPayment.findMany({
      where: {
        status: "PENDENTE",
        OR: [
          { rentalPeriod: { ano: { lt: anoAtual } } },
          { rentalPeriod: { ano: anoAtual }, mes: { lte: mesAtual } },
        ],
      },
      include: { rentalPeriod: { include: { patient: true } } },
      orderBy: [
        { rentalPeriod: { patient: { nome: "asc" } } },
        { rentalPeriod: { ano: "asc" } },
        { mes: "asc" },
      ],
    }),
    prisma.priceTable.findMany(),
  ]);

  const valorPorAno = new Map(priceTables.map((p) => [p.ano, p.valor]));
  const groups = new Map<string, PendingGroup>();

  for (const p of payments) {
    const patientId = p.rentalPeriod.patientId;
    let group = groups.get(patientId);
    if (!group) {
      group = {
        patientId,
        patientName: p.rentalPeriod.patient.nome,
        telefone: p.rentalPeriod.patient.telefone,
        itens: [],
        paymentIds: [],
        novosPaymentIds: [],
        valorTotal: 0,
        ultimoLembreteEm: null,
      };
      groups.set(patientId, group);
    }
    group.itens.push({ ano: p.rentalPeriod.ano, mes: p.mes, paymentId: p.id });
    group.paymentIds.push(p.id);
    group.valorTotal += valorPorAno.get(p.rentalPeriod.ano) ?? 0;
    if (!p.lembreteEnviadoEm) group.novosPaymentIds.push(p.id);
    if (
      p.lembreteEnviadoEm &&
      (!group.ultimoLembreteEm || p.lembreteEnviadoEm > group.ultimoLembreteEm)
    ) {
      group.ultimoLembreteEm = p.lembreteEnviadoEm;
    }
  }

  return Array.from(groups.values());
}

export function formatMesesList(itens: PendingItem[]): string {
  const rotulos = itens.map((i) => `${MESES_LONGOS[i.mes - 1]}/${i.ano}`);
  if (rotulos.length === 1) return rotulos[0];
  return `${rotulos.slice(0, -1).join(", ")} e ${rotulos[rotulos.length - 1]}`;
}

export function formatValor(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function reminderMessageParams(group: PendingGroup): string[] {
  return [group.patientName, formatMesesList(group.itens), formatValor(group.valorTotal)];
}
