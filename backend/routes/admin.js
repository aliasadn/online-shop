const express = require("express");
const db = require("../db");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const { adminCancelOrder } = require("../utils/orders");

const router = express.Router();
router.use(requireAuth, requireAdmin);

const STATUSES = [
  "pending",
  "paid",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];
const REVENUE_STATUSES = "('paid','processing','shipped','delivered')";

// وضعیت‌هایی که از هر وضعیت می‌شه بهشون رفت
const NEXT = {
  pending: ["cancelled"],
  paid: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

// ---------- آمار داشبورد ----------
router.get("/stats", async (req, res) => {
  try {
    const pool = await db.poolPromise;

    const totals = await pool.request().query(
      `SELECT
         (SELECT ISNULL(SUM(TotalPrice), 0) FROM Orders WHERE Status IN ${REVENUE_STATUSES}) AS Revenue,
         (SELECT COUNT(*) FROM Orders) AS TotalOrders,
         (SELECT COUNT(*) FROM Orders WHERE Status = 'pending') AS PendingOrders,
         (SELECT COUNT(*) FROM Orders WHERE Status = 'paid') AS PaidOrders,
         (SELECT COUNT(*) FROM Products WHERE IsActive = 1 AND Stock <= 5) AS LowStock,
         (SELECT COUNT(*) FROM Users WHERE Role = 'customer') AS Customers`,
    );

    // فروش روزانه به وقت ایران (UTC + ۳:۳۰)
    const daily = await pool.request().query(
      `SELECT CAST(DATEADD(minute, 210, PaidAt) AS DATE) AS Day, SUM(TotalPrice) AS Revenue
       FROM Orders
       WHERE PaidAt IS NOT NULL
         AND Status IN ${REVENUE_STATUSES}
         AND PaidAt >= DATEADD(day, -8, SYSUTCDATETIME())
       GROUP BY CAST(DATEADD(minute, 210, PaidAt) AS DATE)`,
    );

    const byDay = new Map(
      daily.recordset.map((r) => [
        new Date(r.Day).toISOString().slice(0, 10),
        Number(r.Revenue),
      ]),
    );
    const tehranNow = Date.now() + 210 * 60 * 1000;
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const key = new Date(tehranNow - i * 86400000).toISOString().slice(0, 10);
      days.push({ date: key, revenue: byDay.get(key) || 0 });
    }

    const top = await pool.request().query(
      `SELECT TOP 5 oi.ProductName AS Name,
              SUM(oi.Quantity) AS Sold,
              SUM(oi.Quantity * oi.UnitPrice) AS Revenue
       FROM OrderItems oi
       JOIN Orders o ON o.Id = oi.OrderId
       WHERE o.Status IN ${REVENUE_STATUSES}
       GROUP BY oi.ProductId, oi.ProductName
       ORDER BY SUM(oi.Quantity) DESC`,
    );

    const t = totals.recordset[0];
    res.json({
      revenue: Number(t.Revenue),
      totalOrders: t.TotalOrders,
      pendingOrders: t.PendingOrders,
      paidOrders: t.PaidOrders,
      lowStock: t.LowStock,
      customers: t.Customers,
      daily: days,
      topProducts: top.recordset.map((r) => ({
        name: r.Name,
        sold: Number(r.Sold),
        revenue: Number(r.Revenue),
      })),
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Server error" });
  }
});

// ---------- لیست سفارش‌ها ----------
router.get("/orders", async (req, res) => {
  try {
    const status = String(req.query.status || "");
    const search = String(req.query.search || "")
      .trim()
      .slice(0, 50);

    const request = (await db.poolPromise).request();
    let where = "WHERE 1 = 1";

    if (STATUSES.includes(status)) {
      where += " AND o.Status = @status";
      request.input("status", db.sql.NVarChar, status);
    }

    if (search) {
      where += " AND (o.FullName LIKE @like OR o.Phone LIKE @like";
      request.input("like", db.sql.NVarChar, `%${search}%`);
      const n = Number(search);
      if (Number.isInteger(n) && n > 0) {
        where += " OR o.Id = @orderId";
        request.input("orderId", db.sql.Int, n);
      }
      where += ")";
    }

    const result = await request.query(
      `SELECT TOP 200 o.Id, o.TotalPrice, o.Status, o.FullName, o.Phone, o.CreatedAt,
              (SELECT SUM(Quantity) FROM OrderItems WHERE OrderId = o.Id) AS ItemCount
       FROM Orders o
       ${where}
       ORDER BY o.CreatedAt DESC`,
    );
    res.json(result.recordset);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Server error" });
  }
});

// ---------- جزئیات یک سفارش ----------
router.get("/orders/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(404).json({ message: "Order not found" });
    }

    const pool = await db.poolPromise;
    const orderResult = await pool
      .request()
      .input("id", db.sql.Int, id)
      .query(
        `SELECT o.Id, o.TotalPrice, o.Status, o.FullName, o.Phone, o.Address,
                o.CreatedAt, o.PaidAt, o.PaymentRefId,
                u.Name AS UserName, u.Email AS UserEmail
         FROM Orders o
         JOIN Users u ON u.Id = o.UserId
         WHERE o.Id = @id`,
      );

    const order = orderResult.recordset[0];
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    const items = await pool
      .request()
      .input("id", db.sql.Int, id)
      .query(
        `SELECT Id, ProductId, ProductName, UnitPrice, Quantity
         FROM OrderItems WHERE OrderId = @id`,
      );

    res.json({ ...order, items: items.recordset });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Server error" });
  }
});

// ---------- تغییر وضعیت سفارش ----------
router.put("/orders/:id/status", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const next = String(req.body.status || "");

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(404).json({ message: "Order not found" });
    }
    if (!STATUSES.includes(next)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const pool = await db.poolPromise;
    const current = await pool
      .request()
      .input("id", db.sql.Int, id)
      .query("SELECT Status FROM Orders WHERE Id = @id");

    if (current.recordset.length === 0) {
      return res.status(404).json({ message: "Order not found" });
    }

    const currentStatus = current.recordset[0].Status;
    if (!(NEXT[currentStatus] || []).includes(next)) {
      return res
        .status(409)
        .json({ message: "This status change is not allowed" });
    }

    // لغو: موجودی هم برمی‌گرده
    if (next === "cancelled") {
      const done = await adminCancelOrder(pool, id);
      if (!done) {
        return res.status(409).json({ message: "Order cannot be cancelled" });
      }
      return res.json({ status: "cancelled" });
    }

    const result = await pool
      .request()
      .input("id", db.sql.Int, id)
      .input("current", db.sql.NVarChar, currentStatus)
      .input("next", db.sql.NVarChar, next)
      .query(
        `UPDATE Orders SET Status = @next
         OUTPUT INSERTED.Status
         WHERE Id = @id AND Status = @current`,
      );

    if (result.recordset.length === 0) {
      return res
        .status(409)
        .json({ message: "Order status was changed by someone else" });
    }
    res.json({ status: result.recordset[0].Status });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
