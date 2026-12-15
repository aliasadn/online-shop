const db = require("../db");

// لغو سفارش و برگردوندن موجودی به انبار (داخل یک تراکنش)
// statuses: وضعیت‌هایی که اجازه‌ی لغو دارن، userId: اگه بدیم فقط سفارش همون کاربر
async function cancelOrder(pool, orderId, { statuses, userId = null }) {
  const transaction = new db.sql.Transaction(pool);
  await transaction.begin();

  try {
    const request = transaction.request().input("id", db.sql.Int, orderId);
    const statusList = statuses.map((s) => `'${s}'`).join(",");
    let where = `WHERE Id = @id AND Status IN (${statusList})`;
    if (userId !== null) {
      where += " AND UserId = @userId";
      request.input("userId", db.sql.Int, userId);
    }

    const result = await request.query(
      `UPDATE Orders SET Status = 'cancelled' OUTPUT INSERTED.Id ${where}`,
    );

    if (result.recordset.length === 0) {
      await transaction.rollback();
      return false;
    }

    await transaction
      .request()
      .input("id", db.sql.Int, orderId)
      .query(
        `UPDATE p
         SET p.Stock = p.Stock + oi.Quantity
         FROM Products p
         JOIN OrderItems oi ON oi.ProductId = p.Id
         WHERE oi.OrderId = @id`,
      );

    await transaction.commit();
    return true;
  } catch (err) {
    try {
      await transaction.rollback();
    } catch {
      // مهم نیست
    }
    throw err;
  }
}

// لغو سفارش پرداخت‌نشده (توسط مشتری یا انقضای خودکار)
function cancelPendingOrder(pool, orderId, userId = null) {
  return cancelOrder(pool, orderId, { statuses: ["pending"], userId });
}

// لغو سفارش توسط ادمین (تا قبل از ارسال)
function adminCancelOrder(pool, orderId) {
  return cancelOrder(pool, orderId, {
    statuses: ["pending", "paid", "processing"],
  });
}

// سفارش‌هایی که بیشتر از ۳۰ دقیقه پرداخت نشدن رو لغو می‌کنه
async function expireOldOrders() {
  try {
    const pool = await db.poolPromise;
    const result = await pool.request().query(
      `SELECT Id FROM Orders
       WHERE Status = 'pending'
         AND CreatedAt < DATEADD(minute, -30, SYSUTCDATETIME())`,
    );

    for (const row of result.recordset) {
      const done = await cancelPendingOrder(pool, row.Id);
      if (done) console.log(`Order ${row.Id} expired and stock restored`);
    }
  } catch (err) {
    console.log("Expire job failed:", err.message);
  }
}

module.exports = { cancelPendingOrder, adminCancelOrder, expireOldOrders };
