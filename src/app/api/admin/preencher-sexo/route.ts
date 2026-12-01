import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { preencherSexoPeloNomeDosPacientesSemSexo } from "@/lib/sexo-por-nome";

// Rota de uso único (removida após o uso): preenche o sexo dos pacientes
// já cadastrados que ainda não têm esse campo, inferindo pelo nome.
export async function GET() {
  const session = await getSession();
  if (!session.userId || session.role !== "ADMIN") {
    return NextResponse.json({ error: "Não autorizado." }, { status: 403 });
  }

  const resultado = await preencherSexoPeloNomeDosPacientesSemSexo();
  return NextResponse.json({ ok: true, ...resultado });
}
