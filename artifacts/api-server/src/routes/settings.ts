import { Router, type IRouter } from "express";
import { db, siteSettingsTable } from "@workspace/db";
import { UpdateSiteSettingsBody } from "@workspace/api-zod";
import { requireAdmin } from "../middlewares/auth";

const router: IRouter = Router();

/* Ensure default settings row exists */
async function ensureSettings() {
  const rows = await db.select().from(siteSettingsTable).limit(1);
  if (rows.length === 0) {
    await db.insert(siteSettingsTable).values({
      siteTitle: "Official Soundtrack",
      siteDescription: "The official original soundtrack of the novel.",
      animatedBackground: true,
      darkModeDefault: true,
    });
  }
}

/* GET /settings */
router.get("/settings", async (_req, res): Promise<void> => {
  await ensureSettings();
  const [settings] = await db.select().from(siteSettingsTable).limit(1);
  res.json(settings);
});

/* PATCH /settings (admin) */
router.patch("/settings", requireAdmin, async (req, res): Promise<void> => {
  const parsed = UpdateSiteSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  await ensureSettings();
  const [settings] = await db
    .update(siteSettingsTable)
    .set(parsed.data)
    .returning();

  res.json(settings);
});

export default router;
