const express = require("express");
const db = require("../db");
const { requireAuth, requireAdmin } = require("../middleware/auth");

const router = express.Router();

const SORTS = {
  newest: "p.CreatedAt DESC",
  cheapest: "p.Price ASC",
  expensive: "p.Price DESC",
};

// ---------- بخش عمومی (همه می‌بینن) ----------

// لیست محصولات
router.get("/", async (req, res) => {
  try {
    const { category, search, sort } = req.query;
    const orderBy = SORTS[sort] || SORTS.newest;

    const request = (await db.poolPromise).request();
    let where = "WHERE p.IsActive = 1";

    if (category) {
      where += " AND c.Slug = @category";
      request.input("category", db.sql.NVarChar, category);
    }
    if (search) {
      where += " AND p.Name LIKE @search";
      request.input("search", db.sql.NVarChar, `%${search}%`);
    }

    const result = await request.query(
      `SELECT p.Id, p.Name, p.Description, p.Price, p.Stock, p.ImageUrl,
              c.Name AS CategoryName, c.Slug AS CategorySlug
       FROM Products p
       JOIN Categories c ON c.Id = p.CategoryId
       ${where}
       ORDER BY ${orderBy}`,
    );
    res.json(result.recordset);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Server error" });
  }
});

// یک محصول
router.get("/:id", async (req, res) => {
  try {
    const pool = await db.poolPromise;
    const result = await pool
      .request()
      .input("id", db.sql.Int, req.params.id)
      .query(
        `SELECT p.Id, p.Name, p.Description, p.Price, p.Stock, p.ImageUrl,
                c.Name AS CategoryName, c.Slug AS CategorySlug
         FROM Products p
         JOIN Categories c ON c.Id = p.CategoryId
         WHERE p.Id = @id AND p.IsActive = 1`,
      );

    if (result.recordset.length === 0) {
      return res.status(404).json({ message: "Product not found" });
    }
    res.json(result.recordset[0]);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Server error" });
  }
});

// اطلاعات چند محصول با هم (برای به‌روزرسانی سبد خرید)
router.post("/lookup", async (req, res) => {
  try {
    const ids = Array.isArray(req.body.ids)
      ? [
          ...new Set(
            req.body.ids
              .map(Number)
              .filter((n) => Number.isInteger(n) && n > 0),
          ),
        ].slice(0, 50)
      : [];

    if (ids.length === 0) {
      return res.json([]);
    }

    const request = (await db.poolPromise).request();
    const params = ids.map((id, i) => {
      request.input(`id${i}`, db.sql.Int, id);
      return `@id${i}`;
    });

    const result = await request.query(
      `SELECT p.Id, p.Name, p.Price, p.Stock, p.ImageUrl,
              c.Slug AS CategorySlug
       FROM Products p
       JOIN Categories c ON c.Id = p.CategoryId
       WHERE p.IsActive = 1 AND p.Id IN (${params.join(",")})`,
    );
    res.json(result.recordset);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Server error" });
  }
});

// ---------- بخش ادمین ----------

// لیست همه‌ی محصولات (حتی مخفی‌ها) برای پنل مدیریت
router.get("/admin/list", requireAuth, requireAdmin, async (req, res) => {
  try {
    const pool = await db.poolPromise;
    const result = await pool.request().query(
      `SELECT p.Id, p.CategoryId, p.Name, p.Description, p.Price, p.Stock,
              p.ImageUrl, p.IsActive, c.Name AS CategoryName
       FROM Products p
       JOIN Categories c ON c.Id = p.CategoryId
       ORDER BY p.Id DESC`,
    );
    res.json(result.recordset);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Server error" });
  }
});

// یک محصول (حتی مخفی) برای فرم ویرایش
router.get("/admin/:id", requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(404).json({ message: "Product not found" });
    }

    const pool = await db.poolPromise;
    const result = await pool
      .request()
      .input("id", db.sql.Int, id)
      .query(
        `SELECT Id, CategoryId, Name, Description, Price, Stock, ImageUrl, IsActive
         FROM Products WHERE Id = @id`,
      );

    if (result.recordset.length === 0) {
      return res.status(404).json({ message: "Product not found" });
    }
    res.json(result.recordset[0]);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Server error" });
  }
});

// ساخت محصول
router.post("/", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { categoryId, name, description, price, stock, imageUrl } = req.body;

    if (!categoryId || !name || !Number.isInteger(price) || price < 0) {
      return res.status(400).json({
        message: "categoryId, name and a valid integer price are required",
      });
    }
    if (stock !== undefined && (!Number.isInteger(stock) || stock < 0)) {
      return res
        .status(400)
        .json({ message: "Stock must be a non-negative integer" });
    }

    const pool = await db.poolPromise;
    const result = await pool
      .request()
      .input("categoryId", db.sql.Int, categoryId)
      .input("name", db.sql.NVarChar, name)
      .input("description", db.sql.NVarChar, description || null)
      .input("price", db.sql.BigInt, price)
      .input("stock", db.sql.Int, stock ?? 0)
      .input("imageUrl", db.sql.NVarChar, imageUrl || null)
      .query(
        `INSERT INTO Products (CategoryId, Name, Description, Price, Stock, ImageUrl)
         OUTPUT INSERTED.*
         VALUES (@categoryId, @name, @description, @price, @stock, @imageUrl)`,
      );
    res.status(201).json(result.recordset[0]);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Server error" });
  }
});

// ویرایش محصول
router.put("/:id", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { categoryId, name, description, price, stock, imageUrl, isActive } =
      req.body;

    if (price !== undefined && (!Number.isInteger(price) || price < 0)) {
      return res
        .status(400)
        .json({ message: "Price must be a non-negative integer" });
    }
    if (stock !== undefined && (!Number.isInteger(stock) || stock < 0)) {
      return res
        .status(400)
        .json({ message: "Stock must be a non-negative integer" });
    }

    const pool = await db.poolPromise;
    const result = await pool
      .request()
      .input("id", db.sql.Int, req.params.id)
      .input("categoryId", db.sql.Int, categoryId ?? null)
      .input("name", db.sql.NVarChar, name ?? null)
      .input("description", db.sql.NVarChar, description ?? null)
      .input("price", db.sql.BigInt, price ?? null)
      .input("stock", db.sql.Int, stock ?? null)
      .input("imageUrl", db.sql.NVarChar, imageUrl ?? null)
      .input("isActive", db.sql.Bit, isActive ?? null)
      .query(
        `UPDATE Products
         SET CategoryId = COALESCE(@categoryId, CategoryId),
             Name = COALESCE(@name, Name),
             Description = COALESCE(@description, Description),
             Price = COALESCE(@price, Price),
             Stock = COALESCE(@stock, Stock),
             ImageUrl = COALESCE(@imageUrl, ImageUrl),
             IsActive = COALESCE(@isActive, IsActive)
         OUTPUT INSERTED.*
         WHERE Id = @id`,
      );

    if (result.recordset.length === 0) {
      return res.status(404).json({ message: "Product not found" });
    }
    res.json(result.recordset[0]);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Server error" });
  }
});

// حذف محصول (مخفی می‌شه، از دیتابیس پاک نمی‌شه)
router.delete("/:id", requireAuth, requireAdmin, async (req, res) => {
  try {
    const pool = await db.poolPromise;
    const result = await pool
      .request()
      .input("id", db.sql.Int, req.params.id)
      .query("UPDATE Products SET IsActive = 0 WHERE Id = @id");

    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({ message: "Product not found" });
    }
    res.json({ message: "Product removed" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
