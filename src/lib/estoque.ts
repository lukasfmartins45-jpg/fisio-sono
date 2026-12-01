import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { STOCK_CATEGORIAS, type StockCategoria } from "@/lib/constants";

export async function listStockItemsByCategoria() {
  const items = await prisma.stockItem.findMany({
    orderBy: [{ categoria: "asc" }, { nome: "asc" }],
  });

  const byCategoria = new Map<StockCategoria, typeof items>();
  for (const categoria of STOCK_CATEGORIAS) byCategoria.set(categoria, []);
  for (const item of items) {
    const list = byCategoria.get(item.categoria as StockCategoria);
    if (list) list.push(item);
    else byCategoria.set("OUTRO", [...(byCategoria.get("OUTRO") ?? []), item]);
  }
  return byCategoria;
}

export async function listTopSellers(categoria: StockCategoria, limit = 5) {
  const vendas = await prisma.stockMovement.groupBy({
    by: ["stockItemId"],
    where: { tipo: "SAIDA", stockItem: { categoria } },
    _sum: { quantidade: true },
  });

  const items = await prisma.stockItem.findMany({
    where: { id: { in: vendas.map((v) => v.stockItemId) } },
  });
  const itemById = new Map(items.map((i) => [i.id, i]));

  return vendas
    .map((v) => ({
      item: itemById.get(v.stockItemId)!,
      totalVendido: v._sum.quantidade ?? 0,
    }))
    .filter((v) => v.item)
    .sort((a, b) => b.totalVendido - a.totalVendido)
    .slice(0, limit);
}

export type MovementFilters = {
  tipo?: "ENTRADA" | "SAIDA";
  ano?: number;
  mes?: number; // 1-12, só faz sentido junto com "ano"
  stockItemId?: string;
};

export async function listMovements(filters: MovementFilters = {}) {
  const { tipo, ano, mes, stockItemId } = filters;

  const where: Prisma.StockMovementWhereInput = {};
  if (tipo) where.tipo = tipo;
  if (stockItemId) where.stockItemId = stockItemId;
  if (ano) {
    const inicio = new Date(ano, mes ? mes - 1 : 0, 1);
    const fim = mes ? new Date(ano, mes, 1) : new Date(ano + 1, 0, 1);
    where.data = { gte: inicio, lt: fim };
  }

  return prisma.stockMovement.findMany({
    where,
    orderBy: { data: "desc" },
    include: { stockItem: true, patient: { select: { id: true, nome: true } } },
  });
}

/** Anos com pelo menos uma movimentação registrada (do mais novo pro mais antigo). */
export async function listMovementYears(): Promise<number[]> {
  const movimentos = await prisma.stockMovement.findMany({ select: { data: true } });
  const anos = new Set(movimentos.map((m) => m.data.getFullYear()));
  anos.add(new Date().getFullYear());
  return Array.from(anos).sort((a, b) => b - a);
}
