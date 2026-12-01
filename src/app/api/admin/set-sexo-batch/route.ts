import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

// Rota de uso único (removida após o uso): aplica em lote o sexo informado
// manualmente pelo usuário para pacientes específicos (ids e valores vêm
// no corpo da requisição, nunca fixos no código).
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session.userId || session.role !== "ADMIN") {
    return NextResponse.json({ error: "Não autorizado." }, { status: 403 });
  }

  const body = await request.json();
  const updates: { id: string; sexo: "MASCULINO" | "FEMININO" }[] = body.updates ?? [];

  let atualizados = 0;
  for (const u of updates) {
    if (u.sexo !== "MASCULINO" && u.sexo !== "FEMININO") continue;
    await prisma.patient.update({ where: { id: u.id }, data: { sexo: u.sexo } });
    atualizados++;
  }

  return NextResponse.json({ ok: true, atualizados });
}
