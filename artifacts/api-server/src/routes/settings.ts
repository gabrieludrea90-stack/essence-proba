import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, householdSettingsTable } from "@workspace/db";
import { UpdateHouseholdSettingsBody } from "@workspace/api-zod";
import { ensureSeeded } from "../lib/seed";

const router: IRouter = Router();

router.get("/settings", async (_req, res, next) => {
  try {
    await ensureSeeded();
    const rows = await db.select().from(householdSettingsTable).limit(1);
    const settings = rows[0];
    if (!settings) {
      const [created] = await db.insert(householdSettingsTable).values({}).returning();
      res.json(created);
      return;
    }
    res.json(settings);
  } catch (err) {
    next(err);
  }
});

router.patch("/settings", async (req, res, next) => {
  try {
    await ensureSeeded();
    const parsed = UpdateHouseholdSettingsBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const rows = await db.select().from(householdSettingsTable).limit(1);
    let current = rows[0];
    if (!current) {
      const [created] = await db.insert(householdSettingsTable).values({}).returning();
      current = created;
    }
    const [updated] = await db
      .update(householdSettingsTable)
      .set(parsed.data)
      .where(eq(householdSettingsTable.id, current.id))
      .returning();
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

export default router;
