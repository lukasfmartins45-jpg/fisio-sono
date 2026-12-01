import Link from "next/link";
import { prisma } from "@/lib/prisma";
import {
  listStockItemsByCategoria,
  listTopSellers,
  listMovements,
  listMovementYears,
} from "@/lib/estoque";
import { STOCK_CATEGORIAS, STOCK_CATEGORIA_LABELS, MESES } from "@/lib/constants";
import StockEntryForm from "@/components/estoque/StockEntryForm";
import StockSaleForm from "@/components/estoque/StockSaleForm";
import NewStockItemForm from "@/components/estoque/NewStockItemForm";
import MovementProductFilter from "@/components/estoque/MovementProductFilter";

type TipoFiltro = "TODOS" | "ENTRADA" | "SAIDA";

const TIPO_FILTROS: { value: TipoFiltro; label: string }[] = [
  { value: "TODOS", label: "Todas" },
  { value: "ENTRADA", label: "Entradas" },
  { value: "SAIDA", label: "Saídas" },
];

export default async function EstoquePage({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string; ano?: string; mes?: string; produto?: string }>;
}) {
  const params = await searchParams;
  const hoje = new Date();
  const tipo: TipoFiltro = (["TODOS", "ENTRADA", "SAIDA"] as const).includes(
    params.tipo as TipoFiltro
  )
    ? (params.tipo as TipoFiltro)
    : "TODOS";
  const ano = Number(params.ano) || hoje.getFullYear();
  const mes = params.mes ? Number(params.mes) || undefined : hoje.getMonth() + 1;
  const produtoId = params.produto || undefined;

  const [
    byCategoria,
    maisVendidasMascaras,
    maisVendidosCpapNovo,
    maisVendidosCpapUsado,
    recentes,
    anosDisponiveis,
    patients,
  ] = await Promise.all([
    listStockItemsByCategoria(),
    listTopSellers("MASCARA"),
    listTopSellers("CPAP_NOVO"),
    listTopSellers("CPAP_USADO"),
    listMovements({ tipo: tipo === "TODOS" ? undefined : tipo, ano, mes, stockItemId: produtoId }),
    listMovementYears(),
    prisma.patient.findMany({ select: { id: true, nome: true }, orderBy: { nome: "asc" } }),
  ]);

  const allItems = STOCK_CATEGORIAS.flatMap((c) => byCategoria.get(c) ?? []);

  function hrefComFiltro(overrides: { tipo?: TipoFiltro; ano?: number; mes?: number | "TODOS" }) {
    const novoTipo = overrides.tipo ?? tipo;
    const novoAno = overrides.ano ?? ano;
    const novoMes = overrides.mes ?? mes ?? "TODOS";
    const query = new URLSearchParams({ tipo: novoTipo, ano: String(novoAno) });
    if (novoMes !== "TODOS") query.set("mes", String(novoMes));
    if (produtoId) query.set("produto", produtoId);
    return `/estoque?${query.toString()}#movimentacoes`;
  }

  const baseUrlProduto = (() => {
    const query = new URLSearchParams({ tipo, ano: String(ano) });
    if (mes) query.set("mes", String(mes));
    return `/estoque?${query.toString()}`;
  })();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Estoque</h1>
        <p className="text-sm text-slate-500">
          Máscaras, tubos, mentoneiras e CPAP novo/usado à venda. Separado do
          inventário de CPAPs de locação (aba Equipamentos).
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <TopSellersCard titulo="Máscaras mais vendidas" dados={maisVendidasMascaras} />
        <TopSellersCard titulo="CPAP novo mais vendido" dados={maisVendidosCpapNovo} />
        <TopSellersCard titulo="CPAP usado mais vendido" dados={maisVendidosCpapUsado} />
      </div>

      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Quantidade em estoque
        </h2>
        {STOCK_CATEGORIAS.map((categoria) => {
          const items = byCategoria.get(categoria) ?? [];
          if (items.length === 0) return null;
          return (
            <div key={categoria}>
              <h3 className="mb-2 text-sm font-medium text-slate-700">
                {STOCK_CATEGORIA_LABELS[categoria]}
              </h3>
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2">Item</th>
                      <th className="px-4 py-2">Marca</th>
                      <th className="px-4 py-2 text-center">Quantidade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-4 py-2 font-medium text-slate-800">{item.nome}</td>
                        <td className="px-4 py-2 text-slate-500">{item.marca ?? "—"}</td>
                        <td
                          className={`px-4 py-2 text-center font-semibold ${
                            item.quantidade <= 0 ? "text-red-600" : "text-slate-800"
                          }`}
                        >
                          {item.quantidade}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Lançar chegada de material
        </h2>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <StockEntryForm items={allItems} />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Registrar saída / venda avulsa
        </h2>
        <p className="text-xs text-slate-400">
          Use isso para vendas em retorno (ex: paciente já cadastrado compra
          uma máscara nova). Para o material entregue no cadastro de um
          paciente novo, use o próprio formulário de cadastro do paciente.
        </p>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <StockSaleForm items={allItems} patients={patients} />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Adicionar novo tipo de material ao catálogo
        </h2>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <NewStockItemForm />
        </div>
      </section>

      <section id="movimentacoes" className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Movimentações
        </h2>

        <MovementProductFilter items={allItems} selecionado={produtoId} baseUrl={baseUrlProduto} />

        <div className="flex flex-wrap gap-2">
          {TIPO_FILTROS.map((f) => (
            <Link
              key={f.value}
              href={hrefComFiltro({ tipo: f.value })}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                tipo === f.value
                  ? "bg-slate-900 text-white"
                  : "border border-slate-300 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {f.label}
            </Link>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {anosDisponiveis.map((a) => (
            <Link
              key={a}
              href={hrefComFiltro({ ano: a })}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                ano === a
                  ? "bg-blue-600 text-white"
                  : "border border-slate-300 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {a}
            </Link>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href={hrefComFiltro({ mes: "TODOS" })}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
              !mes
                ? "bg-slate-700 text-white"
                : "border border-slate-200 text-slate-600 hover:bg-slate-100"
            }`}
          >
            Ano todo
          </Link>
          {MESES.map((label, i) => (
            <Link
              key={label}
              href={hrefComFiltro({ mes: i + 1 })}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                mes === i + 1
                  ? "bg-slate-700 text-white"
                  : "border border-slate-200 text-slate-600 hover:bg-slate-100"
              }`}
            >
              {label}
            </Link>
          ))}
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2">Data</th>
                <th className="px-4 py-2">Tipo</th>
                <th className="px-4 py-2">Material</th>
                <th className="px-4 py-2 text-center">Qtd</th>
                <th className="px-4 py-2">Paciente</th>
                <th className="px-4 py-2">Observação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentes.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-2 text-slate-500">
                    {new Date(m.data).toLocaleDateString("pt-BR")}
                  </td>
                  <td className="px-4 py-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        m.tipo === "ENTRADA"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {m.tipo === "ENTRADA" ? "Entrada" : "Saída"}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-slate-700">{m.stockItem.nome}</td>
                  <td className="px-4 py-2 text-center">{m.quantidade}</td>
                  <td className="px-4 py-2 text-slate-500">{m.patient?.nome ?? "—"}</td>
                  <td className="px-4 py-2 text-slate-400">{m.motivo ?? "—"}</td>
                </tr>
              ))}
              {recentes.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Nenhuma movimentação nesse filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function TopSellersCard({
  titulo,
  dados,
}: {
  titulo: string;
  dados: { item: { nome: string; marca: string | null }; totalVendido: number }[];
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <h3 className="mb-3 text-sm font-semibold text-slate-700">{titulo}</h3>
      {dados.length === 0 ? (
        <p className="text-sm text-slate-400">Sem vendas registradas ainda.</p>
      ) : (
        <ol className="space-y-2">
          {dados.map((d, i) => (
            <li key={d.item.nome} className="flex items-center justify-between text-sm">
              <span className="text-slate-600">
                {i + 1}. {d.item.nome}
              </span>
              <span className="font-semibold text-slate-800">{d.totalVendido}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
