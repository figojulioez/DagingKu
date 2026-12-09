import express from "express";
import cors from "cors";
import { ENV } from "./config/env.js";
import { db } from "./config/db.js";
import { favoritesTable, recipesTable } from "./db/schema.js";
import { and, desc, eq } from "drizzle-orm";
import job from "./config/cron.js";

const app = express();
const PORT = ENV.PORT || 5001;
const RECIPES_CACHE_TTL_MS = 15000;

let approvedRecipesCache = null;
let approvedRecipesCacheTime = 0;

const invalidateRecipesCache = () => {
  approvedRecipesCache = null;
  approvedRecipesCacheTime = 0;
};

app.disable("x-powered-by");

if (ENV.NODE_ENV === "production") job.start();

app.use(cors());
app.use(express.json({ limit: "10mb" }));

app.get("/api/health", (req, res) => {
  res.status(200).json({ success: true });
});

app.post("/api/favorites", async (req, res) => {
  try {
    const { userId, recipeId, title, image, cookTime, servings } = req.body;

    if (!userId || !recipeId || !title) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const newFavorite = await db
      .insert(favoritesTable)
      .values({
        userId,
        recipeId,
        title,
        image,
        cookTime,
        servings,
      })
      .returning();

    res.status(201).json(newFavorite[0]);
  } catch (error) {
    console.log("Error adding favorite", error);
    res.status(500).json({ error: "Something went wrong" });
  }
});

app.get("/api/favorites/:userId", async (req, res) => {
  try {
    const { userId } = req.params;

    const userFavorites = await db
      .select()
      .from(favoritesTable)
      .where(eq(favoritesTable.userId, userId));

    res.status(200).json(userFavorites);
  } catch (error) {
    console.log("Error fetching the favorites", error);
    res.status(500).json({ error: "Something went wrong" });
  }
});

app.delete("/api/favorites/:userId/:recipeId", async (req, res) => {
  try {
    const { userId, recipeId } = req.params;

    await db
      .delete(favoritesTable)
      .where(
        and(eq(favoritesTable.userId, userId), eq(favoritesTable.recipeId, parseInt(recipeId)))
      );

    res.status(200).json({ message: "Favorite removed successfully" });
  } catch (error) {
    console.log("Error removing a favorite", error);
    res.status(500).json({ error: "Something went wrong" });
  }
});

const safeParseArray = (value) => {
  try {
    const parsed = JSON.parse(value || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const formatRecipeRow = (row) => ({
  id: `community-${row.id}`,
  rawId: row.id,
  title: row.title,
  image: row.image,
  youtubeUrl: row.videoUrl || null,
  category: row.category || "Lainnya",
  area: row.area || null,
  cookTime: row.cookTime || "30 menit",
  servings: row.servings || "4",
  ingredients: safeParseArray(row.ingredients),
  instructions: safeParseArray(row.instructions),
  authorName: row.authorName || "Masyarakat Umum",
  status: row.status || "pending",
  rejectionReason: row.rejectionReason || null,
  reviewedAt: row.reviewedAt || null,
  isCommunity: true,
  createdAt: row.createdAt,
});

const parseNumericRecipeId = (rawId) => {
  const numericId = parseInt(String(rawId).replace("community-", ""), 10);
  return Number.isNaN(numericId) ? null : numericId;
};

const requireAdminSecret = (req, res, next) => {
  if (ENV.ADMIN_API_SECRET && req.headers["x-admin-secret"] !== ENV.ADMIN_API_SECRET) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
};

app.get("/api/recipes", async (req, res) => {
  try {
    const now = Date.now();
    if (approvedRecipesCache && now - approvedRecipesCacheTime < RECIPES_CACHE_TTL_MS) {
      res.set("Cache-Control", "public, max-age=15, stale-while-revalidate=30");
      return res.status(200).json(approvedRecipesCache);
    }

    const rows = await db
      .select()
      .from(recipesTable)
      .where(eq(recipesTable.status, "approved"))
      .orderBy(desc(recipesTable.createdAt));

    const formatted = rows.map(formatRecipeRow);
    approvedRecipesCache = formatted;
    approvedRecipesCacheTime = Date.now();

    res.set("Cache-Control", "public, max-age=15, stale-while-revalidate=30");
    res.status(200).json(formatted);
  } catch (error) {
    console.log("Error fetching recipes", error);
    res.status(500).json({ error: "Something went wrong" });
  }
});

app.get("/api/recipes/:id", async (req, res) => {
  try {
    const numericId = parseNumericRecipeId(req.params.id);
    if (numericId === null) {
      return res.status(400).json({ error: "Invalid recipe id" });
    }

    const rows = await db
      .select()
      .from(recipesTable)
      .where(and(eq(recipesTable.id, numericId), eq(recipesTable.status, "approved")));

    if (!rows.length) {
      return res.status(404).json({ error: "Recipe not found" });
    }

    res.set("Cache-Control", "public, max-age=15, stale-while-revalidate=30");
    res.status(200).json(formatRecipeRow(rows[0]));
  } catch (error) {
    console.log("Error fetching recipe detail", error);
    res.status(500).json({ error: "Something went wrong" });
  }
});

app.post("/api/recipes", async (req, res) => {
  try {
    const {
      title,
      image,
      videoUrl,
      category,
      area,
      cookTime,
      servings,
      ingredients,
      instructions,
      authorName,
    } = req.body;

    if (
      !title?.trim() ||
      !image?.trim() ||
      !Array.isArray(ingredients) ||
      ingredients.length === 0 ||
      !Array.isArray(instructions) ||
      instructions.length === 0
    ) {
      return res.status(400).json({
        error: "Judul, gambar, minimal 1 bahan, dan minimal 1 langkah wajib diisi",
      });
    }

    const cleanIngredients = ingredients.map((item) => String(item).trim()).filter(Boolean);
    const cleanInstructions = instructions.map((item) => String(item).trim()).filter(Boolean);

    if (!cleanIngredients.length || !cleanInstructions.length) {
      return res.status(400).json({
        error: "Bahan dan langkah-langkah tidak boleh kosong",
      });
    }

    const inserted = await db
      .insert(recipesTable)
      .values({
        title: title.trim(),
        image: image.trim(),
        videoUrl: videoUrl?.trim() || null,
        category: category?.trim() || "Lainnya",
        area: area?.trim() || null,
        cookTime: cookTime?.trim() || "30 menit",
        servings: servings ? String(servings).trim() : "4",
        ingredients: JSON.stringify(cleanIngredients),
        instructions: JSON.stringify(cleanInstructions),
        authorName: authorName?.trim() || "Masyarakat Umum",
        status: "pending",
        rejectionReason: null,
        reviewedAt: null,
      })
      .returning();

    invalidateRecipesCache();
    res.status(201).json(formatRecipeRow(inserted[0]));
  } catch (error) {
    console.log("Error creating recipe", error);
    res.status(500).json({ error: "Something went wrong" });
  }
});

app.put("/api/recipes/:id", async (req, res) => {
  try {
    const numericId = parseInt(req.params.id.replace("community-", ""), 10);
    if (Number.isNaN(numericId)) {
      return res.status(400).json({ error: "Invalid recipe id" });
    }

    const {
      title,
      image,
      videoUrl,
      category,
      area,
      cookTime,
      servings,
      ingredients,
      instructions,
      authorName,
    } = req.body;

    if (
      !title?.trim() ||
      !image?.trim() ||
      !Array.isArray(ingredients) ||
      ingredients.length === 0 ||
      !Array.isArray(instructions) ||
      instructions.length === 0
    ) {
      return res.status(400).json({
        error: "Judul, gambar, minimal 1 bahan, dan minimal 1 langkah wajib diisi",
      });
    }

    const cleanIngredients = ingredients.map((item) => String(item).trim()).filter(Boolean);
    const cleanInstructions = instructions.map((item) => String(item).trim()).filter(Boolean);

    if (!cleanIngredients.length || !cleanInstructions.length) {
      return res.status(400).json({
        error: "Bahan dan langkah-langkah tidak boleh kosong",
      });
    }

    const updated = await db
      .update(recipesTable)
      .set({
        title: title.trim(),
        image: image.trim(),
        videoUrl: videoUrl?.trim() || null,
        category: category?.trim() || "Lainnya",
        area: area?.trim() || null,
        cookTime: cookTime?.trim() || "30 menit",
        servings: servings ? String(servings).trim() : "4",
        ingredients: JSON.stringify(cleanIngredients),
        instructions: JSON.stringify(cleanInstructions),
        authorName: authorName?.trim() || "Masyarakat Umum",
        status: "pending",
        rejectionReason: null,
        reviewedAt: null,
      })
      .where(eq(recipesTable.id, numericId))
      .returning();

    if (!updated.length) {
      return res.status(404).json({ error: "Recipe not found" });
    }

    invalidateRecipesCache();
    res.status(200).json(formatRecipeRow(updated[0]));
  } catch (error) {
    console.log("Error updating recipe", error);
    res.status(500).json({ error: "Something went wrong" });
  }
});

app.delete("/api/recipes/:id", async (req, res) => {
  try {
    const numericId = parseInt(req.params.id.replace("community-", ""), 10);
    if (Number.isNaN(numericId)) {
      return res.status(400).json({ error: "Invalid recipe id" });
    }

    const deleted = await db
      .delete(recipesTable)
      .where(eq(recipesTable.id, numericId))
      .returning();

    if (!deleted.length) {
      return res.status(404).json({ error: "Recipe not found" });
    }

    invalidateRecipesCache();
    res.status(200).json({ message: "Recipe deleted successfully" });
  } catch (error) {
    console.log("Error deleting recipe", error);
    res.status(500).json({ error: "Something went wrong" });
  }
});

// Admin endpoints untuk validasi resep dari dashboard admin
app.get("/api/admin/recipes", requireAdminSecret, async (req, res) => {
  try {
    const statusFilter = String(req.query.status || "all").toLowerCase();
    const searchQuery = String(req.query.search || "").trim().toLowerCase();

    const allRows = await db
      .select()
      .from(recipesTable)
      .orderBy(desc(recipesTable.createdAt));

    const counts = {
      pending: 0,
      approved: 0,
      rejected: 0,
      total: allRows.length,
    };

    const filteredRows = [];
    const hasStatusFilter = ["pending", "approved", "rejected"].includes(statusFilter);

    for (const row of allRows) {
      const s = row.status || "pending";
      if (s === "approved") counts.approved += 1;
      else if (s === "rejected") counts.rejected += 1;
      else counts.pending += 1;

      if (hasStatusFilter && s !== statusFilter) continue;
      if (searchQuery) {
        const titleMatch = (row.title || "").toLowerCase().includes(searchQuery);
        const authorMatch = (row.authorName || "").toLowerCase().includes(searchQuery);
        const categoryMatch = (row.category || "").toLowerCase().includes(searchQuery);
        if (!titleMatch && !authorMatch && !categoryMatch) continue;
      }
      filteredRows.push(row);
    }

    res.status(200).json({
      recipes: filteredRows.map(formatRecipeRow),
      counts,
    });
  } catch (error) {
    console.log("Error fetching admin recipes", error);
    res.status(500).json({ error: "Something went wrong" });
  }
});

app.get("/api/admin/recipes/:id", requireAdminSecret, async (req, res) => {
  try {
    const numericId = parseNumericRecipeId(req.params.id);
    if (numericId === null) {
      return res.status(400).json({ error: "Invalid recipe id" });
    }

    const rows = await db
      .select()
      .from(recipesTable)
      .where(eq(recipesTable.id, numericId));

    if (!rows.length) {
      return res.status(404).json({ error: "Recipe not found" });
    }

    res.status(200).json(formatRecipeRow(rows[0]));
  } catch (error) {
    console.log("Error fetching admin recipe detail", error);
    res.status(500).json({ error: "Something went wrong" });
  }
});

app.patch("/api/admin/recipes/:id/approve", requireAdminSecret, async (req, res) => {
  try {
    const numericId = parseNumericRecipeId(req.params.id);
    if (numericId === null) {
      return res.status(400).json({ error: "Invalid recipe id" });
    }

    const updated = await db
      .update(recipesTable)
      .set({
        status: "approved",
        rejectionReason: null,
        reviewedAt: new Date(),
      })
      .where(eq(recipesTable.id, numericId))
      .returning();

    if (!updated.length) {
      return res.status(404).json({ error: "Recipe not found" });
    }

    invalidateRecipesCache();
    res.status(200).json(formatRecipeRow(updated[0]));
  } catch (error) {
    console.log("Error approving recipe", error);
    res.status(500).json({ error: "Something went wrong" });
  }
});

app.patch("/api/admin/recipes/:id/reject", requireAdminSecret, async (req, res) => {
  try {
    const numericId = parseNumericRecipeId(req.params.id);
    if (numericId === null) {
      return res.status(400).json({ error: "Invalid recipe id" });
    }

    const reason = req.body?.reason ? String(req.body.reason).trim() : null;

    const updated = await db
      .update(recipesTable)
      .set({
        status: "rejected",
        rejectionReason: reason || null,
        reviewedAt: new Date(),
      })
      .where(eq(recipesTable.id, numericId))
      .returning();

    if (!updated.length) {
      return res.status(404).json({ error: "Recipe not found" });
    }

    invalidateRecipesCache();
    res.status(200).json(formatRecipeRow(updated[0]));
  } catch (error) {
    console.log("Error rejecting recipe", error);
    res.status(500).json({ error: "Something went wrong" });
  }
});

app.delete("/api/admin/recipes/:id", requireAdminSecret, async (req, res) => {
  try {
    const numericId = parseNumericRecipeId(req.params.id);
    if (numericId === null) {
      return res.status(400).json({ error: "Invalid recipe id" });
    }

    const deleted = await db
      .delete(recipesTable)
      .where(eq(recipesTable.id, numericId))
      .returning();

    if (!deleted.length) {
      return res.status(404).json({ error: "Recipe not found" });
    }

    invalidateRecipesCache();
    res.status(200).json({ message: "Recipe deleted successfully" });
  } catch (error) {
    console.log("Error deleting admin recipe", error);
    res.status(500).json({ error: "Something went wrong" });
  }
});

app.listen(PORT, () => {
  console.log("Server is running on PORT:", PORT);
});