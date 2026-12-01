export default function SexDistributionChart({
  masculino,
  feminino,
}: {
  masculino: number;
  feminino: number;
}) {
  const total = masculino + feminino;
  const pctM = total > 0 ? (masculino / total) * 100 : 0;
  const pctF = total > 0 ? (feminino / total) * 100 : 0;

  return (
    <div>
      <div className="flex h-6 w-full overflow-hidden rounded-lg bg-slate-100">
        {masculino > 0 && (
          <div
            className="bg-blue-600"
            style={{ width: `${pctM}%` }}
            title={`Masculino: ${masculino} (${Math.round(pctM)}%)`}
          />
        )}
        {feminino > 0 && (
          <div
            className="bg-rose-500"
            style={{ width: `${pctF}%` }}
            title={`Feminino: ${feminino} (${Math.round(pctF)}%)`}
          />
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
          <span className="text-slate-600">Masculino</span>
          <span className="font-medium text-slate-900">
            {masculino} ({Math.round(pctM)}%)
          </span>
        </span>
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
          <span className="text-slate-600">Feminino</span>
          <span className="font-medium text-slate-900">
            {feminino} ({Math.round(pctF)}%)
          </span>
        </span>
      </div>
    </div>
  );
}
