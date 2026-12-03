const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const db = require("../db");
const { requireAuth } = require("../middleware/auth");
const { sendVerificationCode } = require("../utils/mailer");

const router = express.Router();

const CODE_TTL_MS = 10 * 60 * 1000; // ۱۰ دقیقه
const RESEND_COOLDOWN_MS = 60 * 1000; // ۶۰ ثانیه
const MAX_ATTEMPTS = 5;

function createToken(user) {
  return jwt.sign({ id: user.Id, role: user.Role }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
}

function generateCode() {
  return String(crypto.randomInt(100000, 1000000));
}

function hashCode(code) {
  return crypto
    .createHash("sha256")
    .update(code + process.env.JWT_SECRET)
    .digest("hex");
}

// ساخت کد جدید، ذخیره و ارسال
async function issueCode(pool, user) {
  const code = generateCode();
  await pool
    .request()
    .input("id", db.sql.Int, user.Id)
    .input("hash", db.sql.NVarChar, hashCode(code))
    .input("expires", db.sql.DateTime2, new Date(Date.now() + CODE_TTL_MS))
    .input("sentAt", db.sql.DateTime2, new Date())
    .query(
      `UPDATE Users
       SET VerifyCodeHash = @hash, VerifyExpiresAt = @expires,
           VerifyAttempts = 0, VerifyLastSentAt = @sentAt
       WHERE Id = @id`,
    );
  await sendVerificationCode(user.Email, user.Name, code);
}

async function findUserByEmail(pool, email) {
  const result = await pool
    .request()
    .input("email", db.sql.NVarChar, email)
    .query("SELECT * FROM Users WHERE Email = @email");
  return result.recordset[0];
}

// ثبت‌نام
router.post("/register", async (req, res) => {
  try {
    const name = (req.body.name || "").trim();
    const email = (req.body.email || "").trim().toLowerCase();
    const password = req.body.password || "";

    if (!name || !email || !password) {
      return res
        .status(400)
        .json({ message: "Name, email and password are required" });
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ message: "Email is not valid" });
    }
    if (password.length < 6) {
      return res
        .status(400)
        .json({ message: "Password must be at least 6 characters" });
    }

    const pool = await db.poolPromise;
    const passwordHash = await bcrypt.hash(password, 10);
    let user = await findUserByEmail(pool, email);

    if (user && user.IsVerified) {
      return res
        .status(409)
        .json({ message: "This email is already registered" });
    }

    if (user) {
      // قبلاً ثبت‌نام کرده ولی تأیید نکرده: اطلاعاتش رو به‌روز می‌کنیم
      await pool
        .request()
        .input("id", db.sql.Int, user.Id)
        .input("name", db.sql.NVarChar, name)
        .input("passwordHash", db.sql.NVarChar, passwordHash)
        .query(
          "UPDATE Users SET Name = @name, PasswordHash = @passwordHash WHERE Id = @id",
        );
      user = { ...user, Name: name };
    } else {
      await pool
        .request()
        .input("name", db.sql.NVarChar, name)
        .input("email", db.sql.NVarChar, email)
        .input("passwordHash", db.sql.NVarChar, passwordHash)
        .query(
          "INSERT INTO Users (Name, Email, PasswordHash) VALUES (@name, @email, @passwordHash)",
        );
      user = await findUserByEmail(pool, email);
    }

    try {
      await issueCode(pool, user);
    } catch (mailErr) {
      console.log("Email sending failed:", mailErr.message);
      return res
        .status(502)
        .json({
          message: "Could not send verification email. Try again later.",
        });
    }

    res.status(201).json({ message: "Verification code sent", email });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Server error" });
  }
});

// تأیید ایمیل
router.post("/verify-email", async (req, res) => {
  try {
    const email = (req.body.email || "").trim().toLowerCase();
    const code = String(req.body.code || "").trim();

    if (!email || !/^\d{6}$/.test(code)) {
      return res
        .status(400)
        .json({ message: "A valid 6-digit code is required" });
    }

    const pool = await db.poolPromise;
    const user = await findUserByEmail(pool, email);

    if (!user || !user.VerifyCodeHash) {
      return res
        .status(400)
        .json({ message: "No pending verification. Request a new code." });
    }
    if (user.IsVerified) {
      return res.status(400).json({ message: "Email is already verified" });
    }
    if (new Date(user.VerifyExpiresAt) < new Date()) {
      return res
        .status(400)
        .json({
          message: "Code expired. Request a new code.",
          code: "EXPIRED",
        });
    }
    if (user.VerifyAttempts >= MAX_ATTEMPTS) {
      return res
        .status(429)
        .json({
          message: "Too many attempts. Request a new code.",
          code: "TOO_MANY",
        });
    }

    if (hashCode(code) !== user.VerifyCodeHash) {
      await pool
        .request()
        .input("id", db.sql.Int, user.Id)
        .query(
          "UPDATE Users SET VerifyAttempts = VerifyAttempts + 1 WHERE Id = @id",
        );
      return res.status(400).json({ message: "Incorrect code", code: "WRONG" });
    }

    await pool
      .request()
      .input("id", db.sql.Int, user.Id)
      .query(
        `UPDATE Users
         SET IsVerified = 1, VerifyCodeHash = NULL, VerifyExpiresAt = NULL, VerifyAttempts = 0
         WHERE Id = @id`,
      );

    res.json({
      token: createToken(user),
      user: {
        id: user.Id,
        name: user.Name,
        email: user.Email,
        role: user.Role,
      },
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Server error" });
  }
});

// ارسال دوباره‌ی کد
router.post("/resend-code", async (req, res) => {
  try {
    const email = (req.body.email || "").trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    const pool = await db.poolPromise;
    const user = await findUserByEmail(pool, email);

    // برای امنیت، وجود یا نبود ایمیل رو لو نمی‌دیم
    if (!user || user.IsVerified) {
      return res.json({
        message: "If the account needs verification, a code was sent",
      });
    }

    if (
      user.VerifyLastSentAt &&
      Date.now() - new Date(user.VerifyLastSentAt).getTime() <
        RESEND_COOLDOWN_MS
    ) {
      return res
        .status(429)
        .json({ message: "Please wait a minute before requesting a new code" });
    }

    try {
      await issueCode(pool, user);
    } catch (mailErr) {
      console.log("Email sending failed:", mailErr.message);
      return res
        .status(502)
        .json({
          message: "Could not send verification email. Try again later.",
        });
    }

    res.json({ message: "If the account needs verification, a code was sent" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Server error" });
  }
});

// ورود
router.post("/login", async (req, res) => {
  try {
    const email = (req.body.email || "").trim().toLowerCase();
    const password = req.body.password || "";

    if (!email || !password) {
      return res
        .status(400)
        .json({ message: "Email and password are required" });
    }

    const pool = await db.poolPromise;
    const user = await findUserByEmail(pool, email);

    if (!user) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const isMatch = await bcrypt.compare(password, user.PasswordHash);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    if (!user.IsVerified) {
      return res
        .status(403)
        .json({ message: "Email not verified", code: "EMAIL_NOT_VERIFIED" });
    }

    res.json({
      token: createToken(user),
      user: {
        id: user.Id,
        name: user.Name,
        email: user.Email,
        role: user.Role,
      },
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Server error" });
  }
});

// اطلاعات کاربر فعلی
router.get("/me", requireAuth, async (req, res) => {
  try {
    const pool = await db.poolPromise;
    const result = await pool
      .request()
      .input("id", db.sql.Int, req.userId)
      .query("SELECT Id, Name, Email, Role FROM Users WHERE Id = @id");

    const user = result.recordset[0];
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    res.json({
      id: user.Id,
      name: user.Name,
      email: user.Email,
      role: user.Role,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
