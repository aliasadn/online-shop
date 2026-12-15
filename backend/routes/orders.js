const express = require("express");
const db = require("../db");
const { requireAuth } = require("../middleware/auth");
const { cancelPendingOrder } = require("../utils/orders");

const router = express.Router();
router.use(requireAuth);

function toEnglishDigits(str) {
  return String(str)
    .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
}

// ثبت سفارش
router.post("/", async (req, res) => {
  let transaction = null;
  try {
    const fullName = String(req.body.fullName || "").trim();
    const phone = toEnglishDigits(req.body.phone || "").replace(/[\s-]/g, "");
    const address = String(req.body.address || "").trim();
    const rawItems = Array.isArray(req.body.items) ? req.body.items : [];

    if (fullName.length < 2 || fullName.length > 100) {
      return res.status(400).json({ message: "Invalid name" });
    }
    if (!/^09\d{9}$/.test(phone)) {
      return res.status(400).json({ message: "Invalid phone number" });
    }
    if (address.length < 10 || address.length > 500) {
      return res.status(400).json({ message: "Invalid address" });
    }

    // آیتم‌ها رو تمیز و یکی می‌کنیم
    const merged = new Map();
    for (const item of rawItems) {
      const productId = Number(item.productId);
      const qty = Number(item.qty);
      if (
        !Number.isInteger(productId) ||
        productId <= 0 ||
        !Number.isInteger(qty) ||
        qty < 1 ||
        qty > 100
      ) {
        return res.status(400).json({ message: "Invalid items" });
      }
      merged.set(productId, (merged.get(productId) || 0) + qty);
    }
    if (merged.size === 0 || merged.size > 50) {
      return res.status(400).json({ message: "Invalid items" });
    }

    // مرتب‌سازی بر اساس شناسه، برای جلوگیری از قفل شدن (Deadlock)
    const sorted = [...merged.entries()].sort((a, b) => a[0] - b[0]);

    const pool = await db.poolPromise;
    transaction = new db.sql.Transaction(pool);
    await transaction.begin();

    // کم کردن موجودی: فقط اگه موجودی کافی باشه انجام می‌شه
    const lines = [];
    for (const [productId, qty] of sorted) {
      const result = await transaction
        .request()
        .input("id", db.sql.Int, productId)
        .input("qty", db.sql.Int, qty)
        .query(
          `UPDATE Products
           SET Stock = Stock - @qty
           OUTPUT INSERTED.Id, INSERTED.Name, INSERTED.Price
           WHERE Id = @id AND IsActive = 1 AND Stock >= @qty`,
        );

      if (result.recordset.length === 0) {
        await transaction.rollback();
        transaction = null;
        return res.status(409).json({
          message: "Insufficient stock or product unavailable",
          code: "OUT_OF_STOCK",
          productId,
        });
      }

      const p = result.recordset[0];
      lines.push({
        productId: p.Id,
        name: p.Name,
        price: Number(p.Price),
        qty,
      });
    }

    const total = lines.reduce((sum, l) => sum + l.price * l.qty, 0);

    const orderResult = await transaction
      .request()
      .input("userId", db.sql.Int, req.userId)
      .input("total", db.sql.BigInt, total)
      .input("fullName", db.sql.NVarChar, fullName)
      .input("phone", db.sql.NVarChar, phone)
      .input("address", db.sql.NVarChar, address)
      .query(
        `INSERT INTO Orders (UserId, TotalPrice, FullName, Phone, Address, CreatedAt)
         OUTPUT INSERTED.Id
         VALUES (@userId, @total, @fullName, @phone, @address, SYSUTCDATETIME())`,
      );
    const orderId = orderResult.recordset[0].Id;

    for (const l of lines) {
      await transaction
        .request()
        .input("orderId", db.sql.Int, orderId)
        .input("productId", db.sql.Int, l.productId)
        .input("name", db.sql.NVarChar, l.name)
        .input("price", db.sql.BigInt, l.price)
        .input("qty", db.sql.Int, l.qty)
        .query(
          `INSERT INTO OrderItems (OrderId, ProductId, ProductName, UnitPrice, Quantity)
           VALUES (@orderId, @productId, @name, @price, @qty)`,
        );
    }

    await transaction.commit();
    transaction = null;

    res.status(201).json({ id: orderId, totalPrice: total });
  } catch (err) {
    console.log(err);
    if (transaction) {
      try {
        await transaction.rollback();
      } catch (rollbackErr) {
        console.log("Rollback failed:", rollbackErr.message);
      }
    }
    res.status(500).json({ message: "Server error" });
  }
});

// سفارش‌های من
router.get("/", async (req, res) => {
  try {
    const pool = await db.poolPromise;
    const result = await pool
      .request()
      .input("userId", db.sql.Int, req.userId)
      .query(
        `SELECT o.Id, o.TotalPrice, o.Status, o.CreatedAt,
                (SELECT SUM(Quantity) FROM OrderItems WHERE OrderId = o.Id) AS ItemCount
         FROM Orders o
         WHERE o.UserId = @userId
         ORDER BY o.CreatedAt DESC`,
      );
    res.json(result.recordset);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Server error" });
  }
});

// جزئیات یک سفارش
router.get("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(404).json({ message: "Order not found" });
    }

    const pool = await db.poolPromise;
    const request = pool.request().input("id", db.sql.Int, id);

    let where = "WHERE Id = @id";
    if (req.userRole !== "admin") {
      where += " AND UserId = @userId";
      request.input("userId", db.sql.Int, req.userId);
    }

    const orderResult = await request.query(
      `SELECT Id, TotalPrice, Status, FullName, Phone, Address, CreatedAt, PaidAt, PaymentRefId
       FROM Orders ${where}`,
    );

    const order = orderResult.recordset[0];
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    const itemsResult = await pool
      .request()
      .input("id", db.sql.Int, id)
      .query(
        `SELECT Id, ProductId, ProductName, UnitPrice, Quantity
         FROM OrderItems WHERE OrderId = @id`,
      );

    res.json({ ...order, items: itemsResult.recordset });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Server error" });
  }
});

// لغو سفارش (فقط سفارش‌های پرداخت‌نشده‌ی خود کاربر)
router.post("/:id/cancel", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(404).json({ message: "Order not found" });
    }

    const pool = await db.poolPromise;
    const cancelled = await cancelPendingOrder(pool, id, req.userId);

    if (!cancelled) {
      return res.status(409).json({ message: "Order cannot be cancelled" });
    }
    res.json({ message: "Order cancelled" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
