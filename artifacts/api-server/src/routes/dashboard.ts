import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import {
  db,
  babyAllergenLogsTable,
  groceryItemsTable,
  householdMembersTable,
  householdSettingsTable,
  inventoryLotsTable,
  mealPlanEntriesTable,
  pantryProductsTable,
} from "@workspace/db";
import {
  computeDaysUntilExpiry,
  computeLotStatus,
  getMondayOfCurrentWeek,
  getTodayDayOfWeek,
} from "../lib/pantryHelpers";
import { ensureSeeded } from "../lib/seed";

const router: IRouter = Router();

router.get("/dashboard/summary", async (_req, res, next) => {
  try {
    await ensureSeeded();
    const weekStart = getMondayOfCurrentWeek();
    const todayDayOfWeek = getTodayDayOfWeek();

    const [settingsRows, members, allergens, products, lots, meals, groceryItems] = await Promise.all([
      db.select().from(householdSettingsTable).limit(1),
      db.select().from(householdMembersTable),
      db.select().from(babyAllergenLogsTable),
      db.select().from(pantryProductsTable),
      db.select().from(inventoryLotsTable),
      db.select().from(mealPlanEntriesTable).where(eq(mealPlanEntriesTable.weekStart, weekStart)),
      db.select().from(groceryItemsTable),
    ]);

    const settings = settingsRows[0];
    const baby = members.find((m) => m.role === "baby") ?? null;
    const babyAllergens = baby ? allergens.filter((a) => a.memberId === baby.id) : [];

    const productMap = new Map(products.map((p) => [p.id, p]));
    const expiringSoonAlerts: Array<{
      lotId: number;
      productId: number;
      productName: string;
      category: string;
      storageLocation: string;
      lotCode: string;
      quantity: number;
      unit: string;
      expiresAt: string;
      daysUntilExpiry: number;
      status: string;
    }> = [];

    let totalActiveLots = 0;
    let consumedLotsCount = 0;
    let discardedLotsCount = 0;
    const storageCounts = new Map<string, number>();
    const activeQtyByProduct = new Map<number, number>();

    for (const lot of lots) {
      const product = productMap.get(lot.productId);
      if (!product) continue;
      const status = computeLotStatus(lot.status, lot.expiresAt, lot.quantity);
      const daysUntilExpiry = computeDaysUntilExpiry(lot.expiresAt);

      if (status === "consumed") {
        consumedLotsCount++;
        continue;
      }
      if (status === "discarded") {
        discardedLotsCount++;
        continue;
      }

      if (lot.quantity > 0) {
        totalActiveLots++;
        activeQtyByProduct.set(product.id, (activeQtyByProduct.get(product.id) ?? 0) + lot.quantity);
        storageCounts.set(product.storageLocation, (storageCounts.get(product.storageLocation) ?? 0) + 1);

        if (daysUntilExpiry <= 3) {
          expiringSoonAlerts.push({
            lotId: lot.id,
            productId: product.id,
            productName: product.name,
            category: product.category,
            storageLocation: product.storageLocation,
            lotCode: lot.lotCode,
            quantity: lot.quantity,
            unit: product.unit,
            expiresAt: lot.expiresAt,
            daysUntilExpiry,
            status,
          });
        }
      }
    }

    expiringSoonAlerts.sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry);

    let lowStockCount = 0;
    for (const p of products) {
      if ((activeQtyByProduct.get(p.id) ?? 0) < p.minStockThreshold) {
        lowStockCount++;
      }
    }

    const todayMeals = meals.filter((m) => m.dayOfWeek === todayDayOfWeek);
    const weeklyPlannedCost = Number(
      meals.reduce((acc, m) => acc + m.estimatedCost, 0).toFixed(2),
    );
    const groceryEstimatedTotal = Number(
      groceryItems.reduce((acc, g) => acc + g.estimatedPrice, 0).toFixed(2),
    );
    const groceryCheckedItems = groceryItems.filter((g) => g.checked).length;

    const totalFinished = consumedLotsCount + discardedLotsCount;
    const wasteSavedRate =
      totalFinished > 0 ? Math.round((consumedLotsCount / totalFinished) * 100) : 95;

    res.json({
      householdName: settings?.householdName ?? "Maple St. Student & Family Kitchen",
      todayDayOfWeek,
      memberCount: members.length,
      hasBabyMember: Boolean(baby),
      babySummary: baby
        ? {
            memberId: baby.id,
            name: baby.name,
            ageMonths: baby.babyAgeMonths ?? 10,
            feedingStage: baby.feedingStage ?? "mashed_finger_9_11m",
            allergensIntroducedCount: babyAllergens.length,
            allergensTargetCount: 9,
          }
        : null,
      todayMeals: todayMeals.length > 0 ? todayMeals : meals.slice(0, 3),
      expiringSoonAlerts,
      lowStockCount,
      totalActiveLots,
      groceryTotalItems: groceryItems.length,
      groceryCheckedItems,
      groceryEstimatedTotal,
      weeklyBudget: settings?.weeklyBudget ?? 125,
      weeklyPlannedCost,
      currency: settings?.currency ?? "USD",
      consumedLotsCount,
      discardedLotsCount,
      wasteSavedRate,
      storageBreakdown: Array.from(storageCounts.entries()).map(([location, count]) => ({
        location,
        count,
      })),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
