import { Router, type IRouter } from "express";
import { and, asc, eq } from "drizzle-orm";
import { db, pantryProductsTable, inventoryLotsTable, groceryItemsTable } from "@workspace/db";
import {
  ListPantryProductsQueryParams,
  CreatePantryProductBody,
  GetPantryProductParams,
  UpdatePantryProductParams,
  UpdatePantryProductBody,
  DeletePantryProductParams,
  AddProductLotParams,
  AddProductLotBody,
  UpdateInventoryLotParams,
  UpdateInventoryLotBody,
  DeleteInventoryLotParams,
} from "@workspace/api-zod";
import {
  computeDaysUntilExpiry,
  computeLotStatus,
  generateLotCode,
} from "../lib/pantryHelpers";
import { ensureSeeded } from "../lib/seed";

const router: IRouter = Router();

export function serializeLot(lot: typeof inventoryLotsTable.$inferSelect) {
  const daysUntilExpiry = computeDaysUntilExpiry(lot.expiresAt);
  const status = computeLotStatus(lot.status, lot.expiresAt, lot.quantity);
  return {
    ...lot,
    status,
    daysUntilExpiry,
  };
}

export function serializeProduct(
  product: typeof pantryProductsTable.$inferSelect,
  lots: Array<typeof inventoryLotsTable.$inferSelect>,
) {
  const enrichedLots = lots
    .map(serializeLot)
    .sort((a, b) => {
      const aActive = a.status !== "consumed" && a.status !== "discarded" ? 0 : 1;
      const bActive = b.status !== "consumed" && b.status !== "discarded" ? 0 : 1;
      if (aActive !== bActive) return aActive - bActive;
      return a.expiresAt.localeCompare(b.expiresAt);
    });

  const activeLots = enrichedLots.filter(
    (l) => l.status !== "consumed" && l.status !== "discarded" && l.quantity > 0,
  );
  const totalActiveQuantity = Number(
    activeLots.reduce((acc, l) => acc + l.quantity, 0).toFixed(2),
  );
  const nearestLot = activeLots[0] ?? null;

  const isLowStock = totalActiveQuantity < product.minStockThreshold;
  const nearestDays = nearestLot ? nearestLot.daysUntilExpiry : null;
  // Green / yellow / red: a manual choice wins; otherwise empty = red, low or expiring within 2 days = yellow.
  const derived: "g" | "y" | "r" = totalActiveQuantity <= 0 ? "r" : isLowStock || (nearestDays !== null && nearestDays <= 2) ? "y" : "g";
  const stockState = (product.stockState === "g" || product.stockState === "y" || product.stockState === "r" ? product.stockState : derived) as "g" | "y" | "r";
  return {
    ...product,
    stockState,
    totalActiveQuantity,
    nearestExpiryDate: nearestLot ? nearestLot.expiresAt : null,
    nearestDaysUntilExpiry: nearestLot ? nearestLot.daysUntilExpiry : null,
    isLowStock,
    lots: enrichedLots,
  };
}

router.get("/pantry/products", async (req, res, next) => {
  try {
    await ensureSeeded();
    const query = ListPantryProductsQueryParams.safeParse(req.query);
    const filters = query.success ? query.data : {};

    const [products, lots] = await Promise.all([
      db.select().from(pantryProductsTable).orderBy(asc(pantryProductsTable.name)),
      db.select().from(inventoryLotsTable).orderBy(asc(inventoryLotsTable.expiresAt)),
    ]);

    const lotsByProduct = new Map<number, Array<typeof inventoryLotsTable.$inferSelect>>();
    for (const lot of lots) {
      const arr = lotsByProduct.get(lot.productId) ?? [];
      arr.push(lot);
      lotsByProduct.set(lot.productId, arr);
    }

    let result = products.map((p) => serializeProduct(p, lotsByProduct.get(p.id) ?? []));

    if (filters.category && filters.category !== "all") {
      result = result.filter((p) => p.category === filters.category);
    }
    if (filters.storageLocation && filters.storageLocation !== "all") {
      result = result.filter((p) => p.storageLocation === filters.storageLocation);
    }
    if (filters.search) {
      const term = filters.search.toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(term) ||
          (p.brand ?? "").toLowerCase().includes(term) ||
          (p.notes ?? "").toLowerCase().includes(term),
      );
    }
    if (filters.expiryFilter === "expiring_soon") {
      result = result.filter(
        (p) => p.nearestDaysUntilExpiry !== null && p.nearestDaysUntilExpiry >= 0 && p.nearestDaysUntilExpiry <= 3,
      );
    } else if (filters.expiryFilter === "expired") {
      result = result.filter(
        (p) => p.nearestDaysUntilExpiry !== null && p.nearestDaysUntilExpiry < 0,
      );
    } else if (filters.expiryFilter === "low_stock") {
      result = result.filter((p) => p.isLowStock);
    }

    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post("/pantry/products", async (req, res, next) => {
  try {
    await ensureSeeded();
    const parsed = CreatePantryProductBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const d = parsed.data;
    const [product] = await db
      .insert(pantryProductsTable)
      .values({
        name: d.name,
        brand: d.brand ?? null,
        category: d.category,
        storageLocation: d.storageLocation,
        unit: d.unit,
        minStockThreshold: d.minStockThreshold ?? 1,
        estimatedUnitPrice: d.estimatedUnitPrice ?? 3.5,
        allergens: d.allergens ?? [],
        babySafeMinMonths: d.babySafeMinMonths ?? null,
        notes: d.notes ?? null,
      })
      .returning();

    const createdLots: Array<typeof inventoryLotsTable.$inferSelect> = [];
    if (d.initialLot) {
      const status = computeLotStatus("fresh", d.initialLot.expiresAt, d.initialLot.quantity);
      const [lot] = await db
        .insert(inventoryLotsTable)
        .values({
          productId: product.id,
          lotCode: d.initialLot.lotCode || generateLotCode(d.initialLot.purchasedAt),
          purchasedAt: d.initialLot.purchasedAt,
          expiresAt: d.initialLot.expiresAt,
          openedAt: d.initialLot.openedAt ?? null,
          quantity: d.initialLot.quantity,
          initialQuantity: d.initialLot.quantity,
          status,
          purchasePrice: d.initialLot.purchasePrice ?? null,
          storeName: d.initialLot.storeName ?? null,
        })
        .returning();
      createdLots.push(lot);
    }

    res.status(201).json(serializeProduct(product, createdLots));
  } catch (err) {
    next(err);
  }
});

router.get("/pantry/products/:id", async (req, res, next) => {
  try {
    await ensureSeeded();
    const params = GetPantryProductParams.safeParse({ id: Number(req.params.id) });
    if (!params.success) {
      res.status(400).json({ error: "Invalid product id" });
      return;
    }
    const [product] = await db
      .select()
      .from(pantryProductsTable)
      .where(eq(pantryProductsTable.id, params.data.id));
    if (!product) {
      res.status(404).json({ error: "Product not found" });
      return;
    }
    const lots = await db
      .select()
      .from(inventoryLotsTable)
      .where(eq(inventoryLotsTable.productId, product.id));
    res.json(serializeProduct(product, lots));
  } catch (err) {
    next(err);
  }
});

router.patch("/pantry/products/:id", async (req, res, next) => {
  try {
    await ensureSeeded();
    const params = UpdatePantryProductParams.safeParse({ id: Number(req.params.id) });
    const parsed = UpdatePantryProductBody.safeParse(req.body);
    if (!params.success || !parsed.success) {
      res.status(400).json({ error: "Invalid product update" });
      return;
    }
    const [updated] = await db
      .update(pantryProductsTable)
      .set(parsed.data)
      .where(eq(pantryProductsTable.id, params.data.id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Product not found" });
      return;
    }
    if (parsed.data.stockState === "r") {
      const onList = await db.select().from(groceryItemsTable).where(and(eq(groceryItemsTable.checked, false), eq(groceryItemsTable.productId, updated.id)));
      const byName = onList.length ? onList : (await db.select().from(groceryItemsTable).where(eq(groceryItemsTable.checked, false))).filter((g) => g.name.toLowerCase() === updated.name.toLowerCase());
      if (!byName.length) {
        await db.insert(groceryItemsTable).values({
          name: updated.name, category: updated.category, storageLocationHint: updated.storageLocation, quantity: 1, unit: updated.unit === "g" || updated.unit === "ml" ? "buc" : updated.unit,
          estimatedPrice: updated.estimatedUnitPrice, checked: false, isAutoGenerated: true, neededForMeals: [], productId: updated.id, notes: null,
        });
      }
    }
    const lots = await db
      .select()
      .from(inventoryLotsTable)
      .where(eq(inventoryLotsTable.productId, updated.id));
    res.json(serializeProduct(updated, lots));
  } catch (err) {
    next(err);
  }
});

router.delete("/pantry/products/:id", async (req, res, next) => {
  try {
    await ensureSeeded();
    const params = DeletePantryProductParams.safeParse({ id: Number(req.params.id) });
    if (!params.success) {
      res.status(400).json({ error: "Invalid product id" });
      return;
    }
    await db
      .delete(pantryProductsTable)
      .where(eq(pantryProductsTable.id, params.data.id));
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

router.post("/pantry/products/:id/lots", async (req, res, next) => {
  try {
    await ensureSeeded();
    const params = AddProductLotParams.safeParse({ id: Number(req.params.id) });
    const parsed = AddProductLotBody.safeParse(req.body);
    if (!params.success || !parsed.success) {
      res.status(400).json({ error: "Invalid lot payload" });
      return;
    }
    const d = parsed.data;
    const status = computeLotStatus("fresh", d.expiresAt, d.quantity);
    const [lot] = await db
      .insert(inventoryLotsTable)
      .values({
        productId: params.data.id,
        lotCode: d.lotCode || generateLotCode(d.purchasedAt),
        purchasedAt: d.purchasedAt,
        expiresAt: d.expiresAt,
        openedAt: d.openedAt ?? null,
        quantity: d.quantity,
        initialQuantity: d.quantity,
        status,
        purchasePrice: d.purchasePrice ?? null,
        storeName: d.storeName ?? null,
      })
      .returning();
    await db.update(pantryProductsTable).set({ stockState: null }).where(eq(pantryProductsTable.id, params.data.id));
    res.status(201).json(serializeLot(lot));
  } catch (err) {
    next(err);
  }
});

router.patch("/pantry/lots/:lotId", async (req, res, next) => {
  try {
    await ensureSeeded();
    const params = UpdateInventoryLotParams.safeParse({ lotId: Number(req.params.lotId) });
    const parsed = UpdateInventoryLotBody.safeParse(req.body);
    if (!params.success || !parsed.success) {
      res.status(400).json({ error: "Invalid lot update" });
      return;
    }
    const [existing] = await db
      .select()
      .from(inventoryLotsTable)
      .where(eq(inventoryLotsTable.id, params.data.lotId));
    if (!existing) {
      res.status(404).json({ error: "Lot not found" });
      return;
    }

    const nextQty = parsed.data.quantity ?? existing.quantity;
    const nextExp = parsed.data.expiresAt ?? existing.expiresAt;
    const nextRawStatus = parsed.data.status ?? existing.status;
    const computedStatus = computeLotStatus(nextRawStatus, nextExp, nextQty);

    const [updated] = await db
      .update(inventoryLotsTable)
      .set({
        ...parsed.data,
        quantity: computedStatus === "consumed" || computedStatus === "discarded" ? 0 : nextQty,
        status: computedStatus,
      })
      .where(eq(inventoryLotsTable.id, params.data.lotId))
      .returning();

    res.json(serializeLot(updated));
  } catch (err) {
    next(err);
  }
});

router.delete("/pantry/lots/:lotId", async (req, res, next) => {
  try {
    await ensureSeeded();
    const params = DeleteInventoryLotParams.safeParse({ lotId: Number(req.params.lotId) });
    if (!params.success) {
      res.status(400).json({ error: "Invalid lot id" });
      return;
    }
    await db
      .delete(inventoryLotsTable)
      .where(eq(inventoryLotsTable.id, params.data.lotId));
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
