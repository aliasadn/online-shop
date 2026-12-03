const express = require("express");
const db = require("../db");

const router = express.Router();

const SORTS = {
  newest: "p.CreatedAt DESC",
  cheapest: "p.Price ASC",
  expensive: "p.Price DESC",
};

// لیست محصولات
// مثال: /api/products?category=audio&search=هدفون&sort=cheapest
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

module.exports = router;
