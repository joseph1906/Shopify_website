/* global require, process, console */
require("dotenv").config();
require("dns").setDefaultResultOrder("ipv4first"); // fixes the slow/failed DNS lookups on some networks

const fs = require("fs");
const path = require("path");
const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const multer = require("multer");

const PORT = process.env.PORT || 4000;
const DATABASE_URL = process.env.DATABASE_URL;
const SECRET = process.env.JWT_SECRET || "";
const ADMIN_USER = String(process.env.ADMIN_USERNAME || "").trim().toLowerCase();
const ADMIN_PASS = String(process.env.ADMIN_PASSWORD || "");
const GOOGLE_CLIENT_ID = String(process.env.GOOGLE_CLIENT_ID || "").trim();

const problems = [];
if (!DATABASE_URL) problems.push("DATABASE_URL is missing.");
if (SECRET.length < 32) problems.push("JWT_SECRET must be at least 32 characters.");
if (!/^[a-z0-9_]{3,30}$/.test(ADMIN_USER)) problems.push("ADMIN_USERNAME must be 3–30 letters, numbers or _.");
if (ADMIN_PASS.length < 12) problems.push("ADMIN_PASSWORD must be at least 12 characters.");
if (problems.length) {
  console.error("Cannot start. Fix your .env file:\n - " + problems.join("\n - "));
  process.exit(1);
}

let googleClient = null;
if (GOOGLE_CLIENT_ID) {
  const { OAuth2Client } = require("google-auth-library");
  googleClient = new OAuth2Client(GOOGLE_CLIENT_ID);
} else {
  console.warn("Note: GOOGLE_CLIENT_ID is not set, so 'Continue with Google' is switched off.");
}

const TYPES = { 
  smartphones: "MOBILE", 
  computers: "COMPUTER", 
  wearables: "WEARABLE", 
  audio: "AUDIO", 
  gaming: "GAMING", 
  home: "APPLIANCE", 
  networking: "NETWORK" 
};
const SUBS = [
  "routers", 
  "mesh", 
  "switches", 
  "aps", 
  "modems", 
  "extenders"
];
const EXT = { 
  "image/png": 
  ".png", 
  "image/jpeg": 
  ".jpg", 
  "image/webp": 
  ".webp", 
  "image/gif": 
  ".gif" 
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const pool = new Pool({
  connectionString: DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 10000, 
  connectionTimeoutMillis: 20000, 
  keepAlive: true,
});

pool.on("error", (e) => console.warn("Database connection dropped, it will reconnect:", e.message));
process.on("unhandledRejection", (e) => console.error("Unhandled error:", e));

const query = async (text, params) => {
  try {
    return await pool.query(text, params);
  } catch (e) {

    if (/terminated|ECONNRESET|EPIPE|ETIMEDOUT|timeout/i.test(`${e.code || ""} ${e.message}`)) return pool.query(text, params);
    throw e;
  }
};

fs.mkdirSync("uploads", { recursive: true }); 
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) =>
    EXT[file.mimetype] ? 
  cb(null, true) : 
  cb(new Error("Only PNG, JPG, WEBP or GIF images are allowed")),
});

const sniff = (b) => {
  if (!b || b.length < 12) return null;
  if (b[0] === 0x89 && b.subarray(1, 4).toString() === "PNG") return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.subarray(0, 3).toString() === "GIF") return "image/gif";
  if (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") return "image/webp";
  return null;
};

async function saveImage(file) {
  const mime = sniff(file.buffer);
  if (!mime) return null;
  const { rows } = await query("INSERT INTO images (mime, data) VALUES ($1, $2) RETURNING id", 
    [mime, file.buffer]);
  return `/api/images/${rows[0].id}`;
}

const app = express();
app.disable("x-powered-by");
if (process.env.TRUST_PROXY) app.set("trust proxy", 1); 
const origin = process.env.CORS_ORIGIN;
if (!origin || origin === "*") {
  if (process.env.NODE_ENV === "production") console.warn("WARNING: set CORS_ORIGIN to your website address.");
}
app.use(cors({ origin: !origin || origin === "*" ? true : origin.split(",").map((s) => s.trim()) }));
app.use(express.json({ limit: "100kb" }));
app.use((req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  next();
});
app.use("/uploads", express.static("uploads", 
  { 
    index: false, 
    dotfiles: "deny" 
  }
));

const wrap = (fn) => (req, res) =>
  fn(req, res).catch((e) => {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  });

const hits = new Map();
const limiter = (max, windowMs) => (req, res, next) => {
  const now = Date.now();
  const key = `${req.path}|${req.ip}`;
  const rec = hits.get(key);
  if (!rec || now > rec.reset) {
    hits.set(key, { count: 1, reset: now + windowMs });
    return next();
  }
  if (++rec.count > max) {
    res.set("Retry-After", String(Math.ceil((rec.reset - now) / 1000)));
    return res.status(429).json({ error: "Too many attempts. Try again in a few minutes." });
  }
  next();
};
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of hits) if (now > v.reset) hits.delete(k);
}, 10 * 60 * 1000).unref();

const requireRole = (roles) => async (req, res, next) => {
  let payload;
  try {
    payload = jwt.verify((req.headers.authorization || "").replace(/^Bearer /, ""), SECRET, { algorithms: ["HS256"] });
  } catch {
    return res.status(401).json({ error: "Please log in again" });
  }
  try {
    const u = (await query("SELECT id, username, role FROM users WHERE id = $1", [payload.id])).rows[0];
    if (!u) return res.status(401).json({ error: "Please log in again" });
    if (!roles.includes(u.role)) return res.status(403).json({ error: "You are not allowed to do that" });
    req.user = u;
    next();
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
};

const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

const signIn = (user) => ({
  token: jwt.sign({ id: user.id }, SECRET, { algorithm: "HS256", expiresIn: "8h" }),
  user: { id: user.id, username: user.username, name: user.name || null, role: user.role },
});

const toProduct = (r) => ({
  id: r.id, 
  category: r.category, 
  sub: r.sub, 
  type: r.type, 
  sku: r.sku, 
  name: r.name, 
  specs: r.specs,
  price: Number(r.price), 
  badge: r.badge, 
  inStock: !!r.in_stock,
  connectivity: typeof r.connectivity === "string" ? 
  JSON.parse(r.connectivity) : r.connectivity || [],
  image: r.image,
});
const getProduct = async (id) => 
  (await query("SELECT * FROM products WHERE id = $1", [id])).rows[0];


app.post("/api/register", 
  limiter(10, 15 * 60 * 1000), 
  wrap(async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const name = String(req.body.name || "").trim().replace(/\s+/g, " ").slice(0, 60);
  
  const role = req.body.accountType === "seller" ? 
  "seller" : "customer";
  if (!name) return res.status(400).json({ error: "Please enter your name" });
  if (!EMAIL_RE.test(email) || email.length > 254) 
    return res.status(400).json({ error: "Please enter a valid email address" });
  if (password.length < 8 || password.length > 100) 
    return res.status(400).json({ error: "Password must be 8–100 characters" });
  try {
    await query("INSERT INTO users (username, name, password_hash, role) VALUES ($1, $2, $3, $4)", [email, name, await bcrypt.hash(password, 12), role]);
  } catch (e) {
    if (e.code === "23505") 
      return res.status(409).json({ error: "An account with that email already exists" });
    throw e;
  }
  res.status(201).json({ ok: true });
}));

app.post("/api/login", 
  limiter(10, 15 * 60 * 1000), 
  wrap(async (req, res) => {
  const id = String(req.body.email || req.body.username || "").trim().toLowerCase().slice(0, 254);
  const password = String(req.body.password || "").slice(0, 100);
  const user = (await query("SELECT * FROM users WHERE username = $1", [id])).rows[0];
  
  const ok = await bcrypt.compare(password, (user && user.password_hash) || DUMMY_HASH);
  if (!user || !user.password_hash || !ok) return res.status(401).json({ error: "Wrong email or password" });
  res.json(signIn(user));
}));

app.post("/api/auth/google", 
  limiter(20, 15 * 60 * 1000), 
  wrap(async (req, res) => {
  if (!googleClient) 
    return res.status(503).json({ error: "Google sign-in is not configured on the server" });
  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({ idToken: String(req.body.credential || ""), audience: GOOGLE_CLIENT_ID });
    payload = ticket.getPayload();
  } catch {
    return res.status(401).json({ error: "Google sign-in failed" });
  }
  if (!payload || !payload.email || !payload.email_verified) 
    return res.status(401).json({ error: "Your Google email is not verified" });
  const email = String(payload.email).toLowerCase();
  const gName = String(payload.name || payload.given_name || "").trim().slice(0, 60) || null;
  const wantRole = req.body.role === "seller" ? "seller" : "customer"; 
  let user = (await query("SELECT * FROM users WHERE username = $1", [email])).rows[0];
  if (!user) {
    user = (await query("INSERT INTO users (username, name, password_hash, role) VALUES ($1, $2, NULL, $3) RETURNING *", 
      [email, gName, wantRole])).rows[0];
  } else if (!user.name && gName) {
    user = (await query("UPDATE users SET name = $1 WHERE id = $2 RETURNING *", [gName, user.id])).rows[0];
  }
  if (user.role === "admin") 
    return res.status(403).json({ error: "This account cannot sign in with Google" });
  res.json(signIn(user));
}));

app.get("/api/images/:id", wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(404).end();
  const img = (await query("SELECT mime, data FROM images WHERE id = $1", [id])).rows[0];
  if (!img) return res.status(404).end();
  res.set({
    "Content-Type": img.mime,
    "Cache-Control": "public, max-age=31536000, immutable", 
    "Cross-Origin-Resource-Policy": "cross-origin",
  });
  res.send(img.data);
}));


app.get("/api/health", wrap(async (req, res) => {
  const { rows } = await query("SELECT COUNT(*)::int AS products FROM products");
  res.json({ ok: true, productsInDatabase: rows[0].products });
}));

app.get("/api/hidden", wrap(async (req, res) => {
  const { rows } = await query("SELECT id FROM hidden_products ORDER BY id");
  res.set("Cache-Control", "no-store");
  res.json(rows.map((r) => r.id));
}));

app.get("/api/products", wrap(async (req, res) => {
  const { rows } = await query("SELECT * FROM products ORDER BY id");
  res.set("Cache-Control", "no-store");
  res.json(rows.map(toProduct));
}));

app.post("/api/products", 
  requireRole(["seller", "admin"]), 
  upload.single("image"), 
  wrap(async (req, res) => {
  const { name, category } = req.body;
  const price = Number(req.body.price);
  if (!name || !TYPES[category] || !(price > 0 && price < 1e7)) return res.status(400).json({ error: "Name, category and a valid price are required" });
  if (!req.file) return res.status(400).json({ error: "A picture is required (PNG, JPG, WEBP or GIF, max 5 MB)" });
  const image = await saveImage(req.file);
  if (!image) return res.status(400).json({ error: "That file is not a valid PNG, JPG, WEBP or GIF image" });
  const sub = category === "networking" && SUBS.includes(req.body.sub) ? req.body.sub : null;
  const sku = `${category.slice(0, 2).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  const { rows } = await query(
    "INSERT INTO products (category, sub, type, sku, name, specs, price, badge, in_stock, connectivity, image, seller_id) VALUES ($1,$2,$3,$4,$5,$6,$7,'New Drop',TRUE,'[]',$8,$9) RETURNING *",
    [category, sub, TYPES[category], sku, String(name).slice(0, 120), String(req.body.specs || "").slice(0, 200), price, image, req.user.id]
  );
  res.status(201).json(toProduct(rows[0]));
}));

app.put("/api/products/:id", requireRole(["admin"]), upload.single("image"), wrap(async (req, res) => {
  const id = Number(req.params.id);
  let p;
  try { p = JSON.parse(req.body.product || "{}"); } catch { return res.status(400).json({ error: "Bad data" }); }
  const price = Number(p.price);
  if (!Number.isInteger(id) || id < 1 || !p.name || !(price > 0 && price < 1e7) || !TYPES[p.category]) {
    return res.status(400).json({ error: "Name, category and a valid price are required" });
  }
  let image = p.image || null;
  if (req.file) {
    image = await saveImage(req.file);
    if (!image) return res.status(400).json({ error: "That file is not a valid PNG, JPG, WEBP or GIF image" });
  }
  if (image && !/^(\/uploads\/[\w.-]+|\/api\/images\/\d+|https?:\/\/[^\s"'<>]+)$/.test(image)) {
    return res.status(400).json({ error: "Bad image address" });
  }
  const sub = p.category === "networking" && SUBS.includes(p.sub) ? p.sub : null;
  await query(
    `INSERT INTO products (id, category, sub, type, sku, name, specs, price, badge, in_stock, connectivity, image)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
     ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, specs = EXCLUDED.specs, price = EXCLUDED.price,
       badge = EXCLUDED.badge, in_stock = EXCLUDED.in_stock, image = EXCLUDED.image`,
    [
      id, 
      p.category, 
      sub, TYPES[p.category], 
      String(p.sku || `PR-${id}`).slice(0, 30), 
      String(p.name).slice(0, 120), 
      String(p.specs || "").slice(0, 200),
     price, 
     String(p.badge || "In Stock").slice(0, 30), 
     p.inStock !== false, 
     JSON.stringify(Array.isArray(p.connectivity) ? p.connectivity.slice(0, 10) : []), 
     image
    ]
  );
  res.json(toProduct(await getProduct(id)));
}));

app.delete("/api/products/:id", requireRole(["admin"]), wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) 
    return res.status(400).json({ error: "Bad product id" });
  const old = await getProduct(id);
  await query("DELETE FROM products WHERE id = $1", [id]);
  if (id < 1000) await query("INSERT INTO hidden_products (id) VALUES ($1) ON CONFLICT DO NOTHING", [id]);

  const m = old && /^\/api\/images\/(\d+)$/.exec(old.image || "");
  if (m) await query("DELETE FROM images WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM products WHERE image = $2)", [Number(m[1]), old.image]);
  res.json({ ok: true, id });
}));

app.get("/api/content", wrap(async (req, res) => {
  const { rows } = await query("SELECT k, v FROM site_content");
  const c = Object.fromEntries(rows.map((r) => [r.k, r.v]));
  res.json({ title: c.title || "", banner: c.banner || "" });
}));

app.put("/api/content", 
  requireRole(["admin"]), 
  wrap(async (req, res) => {
  const title = String(req.body.title || "").slice(0, 120);
  const banner = String(req.body.banner || "").slice(0, 300);
  for (const [k, v] of [["title", title], ["banner", banner]]) {
    await query("INSERT INTO site_content (k, v) VALUES ($1, $2) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v", [k, v]);
  }
  res.json({ title, banner });
}));

app.use((req, res) => res.status(404).json({ error: "Not found" }));
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: err.code === "LIMIT_FILE_SIZE" ? "Picture is too large (max 5 MB)" : "Upload error" });
  }
  if (err && /images are allowed/.test(err.message || "")) 
    return res.status(400).json({ error: err.message });
  if (err && err.type === "entity.parse.failed") 
    return res.status(400).json({ error: "Bad request" });
  console.error(err);
  res.status(500).json({ error: "Server error" });
});

async function ensureSchema() {
  await query(`CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT,
    role TEXT NOT NULL DEFAULT 'seller'
  )`);

  await query("ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL");
  await query("ALTER TABLE users ADD COLUMN IF NOT EXISTS name TEXT");
  await query("ALTER TABLE users ALTER COLUMN role SET DEFAULT 'customer'");
  await query(`CREATE TABLE IF NOT EXISTS products (
    id INTEGER GENERATED BY DEFAULT AS IDENTITY (START WITH 1000) PRIMARY KEY,
    category TEXT NOT NULL, sub TEXT, type TEXT, sku TEXT, name TEXT NOT NULL, specs TEXT,
    price NUMERIC(10,2) NOT NULL, badge TEXT DEFAULT 'In Stock', in_stock BOOLEAN DEFAULT TRUE,
    connectivity JSONB DEFAULT '[]', image TEXT, seller_id INTEGER REFERENCES users(id)
  )`);
  await query("CREATE TABLE IF NOT EXISTS site_content (k TEXT PRIMARY KEY, v TEXT)");
  await query("CREATE TABLE IF NOT EXISTS images (id SERIAL PRIMARY KEY, mime TEXT NOT NULL, data BYTEA NOT NULL)");
  await query("CREATE TABLE IF NOT EXISTS hidden_products (id INTEGER PRIMARY KEY)");

  try {
    await query("SELECT setval(pg_get_serial_sequence('products','id'), GREATEST(1000, (SELECT COALESCE(MAX(id), 0) + 1 FROM products)), false)");
    await query("UPDATE products SET id = nextval(pg_get_serial_sequence('products','id')) WHERE seller_id IS NOT NULL AND id < 1000");
  } catch (e) {
    console.warn("Note: could not adjust product ids automatically:", e.message);
  }
}

async function moveOldUploads() {
  try {
    const { rows } = await query("SELECT id, image FROM products WHERE image LIKE '/uploads/%'");
    for (const r of rows) {
      try {
        const buf = fs.readFileSync(path.join("uploads", path.basename(r.image)));
        const mime = sniff(buf);
        if (!mime) continue;
        const img = await query("INSERT INTO images (mime, data) VALUES ($1, $2) RETURNING id", [mime, buf]);
        await query("UPDATE products SET image = $1 WHERE id = $2", [`/api/images/${img.rows[0].id}`, r.id]);
      } catch {
      }
    }
  } catch (e) {
    console.warn("Note: could not move old pictures:", e.message);
  }
}

async function syncAdmin() {
  const hash = await bcrypt.hash(ADMIN_PASS, 12);
  await query(
    `INSERT INTO users (username, password_hash, role) VALUES ($1, $2, 'admin')
     ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = 'admin'`,
    [ADMIN_USER, hash]
  );
  await query("UPDATE products SET seller_id = NULL WHERE seller_id IN (SELECT id FROM users WHERE role = 'admin' AND username <> $1)", [ADMIN_USER]);
  await query("DELETE FROM users WHERE role = 'admin' AND username <> $1", [ADMIN_USER]);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  for (let attempt = 1; ; attempt++) {
    try {
      await ensureSchema();
      await syncAdmin();
      await moveOldUploads();
      break;
    } catch (e) {
      if (attempt >= 6) throw e;
      console.warn(`Database not reachable (${e.code || e.message}). Retrying in 3s… (${attempt}/6)`);
      await sleep(3000);
    }
  }
  app.listen(PORT, () => console.log(`Circuit API running on http://localhost:${PORT}`));
})().catch((e) => {
  console.error("Could not start:", e.message);
  process.exit(1);
});