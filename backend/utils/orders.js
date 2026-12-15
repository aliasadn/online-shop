const db = require("../db");

// لغو سفارش در انتظار پرداخت و برگردوندن موجودی به انبار
// اگه userId داده بشه، فقط سفارش همون کاربر لغو می‌شه
async function cancelPendingOrder(pool, orderId, userId = null) {
  const transaction = new db.sql.Transaction(pool);
  await transaction.begin();

  try {
    const request = transaction.request().input("id", db.sql.Int, orderId);
    let where = "WHERE Id = @id AND Status = 'pending'";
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

module.exports = { cancelPendingOrder, expireOldOrders };
