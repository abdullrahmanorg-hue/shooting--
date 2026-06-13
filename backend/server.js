require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");
const path = require("path");
const fs = require("fs");
const multer = require("multer");

const app = express();
const PORT = process.env.PORT || 5000;

// ── 1. إعداد المجلدات ──────────────────────────────────────────────────────
const uploadsDir = path.join(__dirname, "uploads");
const heroUploadsDir = path.join(__dirname, "uploads", "hero");

[uploadsDir, heroUploadsDir].forEach((dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// ── 2. Middleware ───────────────────────────────────────────────────────────
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use(express.json());
app.use(cookieParser());

const allowedOrigins = [
  process.env.FRONTEND_URL,
  "http://localhost:5000",
  "http://localhost:5173",
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        origin.endsWith(".vercel.app")
      ) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  }),
);

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  maxAge: 24 * 60 * 60 * 1000,
};

// ── 3. MongoDB ──────────────────────────────────────────────────────────────
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("Connected to MongoDB Atlas");
    ensureAdminUser();
  })
  .catch((err) => console.error("MongoDB Connection Error:", err));

// ── 4. Models ───────────────────────────────────────────────────────────────
const User = mongoose.model(
  "User",
  new mongoose.Schema(
    {
      name: { type: String, required: true },
      email: { type: String, required: true, unique: true, lowercase: true },
      password: { type: String, required: true, select: false },
      role: { type: String, enum: ["admin", "user"], default: "user" },
    },
    { timestamps: true },
  ),
);

const Product = mongoose.model(
  "Product",
  new mongoose.Schema(
    {
      id: String,
      category: String,
      img: String,
      title: String,
      availability: { type: Boolean, default: true },
    },
    { timestamps: true },
  ),
);

const Customer = mongoose.model(
  "Customer",
  new mongoose.Schema(
    {
      name: String,
      shopName: String,
      address: String,
      phone: String,
      email: String,
    },
    { timestamps: true },
  ),
);

const Notification = mongoose.model(
  "Notification",
  new mongoose.Schema(
    {
      type: String,
      title: String,
      message: String,
      read: { type: Boolean, default: false },
      customerId: { type: mongoose.Schema.Types.ObjectId, ref: "Customer" },
    },
    { timestamps: true },
  ),
);

const HeroConfig = mongoose.model(
  "HeroConfig",
  new mongoose.Schema(
    {
      marquee: {
        type: String,
        default: "✨ Discover Your Style — Shine Like a Shooting Star",
      },
      title: String,
      slides: [{ image: String, alt: String }],
    },
    { timestamps: true },
  ),
);

// ── 5. Auth Helpers ─────────────────────────────────────────────────────────
async function ensureAdminUser() {
  const email = (process.env.ADMIN_EMAIL || "shehap@gmail.com").toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "shehap011*123";
  const existing = await User.findOne({ email });
  if (!existing) {
    const hashed = await bcrypt.hash(password, 10);
    await User.create({
      name: "Admin",
      email,
      password: hashed,
      role: "admin",
    });
    console.log("Admin account ensured.");
  }
}

const requireAuth = (req, res, next) => {
  const token = req.cookies.token || req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ message: "Not authenticated" });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: "Invalid or expired token" });
  }
};

const requireAdmin = (req, res, next) => {
  if (req.user?.role !== "admin")
    return res.status(403).json({ message: "Access denied: Admins only" });
  next();
};

// ── 6. Multer ────────────────────────────────────────────────────────────────
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadsDir),
    filename: (req, file, cb) =>
      cb(null, Date.now() + path.extname(file.originalname)),
  }),
});

const heroUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, heroUploadsDir),
    filename: (req, file, cb) =>
      cb(
        null,
        "hero-" +
          Date.now() +
          "-" +
          Math.random().toString(36).slice(2) +
          path.extname(file.originalname),
      ),
  }),
});

// ── 7. Auth Routes ──────────────────────────────────────────────────────────
app.post("/api/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const normalizedEmail = email.toLowerCase().trim();
    if (await User.findOne({ email: normalizedEmail }))
      return res.status(409).json({ message: "Email already registered" });

    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email: normalizedEmail,
      password: hashed,
    });
    const token = jwt.sign(
      { userId: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "1d" },
    );

    res.cookie("token", token, cookieOptions);
    res.status(201).json({ message: "Registered successfully" });
  } catch {
    res.status(500).json({ message: "Server error" });
  }
});

app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({
      email: email.toLowerCase().trim(),
    }).select("+password");
    if (!user || !(await bcrypt.compare(password, user.password)))
      return res.status(401).json({ message: "Invalid email or password" });

    const token = jwt.sign(
      { userId: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "1d" },
    );
    res.cookie("token", token, cookieOptions);
    res.json({
      message: "Login successful",
      role: user.role,
      name: user.name,
      token,
    });
  } catch {
    res.status(500).json({ message: "Server error" });
  }
});

app.post("/api/logout", (req, res) => {
  res.clearCookie("token", { ...cookieOptions, maxAge: 0 });
  res.json({ message: "Logged out" });
});

// ✅ FIX: كان بيرجع id بدون user wrapper — اتصلح
app.get("/api/me", requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch {
    res.status(500).json({ message: "Server error" });
  }
});

// ── 8. Hero Routes ───────────────────────────────────────────────────────────
app.get("/api/hero", async (req, res) => {
  try {
    const config = (await HeroConfig.findOne()) || {
      title: "",
      marquee: "",
      slides: [],
    };
    res.json(config);
  } catch {
    res.status(500).json({ message: "Error fetching hero config" });
  }
});

// ✅ FIX: الـ loop كان بيفشل لو في slide جديدة — اتصلح بـ slideCount صريح
app.put(
  "/api/hero",
  requireAuth,
  requireAdmin,
  heroUpload.any(),
  async (req, res) => {
    try {
      let config = (await HeroConfig.findOne()) || new HeroConfig();

      if (req.body.title !== undefined) config.title = req.body.title;
      if (req.body.marquee !== undefined) config.marquee = req.body.marquee;

      // ✅ استخدام slideCount بدل while loop — أضمن وأوضح
      const slideCount = parseInt(req.body.slideCount, 10);

      if (!isNaN(slideCount)) {
        const updatedSlides = [];

        for (let i = 0; i < slideCount; i++) {
          const file = (req.files || []).find(
            (f) => f.fieldname === `image${i}`,
          );
          const existingImage = config.slides?.[i]?.image || "";

          let imagePath = existingImage;

          if (req.body[`clearImage${i}`] === "1") {
            // حذف الصورة القديمة من الديسك لو موجودة
            if (existingImage && existingImage.startsWith("/uploads/")) {
              const oldPath = path.join(__dirname, existingImage);
              if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
            }
            imagePath = "";
          } else if (file) {
            // حذف الصورة القديمة وحط الجديدة
            if (existingImage && existingImage.startsWith("/uploads/")) {
              const oldPath = path.join(__dirname, existingImage);
              if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
            }
            imagePath = `/uploads/hero/${file.filename}`;
          }

          updatedSlides.push({
            image: imagePath,
            alt: req.body[`alt${i}`] ?? "",
          });
        }

        config.slides = updatedSlides;
      }

      await config.save();
      res.json({ message: "Hero section updated successfully", config });
    } catch (err) {
      console.error("Hero update error:", err);
      res.status(500).json({ message: "Failed to save hero changes" });
    }
  },
);

// ── 9. Product Routes ────────────────────────────────────────────────────────
app.get("/api/products", async (req, res) => {
  try {
    res.json(await Product.find().sort({ createdAt: -1 }));
  } catch {
    res.status(500).json({ message: "Error fetching products" });
  }
});

app.post(
  "/api/products",
  requireAuth,
  requireAdmin,
  upload.single("image"),
  async (req, res) => {
    try {
      const product = await Product.create({
        ...req.body,
        availability: req.body.availability !== "false",
        img: req.file ? `/uploads/${req.file.filename}` : "",
      });
      res.status(201).json(product);
    } catch {
      res.status(500).json({ message: "Error creating product" });
    }
  },
);

app.put(
  "/api/products/:id",
  requireAuth,
  requireAdmin,
  upload.single("image"),
  async (req, res) => {
    try {
      const updateData = {
        ...req.body,
        availability: req.body.availability !== "false",
      };
      if (req.file) updateData.img = `/uploads/${req.file.filename}`;
      await Product.findByIdAndUpdate(req.params.id, updateData);
      res.json({ message: "Product updated successfully" });
    } catch {
      res.status(500).json({ message: "Error updating product" });
    }
  },
);

app.delete("/api/products/:id", requireAuth, requireAdmin, async (req, res) => {
  try {
    await Product.findByIdAndDelete(req.params.id);
    res.json({ message: "Product deleted successfully" });
  } catch {
    res.status(500).json({ message: "Error deleting product" });
  }
});

// ── 10. Customer & Notification Routes ───────────────────────────────────────
app.get("/api/customers", requireAuth, requireAdmin, async (req, res) => {
  try {
    res.json(await Customer.find().sort({ createdAt: -1 }));
  } catch {
    res.status(500).json({ message: "Error fetching customers" });
  }
});

app.post("/api/customers", async (req, res) => {
  try {
    const customer = await Customer.create(req.body);
    await Notification.create({
      type: "customer_created",
      title: "New Contact Request",
      message: `${customer.name} from ${customer.shopName} sent a request.`,
      customerId: customer._id,
    });
    res.status(201).json(customer);
  } catch {
    res.status(500).json({ message: "Error saving customer request" });
  }
});

app.get("/api/notifications", requireAuth, requireAdmin, async (req, res) => {
  try {
    res.json(await Notification.find().sort({ createdAt: -1 }));
  } catch {
    res.status(500).json({ message: "Error fetching notifications" });
  }
});

// ✅ FIX: كان /api/notifications/:id بدون /read — اتصلح بإن الاتنين يشتغلوا
app.put(
  "/api/notifications/:id",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    try {
      await Notification.findByIdAndUpdate(req.params.id, { read: true });
      res.json({ message: "Notification marked as read" });
    } catch {
      res.status(500).json({ message: "Error updating notification" });
    }
  },
);

app.put(
  "/api/notifications/:id/read",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    try {
      await Notification.findByIdAndUpdate(req.params.id, { read: true });
      res.json({ message: "Notification marked as read" });
    } catch {
      res.status(500).json({ message: "Error updating notification" });
    }
  },
);

app.delete(
  "/api/notifications/:id",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    try {
      await Notification.findByIdAndDelete(req.params.id);
      res.json({ message: "Notification deleted" });
    } catch {
      res.status(500).json({ message: "Error deleting notification" });
    }
  },
);

// ── 11. Admin Stats ───────────────────────────────────────────────────────────
app.get("/api/admin/stats", requireAuth, requireAdmin, async (req, res) => {
  try {
    const [pCount, cCount, categories] = await Promise.all([
      Product.countDocuments(),
      Customer.countDocuments(),
      Product.distinct("category"),
    ]);
    res.json({
      products: pCount,
      customers: cCount,
      categories: categories.length,
    });
  } catch {
    res.status(500).json({ message: "Error fetching stats" });
  }
});

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
