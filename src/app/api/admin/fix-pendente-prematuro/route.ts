import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { revertPrematurePending } from "@/lib/actions/payments";

// Rota de uso único (removida após o uso): desfaz meses que viraram
// "pendente" cedo demais, no dia 1º do mês, sem respeitar o dia exato do
// início da locação de cada paciente.
export async function GET() {
  const session = await getSession();
  if (!session.userId || session.role !== "ADMIN") {
    return NextResponse.json({ error: "Não autorizado." }, { status: 403 });
  }

  const revertidos = await revertPrematurePending();
  return NextResponse.json({ ok: true, revertidos });
}
