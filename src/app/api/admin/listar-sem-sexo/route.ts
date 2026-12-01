import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

// Rota de uso único (removida após o uso): lista os pacientes sem sexo
// definido, pra perguntar ao dono da clínica qual é o de cada um.
export async function GET() {
  const session = await getSession();
  if (!session.userId || session.role !== "ADMIN") {
    return NextResponse.json({ error: "Não autorizado." }, { status: 403 });
  }

  const pacientes = await prisma.patient.findMany({
    where: { sexo: null },
    select: { id: true, nome: true },
    orderBy: { nome: "asc" },
  });

  return NextResponse.json({ ok: true, pacientes });
}
