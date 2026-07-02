import { Router, type IRouter } from "express";
import { eq, asc, desc, ilike, sql, or } from "drizzle-orm";
import { db, tracksTable } from "@workspace/db";
import {
  ListTracksQueryParams,
  CreateTrackBody,
  GetTrackParams,
  UpdateTrackParams,
  UpdateTrackBody,
  DeleteTrackParams,
  ReorderTracksBody,
} from "@workspace/api-zod";
import { requireAdmin } from "../middlewares/auth";

const router: IRouter = Router();

/* GET /tracks — list all tracks with optional search/filter/sort */
router.get("/tracks", async (req, res): Promise<void> => {
  const parsed = ListTracksQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { search, genre, sort = "sortOrder", order = "asc" } = parsed.data;

  let query = db.select().from(tracksTable);

  const conditions: ReturnType<typeof ilike>[] = [];

  if (search) {
    conditions.push(
      ilike(tracksTable.title, `%${search}%`),
    );
  }

  if (search && conditions.length > 0) {
    const q = db
      .select()
      .from(tracksTable)
      .where(or(
        ilike(tracksTable.title, `%${search}%`),
        ilike(tracksTable.description, `%${search}%`),
        ilike(tracksTable.subtitle, `%${search}%`),
      ));
    const rows = await q;

    let filtered = rows;
    if (genre) {
      filtered = rows.filter(t => t.genres.includes(genre));
    }

    const sorted = sortTracks(filtered, sort as string, order as string);
    res.json(sorted);
    return;
  }

  const rows = await db.select().from(tracksTable);

  let filtered = rows;
  if (genre) {
    filtered = rows.filter(t => t.genres.includes(genre));
  }

  if (search) {
    const searchLower = search.toLowerCase();
    filtered = filtered.filter(t =>
      t.title.toLowerCase().includes(searchLower) ||
      (t.description ?? "").toLowerCase().includes(searchLower) ||
      (t.subtitle ?? "").toLowerCase().includes(searchLower)
    );
  }

  const sorted = sortTracks(filtered, sort as string, order as string);
  res.json(sorted);
});

function sortTracks(tracks: typeof tracksTable.$inferSelect[], sort: string, order: string) {
  return [...tracks].sort((a, b) => {
    let cmp = 0;
    if (sort === "title") {
      cmp = a.title.localeCompare(b.title);
    } else if (sort === "duration") {
      cmp = (a.duration ?? 0) - (b.duration ?? 0);
    } else if (sort === "releaseDate") {
      cmp = (a.releaseDate ?? "").localeCompare(b.releaseDate ?? "");
    } else {
      cmp = a.sortOrder - b.sortOrder;
    }
    return order === "desc" ? -cmp : cmp;
  });
}

/* GET /tracks/featured */
router.get("/tracks/featured", async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(tracksTable)
    .where(eq(tracksTable.isFeatured, true))
    .orderBy(asc(tracksTable.sortOrder));
  res.json(rows);
});

/* GET /tracks/recent */
router.get("/tracks/recent", async (req, res): Promise<void> => {
  const limit = parseInt((req.query.limit as string) ?? "5", 10) || 5;
  const rows = await db
    .select()
    .from(tracksTable)
    .orderBy(desc(tracksTable.createdAt))
    .limit(limit);
  res.json(rows);
});

/* GET /tracks/genres */
router.get("/tracks/genres", async (_req, res): Promise<void> => {
  const rows = await db.select({ genres: tracksTable.genres }).from(tracksTable);
  const genreSet = new Set<string>();
  for (const row of rows) {
    for (const g of row.genres) {
      if (g.trim()) genreSet.add(g.trim());
    }
  }
  res.json({ genres: Array.from(genreSet).sort() });
});

/* GET /tracks/stats */
router.get("/tracks/stats", async (_req, res): Promise<void> => {
  const rows = await db.select().from(tracksTable);
  const genreSet = new Set<string>();
  let totalDuration = 0;
  let featuredCount = 0;
  for (const row of rows) {
    if (row.isFeatured) featuredCount++;
    totalDuration += row.duration ?? 0;
    for (const g of row.genres) {
      if (g.trim()) genreSet.add(g.trim());
    }
  }
  res.json({
    totalTracks: rows.length,
    featuredCount,
    genreCount: genreSet.size,
    totalDuration,
  });
});

/* GET /tracks/:id */
router.get("/tracks/:id", async (req, res): Promise<void> => {
  const params = GetTrackParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [track] = await db
    .select()
    .from(tracksTable)
    .where(eq(tracksTable.id, params.data.id));
  if (!track) {
    res.status(404).json({ error: "Track not found" });
    return;
  }
  res.json(track);
});

/* POST /tracks (admin) */
router.post("/tracks", requireAdmin, async (req, res): Promise<void> => {
  const parsed = CreateTrackBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  /* auto-assign sort order */
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(tracksTable);

  const [track] = await db
    .insert(tracksTable)
    .values({
      ...parsed.data,
      genres: parsed.data.genres ?? [],
      sortOrder: parsed.data.sortOrder ?? count,
    })
    .returning();

  res.status(201).json(track);
});

/* PATCH /tracks/reorder (admin) — must be before /:id */
router.post("/tracks/reorder", requireAdmin, async (req, res): Promise<void> => {
  const parsed = ReorderTracksBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  for (let i = 0; i < parsed.data.orderedIds.length; i++) {
    await db
      .update(tracksTable)
      .set({ sortOrder: i })
      .where(eq(tracksTable.id, parsed.data.orderedIds[i]));
  }
  res.json({ success: true, message: "Tracks reordered" });
});

/* PATCH /tracks/:id (admin) */
router.patch("/tracks/:id", requireAdmin, async (req, res): Promise<void> => {
  const params = UpdateTrackParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateTrackBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const updateData: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.genres !== undefined) {
    updateData.genres = parsed.data.genres ?? [];
  }

  const [track] = await db
    .update(tracksTable)
    .set(updateData)
    .where(eq(tracksTable.id, params.data.id))
    .returning();

  if (!track) {
    res.status(404).json({ error: "Track not found" });
    return;
  }
  res.json(track);
});

/* DELETE /tracks/:id (admin) */
router.delete("/tracks/:id", requireAdmin, async (req, res): Promise<void> => {
  const params = DeleteTrackParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [track] = await db
    .delete(tracksTable)
    .where(eq(tracksTable.id, params.data.id))
    .returning();
  if (!track) {
    res.status(404).json({ error: "Track not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
