import { Router, type IRouter } from "express";
import { asc, desc, eq } from "drizzle-orm";
import { db, householdMembersTable, babyAllergenLogsTable } from "@workspace/db";
import {
  CreateMemberBody,
  GetMemberParams,
  UpdateMemberParams,
  UpdateMemberBody,
  DeleteMemberParams,
  ListBabyAllergensQueryParams,
  CreateBabyAllergenBody,
  UpdateBabyAllergenParams,
  UpdateBabyAllergenBody,
  DeleteBabyAllergenParams,
} from "@workspace/api-zod";
import { ensureSeeded } from "../lib/seed";

const router: IRouter = Router();

function serializeMember(m: typeof householdMembersTable.$inferSelect) {
  return {
    ...m,
    createdAt: m.createdAt.toISOString(),
  };
}

router.get("/members", async (_req, res, next) => {
  try {
    await ensureSeeded();
    const rows = await db
      .select()
      .from(householdMembersTable)
      .orderBy(asc(householdMembersTable.id));
    res.json(rows.map(serializeMember));
  } catch (err) {
    next(err);
  }
});

router.post("/members", async (req, res, next) => {
  try {
    await ensureSeeded();
    const parsed = CreateMemberBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const d = parsed.data;
    const feedingStage =
      d.role === "baby"
        ? d.feedingStage ??
          (d.babyAgeMonths != null
            ? d.babyAgeMonths <= 8
              ? "purees_6_8m"
              : d.babyAgeMonths <= 11
                ? "mashed_finger_9_11m"
                : "toddler_table_12_24m"
            : "purees_6_8m")
        : null;

    const [created] = await db
      .insert(householdMembersTable)
      .values({
        name: d.name,
        role: d.role,
        avatarColor: d.avatarColor ?? "#3D6B52",
        dietaryRestrictions: d.dietaryRestrictions ?? [],
        allergies: d.allergies ?? [],
        dislikes: d.dislikes ?? [],
        favoriteCuisines: d.favoriteCuisines ?? [],
        dailyCalorieTarget: d.dailyCalorieTarget ?? null,
        scheduleNote: d.scheduleNote ?? null,
        babyAgeMonths: d.role === "baby" ? (d.babyAgeMonths ?? 9) : null,
        feedingStage,
      })
      .returning();
    res.status(201).json(serializeMember(created));
  } catch (err) {
    next(err);
  }
});

router.get("/members/:id", async (req, res, next) => {
  try {
    await ensureSeeded();
    const params = GetMemberParams.safeParse({ id: Number(req.params.id) });
    if (!params.success) {
      res.status(400).json({ error: "Invalid member id" });
      return;
    }
    const rows = await db
      .select()
      .from(householdMembersTable)
      .where(eq(householdMembersTable.id, params.data.id));
    if (!rows[0]) {
      res.status(404).json({ error: "Member not found" });
      return;
    }
    res.json(serializeMember(rows[0]));
  } catch (err) {
    next(err);
  }
});

router.patch("/members/:id", async (req, res, next) => {
  try {
    await ensureSeeded();
    const params = UpdateMemberParams.safeParse({ id: Number(req.params.id) });
    const parsed = UpdateMemberBody.safeParse(req.body);
    if (!params.success || !parsed.success) {
      res.status(400).json({ error: "Invalid update payload" });
      return;
    }
    const [updated] = await db
      .update(householdMembersTable)
      .set(parsed.data)
      .where(eq(householdMembersTable.id, params.data.id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Member not found" });
      return;
    }
    res.json(serializeMember(updated));
  } catch (err) {
    next(err);
  }
});

router.delete("/members/:id", async (req, res, next) => {
  try {
    await ensureSeeded();
    const params = DeleteMemberParams.safeParse({ id: Number(req.params.id) });
    if (!params.success) {
      res.status(400).json({ error: "Invalid member id" });
      return;
    }
    await db
      .delete(householdMembersTable)
      .where(eq(householdMembersTable.id, params.data.id));
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

router.get("/baby/allergens", async (req, res, next) => {
  try {
    await ensureSeeded();
    const query = ListBabyAllergensQueryParams.safeParse({
      memberId: req.query.memberId ? Number(req.query.memberId) : undefined,
    });
    const rows =
      query.success && query.data.memberId
        ? await db
            .select()
            .from(babyAllergenLogsTable)
            .where(eq(babyAllergenLogsTable.memberId, query.data.memberId))
            .orderBy(desc(babyAllergenLogsTable.introducedAt))
        : await db
            .select()
            .from(babyAllergenLogsTable)
            .orderBy(desc(babyAllergenLogsTable.introducedAt));
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post("/baby/allergens", async (req, res, next) => {
  try {
    await ensureSeeded();
    const parsed = CreateBabyAllergenBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const d = parsed.data;
    const [created] = await db
      .insert(babyAllergenLogsTable)
      .values({
        memberId: d.memberId,
        allergen: d.allergen,
        introducedAt: d.introducedAt,
        exposureCount: d.exposureCount ?? 1,
        reactionStatus: d.reactionStatus ?? "no_reaction",
        textureServed: d.textureServed ?? "Smooth puree",
        notes: d.notes ?? null,
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.patch("/baby/allergens/:id", async (req, res, next) => {
  try {
    await ensureSeeded();
    const params = UpdateBabyAllergenParams.safeParse({ id: Number(req.params.id) });
    const parsed = UpdateBabyAllergenBody.safeParse(req.body);
    if (!params.success || !parsed.success) {
      res.status(400).json({ error: "Invalid allergen update" });
      return;
    }
    const [updated] = await db
      .update(babyAllergenLogsTable)
      .set(parsed.data)
      .where(eq(babyAllergenLogsTable.id, params.data.id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Allergen log not found" });
      return;
    }
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete("/baby/allergens/:id", async (req, res, next) => {
  try {
    await ensureSeeded();
    const params = DeleteBabyAllergenParams.safeParse({ id: Number(req.params.id) });
    if (!params.success) {
      res.status(400).json({ error: "Invalid allergen id" });
      return;
    }
    await db
      .delete(babyAllergenLogsTable)
      .where(eq(babyAllergenLogsTable.id, params.data.id));
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
