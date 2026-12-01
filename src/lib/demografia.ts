import { prisma } from "@/lib/prisma";

const FAIXAS = [
  { label: "0-17", min: 0, max: 17 },
  { label: "18-29", min: 18, max: 29 },
  { label: "30-39", min: 30, max: 39 },
  { label: "40-49", min: 40, max: 49 },
  { label: "50-59", min: 50, max: 59 },
  { label: "60-69", min: 60, max: 69 },
  { label: "70+", min: 70, max: Infinity },
] as const;

function calcularIdade(nascimento: Date, hoje: Date): number {
  let idade = hoje.getFullYear() - nascimento.getFullYear();
  const aindaNaoFezAniversario =
    hoje.getMonth() < nascimento.getMonth() ||
    (hoje.getMonth() === nascimento.getMonth() && hoje.getDate() < nascimento.getDate());
  if (aindaNaoFezAniversario) idade--;
  return idade;
}

/** Só considera pacientes com data de nascimento preenchida. */
export async function getFaixaEtariaPacientes() {
  const pacientes = await prisma.patient.findMany({
    where: { dataNascimento: { not: null } },
    select: { dataNascimento: true },
  });

  const hoje = new Date();
  const faixas = FAIXAS.map((f) => ({ label: f.label, total: 0 }));
  for (const p of pacientes) {
    const idade = calcularIdade(p.dataNascimento!, hoje);
    const index = FAIXAS.findIndex((f) => idade >= f.min && idade <= f.max);
    if (index >= 0) faixas[index].total++;
  }

  return { faixas, totalComDados: pacientes.length };
}

/** Só considera pacientes com sexo preenchido. */
export async function getSexoPacientes() {
  const counts = await prisma.patient.groupBy({
    by: ["sexo"],
    _count: { sexo: true },
    where: { sexo: { not: null } },
  });
  const masculino = counts.find((c) => c.sexo === "MASCULINO")?._count.sexo ?? 0;
  const feminino = counts.find((c) => c.sexo === "FEMININO")?._count.sexo ?? 0;
  return { masculino, feminino, total: masculino + feminino };
}
