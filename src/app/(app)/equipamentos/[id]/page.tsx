import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import EquipmentForm from "@/components/EquipmentForm";
import DeleteEquipmentButton from "@/components/DeleteEquipmentButton";
import { updateEquipmentAction } from "@/lib/actions/equipment";
import { getVidaUtilEquipamento } from "@/lib/vida-util-equipamento";

function formatDate(d: Date | null) {
  if (!d) return "hoje";
  return new Date(d).toLocaleDateString("pt-BR");
}

export default async function EquipamentoDetalhePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [equipment, vidaUtil] = await Promise.all([
    prisma.equipment.findUnique({
      where: { id },
      include: { patients: { orderBy: { nome: "asc" } } },
    }),
    getVidaUtilEquipamento(id),
  ]);

  if (!equipment) notFound();

  const boundAction = updateEquipmentAction.bind(null, equipment.id);

  return (
    <div className="max-w-2xl space-y-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Link href="/equipamentos" className="text-sm text-blue-700 hover:underline">
            &larr; Voltar
          </Link>
          <h1 className="mt-2 text-xl font-semibold text-slate-900">
            {equipment.numeroSerie}
          </h1>
        </div>
        <DeleteEquipmentButton equipmentId={equipment.id} />
      </div>

      <EquipmentForm
        key={`${equipment.id}-${equipment.updatedAt.toISOString()}`}
        action={boundAction}
        equipment={equipment}
      />

      {vidaUtil && vidaUtil.periodos.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Vida útil do equipamento
          </h2>
          <div className="mb-3 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-sm text-slate-500">Meses em locação</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">
                {vidaUtil.totalMesesLocacao}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-sm text-slate-500">Meses parado</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">
                {vidaUtil.totalMesesParado}
              </p>
            </div>
          </div>
          <p className="mb-2 text-xs text-slate-400">
            Contando desde{" "}
            {vidaUtil.marcoInicial
              ? new Date(vidaUtil.marcoInicial).toLocaleDateString("pt-BR")
              : "—"}{" "}
            (data de início de uso, ou o primeiro vínculo conhecido com um
            paciente).
          </p>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2">Situação</th>
                  <th className="px-4 py-2">Paciente</th>
                  <th className="px-4 py-2">Início</th>
                  <th className="px-4 py-2">Fim</th>
                  <th className="px-4 py-2 text-center">Meses</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vidaUtil.periodos.map((p, i) => (
                  <tr key={i}>
                    <td className="px-4 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          p.tipo === "LOCACAO"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {p.tipo === "LOCACAO" ? "Em locação" : "Parado"}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-slate-700">
                      {p.patientId ? (
                        <Link
                          href={`/pacientes/${p.patientId}`}
                          className="text-blue-700 hover:underline"
                        >
                          {p.patientNome}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-2 text-slate-500">{formatDate(p.inicio)}</td>
                    <td className="px-4 py-2 text-slate-500">
                      {p.fim ? (
                        formatDate(p.fim)
                      ) : (
                        <span className="font-medium text-emerald-700">até hoje</span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-center text-slate-700">
                      {Math.round(p.dias / 30.44) || "<1"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {equipment.patients.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Pacientes vinculados a este equipamento
          </h2>
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {equipment.patients.map((p) => (
              <li key={p.id} className="px-4 py-2 text-sm">
                <Link
                  href={`/pacientes/${p.id}`}
                  className="text-blue-700 hover:underline"
                >
                  {p.nome}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
