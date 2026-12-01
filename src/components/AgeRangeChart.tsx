export default function AgeRangeChart({
  faixas,
}: {
  faixas: { label: string; total: number }[];
}) {
  const max = Math.max(1, ...faixas.map((f) => f.total));

  return (
    <div className="grid grid-cols-7 items-end gap-2" style={{ height: 160 }}>
      {faixas.map((f) => (
        <div key={f.label} className="flex h-full flex-col items-center justify-end gap-1">
          <span className="text-xs font-medium text-slate-700">{f.total}</span>
          <div
            className="w-full rounded-t bg-blue-600"
            style={{ height: f.total > 0 ? `${(f.total / max) * 100}%` : 2 }}
            title={`${f.label} anos: ${f.total} paciente(s)`}
          />
          <span className="text-[10px] text-slate-400">{f.label}</span>
        </div>
      ))}
    </div>
  );
}
