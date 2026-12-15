const express = require("express");
const db = require("../db");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

const SANDBOX = process.env.ZARINPAL_SANDBOX !== "false";
const API_BASE = SANDBOX
  ? "https://sandbox.zarinpal.com"
  : "https://payment.zarinpal.com";
const MERCHANT_ID = process.env.ZARINPAL_MERCHANT_ID;
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:5000";
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";

async function zarinpalPost(path, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ merchant_id: MERCHANT_ID, ...body }),
    signal: AbortSignal.timeout(15000),
  });
  return res.json();
}

// شروع پرداخت: کد پرداخت می‌گیریم و آدرس درگاه رو برمی‌گردونیم
router.post("/start", requireAuth, async (req, res) => {
  try {
    const orderId = Number(req.body.orderId);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(404).json({ message: "Order not found" });
    }

    const pool = await db.poolPromise;
    const result = await pool
      .request()
      .input("id", db.sql.Int, orderId)
      .input("userId", db.sql.Int, req.userId)
      .query(
        "SELECT Id, TotalPrice, Status, Phone FROM Orders WHERE Id = @id AND UserId = @userId",
      );

    const order = result.recordset[0];
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }
    if (order.Status !== "pending") {
      return res.status(400).json({ message: "Order is not payable" });
    }

    // زرین‌پال مبلغ رو به ریال می‌گیره، قیمت‌های ما تومانه
    const amountRials = Number(order.TotalPrice) * 10;

    const data = await zarinpalPost("/pg/v4/payment/request.json", {
      amount: amountRials,
      callback_url: `${BACKEND_URL}/api/payments/callback?orderId=${order.Id}`,
      description: `پرداخت سفارش شماره ${order.Id} در تک‌شاپ`,
      metadata: { mobile: order.Phone },
    });

    const authority = data?.data?.authority;
    if (data?.data?.code !== 100 || !authority) {
      console.log("Zarinpal request failed:", JSON.stringify(data));
      return res.status(502).json({ message: "Payment gateway error" });
    }

    await pool
      .request()
      .input("id", db.sql.Int, order.Id)
      .input("authority", db.sql.NVarChar, authority)
      .query("UPDATE Orders SET PaymentAuthority = @authority WHERE Id = @id");

    res.json({ url: `${API_BASE}/pg/StartPay/${authority}` });
  } catch (err) {
    console.log("Payment start failed:", err.message);
    res.status(502).json({ message: "Payment gateway error" });
  }
});

// بازگشت از درگاه (مرورگر کاربر اینجا میاد، پس توکن نداریم)
router.get("/callback", async (req, res) => {
  const orderId = Number(req.query.orderId);
  const authority = String(req.query.Authority || "");
  const status = String(req.query.Status || "");

  if (!Number.isInteger(orderId) || orderId <= 0 || !authority) {
    return res.redirect(`${FRONTEND_URL}/orders`);
  }

  const back = (result) =>
    res.redirect(`${FRONTEND_URL}/orders/${orderId}?payment=${result}`);

  try {
    const pool = await db.poolPromise;
    const result = await pool
      .request()
      .input("id", db.sql.Int, orderId)
      .query(
        "SELECT Id, TotalPrice, Status, PaymentAuthority FROM Orders WHERE Id = @id",
      );

    const order = result.recordset[0];
    if (!order || order.PaymentAuthority !== authority) {
      return back("failed");
    }
    if (order.Status === "paid") {
      return back("success");
    }
    if (order.Status !== "pending") {
      return back("expired");
    }
    if (status !== "OK") {
      return back("failed");
    }

    // تأیید نهایی مستقیم از زرین‌پال (مهم‌ترین قسمت)
    const data = await zarinpalPost("/pg/v4/payment/verify.json", {
      amount: Number(order.TotalPrice) * 10,
      authority,
    });

    const code = data?.data?.code;
    if (code !== 100 && code !== 101) {
      console.log("Zarinpal verify failed:", JSON.stringify(data));
      return back("failed");
    }

    const update = await pool
      .request()
      .input("id", db.sql.Int, orderId)
      .input("ref", db.sql.BigInt, data.data.ref_id ?? null)
      .query(
        `UPDATE Orders
         SET Status = 'paid', PaidAt = SYSUTCDATETIME(), PaymentRefId = @ref
         WHERE Id = @id AND Status = 'pending'`,
      );

    if (update.rowsAffected[0] === 0) {
      const again = await pool
        .request()
        .input("id", db.sql.Int, orderId)
        .query("SELECT Status FROM Orders WHERE Id = @id");
      if (again.recordset[0]?.Status === "paid") return back("success");
      console.log(`Order ${orderId} was paid but is no longer pending`);
      return back("expired");
    }

    back("success");
  } catch (err) {
    console.log("Payment callback failed:", err.message);
    back("failed");
  }
});

module.exports = router;
