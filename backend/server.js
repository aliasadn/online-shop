require("dotenv").config();
const express = require("express");
const cors = require("cors");
const db = require("./db");
const categoryRoutes = require("./routes/categories");
const productRoutes = require("./routes/products");
const authRoutes = require("./routes/auth");
const orderRoutes = require("./routes/orders");
const paymentRoutes = require("./routes/payments");
const adminRoutes = require("./routes/admin");
const { expireOldOrders } = require("./utils/orders");

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/categories", categoryRoutes);
app.use("/api/products", productRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/admin", adminRoutes);

app.get("/", (req, res) => {
  res.send("Shop API is running");
});

app.get("/api/health", async (req, res) => {
  try {
    const pool = await db.poolPromise;
    const result = await pool
      .request()
      .query("SELECT COUNT(*) AS count FROM Products");
    res.json({ status: "ok", products: result.recordset[0].count });
  } catch (err) {
    res.status(500).json({ status: "error" });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// لغو خودکار سفارش‌های پرداخت‌نشده: یک بار موقع شروع، بعد هر ۵ دقیقه
expireOldOrders();
setInterval(expireOldOrders, 5 * 60 * 1000);
