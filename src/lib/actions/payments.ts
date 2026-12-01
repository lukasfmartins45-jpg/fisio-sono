"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { PAYMENT_STATUS, RENTAL_STATUS } from "@/lib/constants";
import { syncEquipmentOnRentalToggle } from "@/lib/equipment-status";

export async function getOrCreateRentalPeriod(patientId: string, ano: number) {
  const existing = await prisma.rentalPeriod.findUnique({
    where: { patientId_ano: { patientId, ano } },
  });
  if (existing) return existing;

  return prisma.rentalPeriod.create({
    data: {
      patientId,
      ano,
      status: "EM_LOCACAO",
      payments: {
        create: Array.from({ length: 12 }, (_, i) => ({ mes: i + 1, status: null })),
      },
    },
  });
}

export async function addPatientToYearAction(patientId: string, ano: number) {
  await requireSession();
  const rentalPeriod = await getOrCreateRentalPeriod(patientId, ano);
  revalidatePath("/pagamentos");
  revalidatePath(`/pacientes/${patientId}`);
  return rentalPeriod;
}

/**
 * Chamado logo após cadastrar um paciente: já entra na aba Pagamentos com
 * o mês do início da locação marcado como pago (pago na entrega do
 * equipamento) e o mês seguinte como pendente (cobrado depois). Se não for
 * pago até lá, aparece sozinho na aba Cobranças.
 */
export async function ensureInitialPaymentsForNewPatient(
  patientId: string,
  dataReferencia: Date
) {
  const ano = dataReferencia.getFullYear();
  const mes = dataReferencia.getMonth() + 1;

  const period = await getOrCreateRentalPeriod(patientId, ano);
  await prisma.monthlyPayment.update({
    where: { rentalPeriodId_mes: { rentalPeriodId: period.id, mes } },
    data: { status: "PAGO" },
  });

  const proximo = mes === 12 ? { ano: ano + 1, mes: 1 } : { ano, mes: mes + 1 };
  const periodProximo =
    proximo.ano === ano ? period : await getOrCreateRentalPeriod(patientId, proximo.ano);
  await prisma.monthlyPayment.update({
    where: { rentalPeriodId_mes: { rentalPeriodId: periodProximo.id, mes: proximo.mes } },
    data: { status: "PENDENTE" },
  });

  revalidatePath("/pagamentos");
  revalidatePath("/cobrancas");
  revalidatePath(`/pacientes/${patientId}`);
}

/** Mesmo dia do mês do início da locação, dentro do mês informado (com
 * ajuste se esse mês for mais curto — ex: início dia 31 cai no dia 28/29
 * em fevereiro). */
function dataAniversarioMensal(ano: number, mesIndex0: number, dia: number): Date {
  const ultimoDiaDoMes = new Date(ano, mesIndex0 + 1, 0).getDate();
  return new Date(ano, mesIndex0, Math.min(dia, ultimoDiaDoMes));
}

/**
 * Mantém os meses de locações ativas sempre em dia: garante que todo
 * paciente com locação ativa já tenha o período do ano corrente criado
 * (mesmo virando o ano sem ninguém mexer manualmente), e marca como
 * "pendente" todo mês cujo ciclo mensal (contado a partir do dia exato do
 * início da locação de cada paciente, não do dia 1º do mês) já se
 * completou e ainda não tem status (nem pago, nem cortesia). Assim, cada
 * paciente só fica devendo a partir do seu próprio "aniversário" mensal,
 * não no mesmo dia que todo mundo.
 */
export async function markElapsedMonthsAsPending() {
  const now = new Date();
  const ano = now.getFullYear();
  const mesAtual = now.getMonth() + 1;

  const patientesSemPeriodoAtual = await prisma.patient.findMany({
    where: {
      fimLocacao: null,
      rentalPeriods: { some: { status: "EM_LOCACAO" } },
      NOT: { rentalPeriods: { some: { ano } } },
    },
    select: { id: true },
  });
  for (const patient of patientesSemPeriodoAtual) {
    await getOrCreateRentalPeriod(patient.id, ano);
  }

  const periodos = await prisma.rentalPeriod.findMany({
    where: { ano, status: "EM_LOCACAO" },
    include: {
      patient: { select: { inicioLocacao: true } },
      payments: { where: { status: null } },
    },
  });

  const idsParaPendente: string[] = [];
  for (const periodo of periodos) {
    const inicio = periodo.patient.inicioLocacao;
    if (!inicio) {
      // Sem data de início cadastrada: não dá pra saber o "aniversário"
      // mensal, então cai no critério simples de mês já iniciado.
      for (const pagamento of periodo.payments) {
        if (pagamento.mes <= mesAtual) idsParaPendente.push(pagamento.id);
      }
      continue;
    }

    const diaInicio = inicio.getDate();
    const mesInicio = inicio.getFullYear() === ano ? inicio.getMonth() + 1 : 0;
    for (const pagamento of periodo.payments) {
      if (pagamento.mes < mesInicio) continue; // nunca mês anterior ao início
      const limite = dataAniversarioMensal(ano, pagamento.mes - 1, diaInicio);
      if (now >= limite) idsParaPendente.push(pagamento.id);
    }
  }

  if (idsParaPendente.length > 0) {
    await prisma.monthlyPayment.updateMany({
      where: { id: { in: idsParaPendente } },
      data: { status: "PENDENTE" },
    });
  }
}

/**
 * Correção de uso único: reverte meses que viraram "pendente" antes do
 * início real da locação do paciente (bug corrigido em
 * markElapsedMonthsAsPending). Só mexe em pagamentos que estão como
 * PENDENTE hoje — nunca em PAGO/CORTESIA.
 */
export async function revertPendingBeforeRentalStart() {
  const periodos = await prisma.rentalPeriod.findMany({
    include: {
      patient: { select: { inicioLocacao: true } },
      payments: { where: { status: "PENDENTE" } },
    },
  });

  const idsParaReverter: string[] = [];
  for (const periodo of periodos) {
    const inicio = periodo.patient.inicioLocacao;
    if (!inicio || inicio.getFullYear() !== periodo.ano) continue;
    const mesInicio = inicio.getMonth() + 1;
    for (const pagamento of periodo.payments) {
      if (pagamento.mes < mesInicio) idsParaReverter.push(pagamento.id);
    }
  }

  if (idsParaReverter.length > 0) {
    await prisma.monthlyPayment.updateMany({
      where: { id: { in: idsParaReverter } },
      data: { status: null },
    });
  }
  return idsParaReverter.length;
}

/**
 * Correção de uso único: reverte meses que viraram "pendente" cedo demais,
 * no dia 1º do mês, sem respeitar o dia exato do início da locação de cada
 * paciente (bug corrigido em markElapsedMonthsAsPending). Preserva o único
 * mês que é sempre antecipado de propósito: o mês seguinte ao cadastro.
 */
export async function revertPrematurePending() {
  const now = new Date();
  const periodos = await prisma.rentalPeriod.findMany({
    include: {
      patient: { select: { inicioLocacao: true } },
      payments: { where: { status: "PENDENTE" } },
    },
  });

  const idsParaReverter: string[] = [];
  for (const periodo of periodos) {
    const inicio = periodo.patient.inicioLocacao;
    if (!inicio) continue;
    const diaInicio = inicio.getDate();
    const inicioAno = inicio.getFullYear();
    const inicioMes = inicio.getMonth() + 1;
    const proximoMes = inicioMes === 12 ? 1 : inicioMes + 1;
    const proximoAno = inicioMes === 12 ? inicioAno + 1 : inicioAno;

    for (const pagamento of periodo.payments) {
      const ehMesSeguinteAoCadastro =
        periodo.ano === proximoAno && pagamento.mes === proximoMes;
      if (ehMesSeguinteAoCadastro) continue;

      const limite = dataAniversarioMensal(periodo.ano, pagamento.mes - 1, diaInicio);
      if (now < limite) idsParaReverter.push(pagamento.id);
    }
  }

  if (idsParaReverter.length > 0) {
    await prisma.monthlyPayment.updateMany({
      where: { id: { in: idsParaReverter } },
      data: { status: null },
    });
  }
  return idsParaReverter.length;
}

export async function removeRentalPeriodAction(rentalPeriodId: string) {
  await requireSession();
  const period = await prisma.rentalPeriod.delete({
    where: { id: rentalPeriodId },
  });
  revalidatePath("/pagamentos");
  revalidatePath(`/pacientes/${period.patientId}`);
}

export async function setMonthlyPaymentAction(
  rentalPeriodId: string,
  mes: number,
  status: string
) {
  await requireSession();

  const value = PAYMENT_STATUS.includes(status as never) ? status : null;

  await prisma.monthlyPayment.upsert({
    where: { rentalPeriodId_mes: { rentalPeriodId, mes } },
    update: { status: value },
    create: { rentalPeriodId, mes, status: value },
  });

  const period = await prisma.rentalPeriod.findUnique({
    where: { id: rentalPeriodId },
  });
  revalidatePath("/pagamentos");
  if (period) revalidatePath(`/pacientes/${period.patientId}`);
}

export async function setRentalStatusAction(
  rentalPeriodId: string,
  status: string
) {
  await requireSession();
  if (!RENTAL_STATUS.includes(status as never)) return;

  const before = await prisma.rentalPeriod.findUnique({
    where: { id: rentalPeriodId },
    include: { patient: true },
  });
  if (!before) return;

  const wasActive = before.status === "EM_LOCACAO";
  const isActive = status === "EM_LOCACAO";

  await prisma.rentalPeriod.update({
    where: { id: rentalPeriodId },
    data: { status },
  });

  const equipmentId = before.patient.equipmentId;
  if (equipmentId && wasActive !== isActive) {
    await syncEquipmentOnRentalToggle(
      before.patientId,
      equipmentId,
      wasActive,
      isActive,
      isActive ? null : new Date()
    );
    revalidatePath("/equipamentos");
    revalidatePath(`/equipamentos/${equipmentId}`);
  }

  // Mantém o "Fim da locação" do cadastro do paciente coerente com a
  // situação marcada aqui, mas só considerando o ano corrente.
  const currentYear = new Date().getFullYear();
  if (before.ano === currentYear && wasActive !== isActive) {
    if (!isActive && !before.patient.fimLocacao) {
      await prisma.patient.update({
        where: { id: before.patientId },
        data: { fimLocacao: new Date() },
      });
    } else if (isActive && before.patient.fimLocacao) {
      await prisma.patient.update({
        where: { id: before.patientId },
        data: { fimLocacao: null },
      });
    }
  }

  revalidatePath("/pagamentos");
  revalidatePath(`/pacientes/${before.patientId}`);
}

export async function updatePriceAction(ano: number, valor: number) {
  await requireSession();
  await prisma.priceTable.upsert({
    where: { ano },
    update: { valor },
    create: { ano, valor },
  });
  revalidatePath("/pagamentos");
  revalidatePath("/dashboard");
}
