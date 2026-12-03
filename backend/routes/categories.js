const express = require("express");
const db = require("../db");

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const pool = await db.poolPromise;
    const result = await pool
      .request()
      .query("SELECT Id, Name, Slug FROM Categories ORDER BY Id");
    res.json(result.recordset);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
