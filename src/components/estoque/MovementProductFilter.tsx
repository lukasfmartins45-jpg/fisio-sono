"use client";

import { useRouter } from "next/navigation";
import { STOCK_CATEGORIA_LABELS, type StockCategoria } from "@/lib/constants";

type Item = { id: string; nome: string; categoria: string };

export default function MovementProductFilter({
  items,
  selecionado,
  baseUrl,
}: {
  items: Item[];
  selecionado?: string;
  baseUrl: string;
}) {
  const router = useRouter();

  return (
    <select
      value={selecionado ?? ""}
      onChange={(e) => {
        const url = new URL(baseUrl, window.location.origin);
        if (e.target.value) url.searchParams.set("produto", e.target.value);
        else url.searchParams.delete("produto");
        router.push(`${url.pathname}?${url.searchParams.toString()}#movimentacoes`);
      }}
      className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
    >
      <option value="">Todos os produtos</option>
      {items.map((i) => (
        <option key={i.id} value={i.id}>
          [{STOCK_CATEGORIA_LABELS[i.categoria as StockCategoria] ?? i.categoria}] {i.nome}
        </option>
      ))}
    </select>
  );
}
