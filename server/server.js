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

/* ---------- Config (everything secret comes from .env) ---------- */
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

// "Continue with Google" is optional: it only turns on when GOOGLE_CLIENT_ID is set in .env
let googleClient = null;
if (GOOGLE_CLIENT_ID) {
  const { OAuth2Client } = require("google-auth-library");
  googleClient = new OAuth2Client(GOOGLE_CLIENT_ID);
} else {
  console.warn("Note: GOOGLE_CLIENT_ID is not set, so 'Continue with Google' is switched off.");
}

const TYPES = { smartphones: "MOBILE", computers: "COMPUTER", wearables: "WEARABLE", audio: "AUDIO", gaming: "GAMING", home: "APPLIANCE", networking: "NETWORK" };
const SUBS = ["routers", "mesh", "switches", "aps", "modems", "extenders"];
const EXT = { "image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp", "image/gif": ".gif" };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* ---------- Email (order notifications) ---------- */
// Orders for products that have no email of their own (the built-in products, older products) go to this address.
const DEFAULT_ORDER_EMAIL = String(process.env.DEFAULT_ORDER_EMAIL || "josephsajsawasawa@gmail.com").trim().toLowerCase();
let mailer = null;
if (process.env.SMTP_USER && process.env.SMTP_PASS) {
  const nodemailer = require("nodemailer");
  const port = Number(process.env.SMTP_PORT || 465);
  mailer = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
} else {
  console.warn("Note: SMTP_USER / SMTP_PASS are not set, so order emails are switched off (orders are still saved).");
}
const MAIL_FROM = process.env.MAIL_FROM || `Circuit <${process.env.SMTP_USER || "no-reply@localhost"}>`;
const money = (n) => `$${Number(n).toFixed(2)}`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

async function sendMail(to, subject, { title, intro, lines, totals, delivery, footer }) {
  if (!mailer || !to) return;
  try {
    const text = [
      title, "", intro, "",
      ...lines.map((l) => `${l.name} x ${l.qty}   ${money(l.price * l.qty)}`), "",
      ...totals, "",
      "Delivery address:", `${delivery.name}, ${delivery.phone}`, `${delivery.address}, ${delivery.city}`,
      delivery.note ? `Note: ${delivery.note}` : "", "", footer,
    ].join("\n");
    const rows = lines
      .map((l) => `<tr><td style="padding:6px 0;border-bottom:1px solid #eee">${esc(l.name)} × ${l.qty}</td><td style="padding:6px 0;border-bottom:1px solid #eee;text-align:right">${money(l.price * l.qty)}</td></tr>`)
      .join("");
    const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#111;line-height:1.5">
      <h2>${esc(title)}</h2><p>${esc(intro)}</p>
      <table style="width:100%;border-collapse:collapse">${rows}</table>
      <p><strong>${totals.map(esc).join("<br>")}</strong></p>
      <h3>Delivery address</h3>
      <p>${esc(delivery.name)} · ${esc(delivery.phone)}<br>${esc(delivery.address)}, ${esc(delivery.city)}${delivery.note ? `<br>Note: ${esc(delivery.note)}` : ""}</p>
      <p style="color:#555">${esc(footer)}</p></div>`;
    await mailer.sendMail({ from: MAIL_FROM, to, subject, text, html });
    console.log(`Email sent to ${to}: ${subject}`);
  } catch (e) {
    console.error(`Could not send email to ${to}:`, e.message);
  }
}

// After an order is placed: one email to each seller (or the default address) and one to the customer
function notifyOrder({ order, lines, delivery, customerEmail }) {
  const byRecipient = new Map();
  for (const l of lines) byRecipient.set(l.email, [...(byRecipient.get(l.email) || []), l]);
  for (const [to, items] of byRecipient) {
    const sum = items.reduce((s, l) => s + l.price * l.qty, 0);
    sendMail(to, `New order ${order.number}: deliver to ${delivery.city}`, {
      title: `New order ${order.number}`,
      intro: "A customer has ordered the products below. Payment is cash on delivery, so please collect the amount when you deliver.",
      lines: items,
      totals: [`Amount to collect in cash: ${money(sum)}`],
      delivery,
      footer: "Please deliver to the address above. The admin marks the order as delivered afterwards.",
    });
  }
  if (EMAIL_RE.test(customerEmail || "")) {
    sendMail(customerEmail, `Order ${order.number} confirmed: cash on delivery`, {
      title: `Thank you, ${delivery.name.split(" ")[0]}!`,
      intro: `Your order ${order.number} is confirmed. Payment method: cash on delivery. It will be delivered to the address below.`,
      lines,
      totals: [`Subtotal: ${money(order.subtotal)}`, `Shipping: ${order.shipping ? money(order.shipping) : "Free"}`, `Total to pay on delivery: ${money(order.total)}`],
      delivery,
      footer: "Please keep the exact cash amount ready when your order arrives.",
    });
  }
}

// When the admin marks an order as delivered, the customer gets a "payment received" email
function notifyDelivered(order) {
  if (!EMAIL_RE.test(order.customer.email || "")) return;
  sendMail(order.customer.email, `Order ${order.number} delivered: payment received`, {
    title: "Your order has been delivered",
    intro: `Your order ${order.number} was delivered at the address below and your cash payment of ${money(order.total)} was received. Thank you for shopping with us!`,
    lines: order.items,
    totals: [`Paid in cash: ${money(order.total)}`],
    delivery: { name: order.name, phone: order.phone, address: order.address, city: order.city, note: "" },
    footer: "If anything is wrong with your order, please contact us.",
  });
}

/* ---------- Database connection (built for Neon, which sleeps when idle) ---------- */
const pool = new Pool({
  connectionString: DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 10000, // close idle connections ourselves, before Neon does
  connectionTimeoutMillis: 20000, // give a sleeping Neon database time to wake up
  keepAlive: true,
});
// Neon drops connections when the database sleeps. Without this handler the error crashed the whole
// server, and every product added by sellers looked like it had disappeared.
pool.on("error", (e) => console.warn("Database connection dropped, it will reconnect:", e.message));
process.on("unhandledRejection", (e) => console.error("Unhandled error:", e));

const query = async (text, params) => {
  try {
    return await pool.query(text, params);
  } catch (e) {
    // a connection that Neon closed while it slept: try once more on a fresh connection
    if (/terminated|ECONNRESET|EPIPE|ETIMEDOUT|timeout/i.test(`${e.code || ""} ${e.message}`)) return pool.query(text, params);
    throw e;
  }
};

/* ---------- Pictures: stored inside the database so they never disappear ---------- */
fs.mkdirSync("uploads", { recursive: true }); // old pictures from earlier versions are still served from here
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) =>
    EXT[file.mimetype] ? cb(null, true) : cb(new Error("Only PNG, JPG, WEBP or GIF images are allowed")),
});

// Checks the real file contents (not just the name the browser sent)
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
  const { rows } = await query("INSERT INTO images (mime, data) VALUES ($1, $2) RETURNING id", [mime, file.buffer]);
  return `/api/images/${rows[0].id}`;
}

/* ---------- App ---------- */
const app = express();
app.disable("x-powered-by");
if (process.env.TRUST_PROXY) app.set("trust proxy", 1); // set TRUST_PROXY=1 when hosted behind a proxy (Render, Railway…)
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
app.use("/uploads", express.static("uploads", { index: false, dotfiles: "deny" }));

const wrap = (fn) => (req, res) =>
  fn(req, res).catch((e) => {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  });

/* ---------- Simple login limiter (10 tries / 15 min per IP) ---------- */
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

/* ---------- Auth ---------- */
// The role is read from the database on every request, so a deleted or changed account loses access immediately.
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

// Used to make "unknown user" take as long as "wrong password" (stops account guessing by timing)
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

const signIn = (user) => ({
  token: jwt.sign({ id: user.id }, SECRET, { algorithm: "HS256", expiresIn: "8h" }),
  user: { id: user.id, username: user.username, name: user.name || null, role: user.role },
});

const toProduct = (r) => ({
  id: r.id, category: r.category, sub: r.sub, type: r.type, sku: r.sku, name: r.name, specs: r.specs,
  price: Number(r.price), badge: r.badge, inStock: !!r.in_stock,
  connectivity: typeof r.connectivity === "string" ? JSON.parse(r.connectivity) : r.connectivity || [],
  image: r.image,
});
const getProduct = async (id) => (await query("SELECT * FROM products WHERE id = $1", [id])).rows[0];

// Sign-up with email + password. The email is stored in the "username" column.
app.post("/api/register", limiter(10, 15 * 60 * 1000), wrap(async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const name = String(req.body.name || "").trim().replace(/\s+/g, " ").slice(0, 60);
  // people choose "customer" or "seller" when they sign up; only sellers (and the admin) can add products
  const role = req.body.accountType === "seller" ? "seller" : "customer";
  if (!name) return res.status(400).json({ error: "Please enter your name" });
  if (!EMAIL_RE.test(email) || email.length > 254) return res.status(400).json({ error: "Please enter a valid email address" });
  if (password.length < 8 || password.length > 100) return res.status(400).json({ error: "Password must be 8–100 characters" });
  try {
    // admin accounts can never be created from the website
    await query("INSERT INTO users (username, name, password_hash, role) VALUES ($1, $2, $3, $4)", [email, name, await bcrypt.hash(password, 12), role]);
  } catch (e) {
    if (e.code === "23505") return res.status(409).json({ error: "An account with that email already exists" });
    throw e;
  }
  res.status(201).json({ ok: true });
}));

// Email (or the admin username from .env) + password
app.post("/api/login", limiter(10, 15 * 60 * 1000), wrap(async (req, res) => {
  const id = String(req.body.email || req.body.username || "").trim().toLowerCase().slice(0, 254);
  const password = String(req.body.password || "").slice(0, 100);
  const user = (await query("SELECT * FROM users WHERE username = $1", [id])).rows[0];
  // Google-only accounts have no password, so they can never pass this check
  const ok = await bcrypt.compare(password, (user && user.password_hash) || DUMMY_HASH);
  if (!user || !user.password_hash || !ok) return res.status(401).json({ error: "Wrong email or password" });
  res.json(signIn(user));
}));

// "Continue with Google": verify Google's ID token on the server, then find or create the account
app.post("/api/auth/google", limiter(20, 15 * 60 * 1000), wrap(async (req, res) => {
  if (!googleClient) return res.status(503).json({ error: "Google sign-in is not configured on the server" });
  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({ idToken: String(req.body.credential || ""), audience: GOOGLE_CLIENT_ID });
    payload = ticket.getPayload();
  } catch {
    return res.status(401).json({ error: "Google sign-in failed" });
  }
  if (!payload || !payload.email || !payload.email_verified) return res.status(401).json({ error: "Your Google email is not verified" });
  const email = String(payload.email).toLowerCase();
  const gName = String(payload.name || payload.given_name || "").trim().slice(0, 60) || null;
  const wantRole = req.body.role === "seller" ? "seller" : "customer"; // only used when the account is brand new
  let user = (await query("SELECT * FROM users WHERE username = $1", [email])).rows[0];
  if (!user) {
    user = (await query("INSERT INTO users (username, name, password_hash, role) VALUES ($1, $2, NULL, $3) RETURNING *", [email, gName, wantRole])).rows[0];
  } else if (!user.name && gName) {
    user = (await query("UPDATE users SET name = $1 WHERE id = $2 RETURNING *", [gName, user.id])).rows[0];
  }
  if (user.role === "admin") return res.status(403).json({ error: "This account cannot sign in with Google" });
  res.json(signIn(user));
}));

/* ---------- Pictures ---------- */
app.get("/api/images/:id", wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(404).end();
  const img = (await query("SELECT mime, data FROM images WHERE id = $1", [id])).rows[0];
  if (!img) return res.status(404).end();
  res.set({
    "Content-Type": img.mime,
    "Cache-Control": "public, max-age=31536000, immutable", // a picture never changes once saved
    "Cross-Origin-Resource-Policy": "cross-origin",
  });
  res.send(img.data);
}));

/* ---------- Products ---------- */
// Open http://localhost:4000/api/health to check that the server and database work and how many products are saved
app.get("/api/health", wrap(async (req, res) => {
  const { rows } = await query("SELECT COUNT(*)::int AS products FROM products");
  res.json({ ok: true, productsInDatabase: rows[0].products });
}));

// The ids of built-in products (1-40) that the admin has deleted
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

// Seller (or admin): add a product with a picture
app.post("/api/products", requireRole(["seller", "admin"]), upload.single("image"), wrap(async (req, res) => {
  const { name, category } = req.body;
  const price = Number(req.body.price);
  if (!name || !TYPES[category] || !(price > 0 && price < 1e7)) return res.status(400).json({ error: "Name, category and a valid price are required" });
  const contactEmail = String(req.body.contactEmail || "").trim().toLowerCase().slice(0, 254);
  if (!EMAIL_RE.test(contactEmail)) return res.status(400).json({ error: "Please enter the email address that should receive orders for this product" });
  if (!req.file) return res.status(400).json({ error: "A picture is required (PNG, JPG, WEBP or GIF, max 5 MB)" });
  const image = await saveImage(req.file);
  if (!image) return res.status(400).json({ error: "That file is not a valid PNG, JPG, WEBP or GIF image" });
  const sub = category === "networking" && SUBS.includes(req.body.sub) ? req.body.sub : null;
  const sku = `${category.slice(0, 2).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  const { rows } = await query(
    "INSERT INTO products (category, sub, type, sku, name, specs, price, badge, in_stock, connectivity, image, seller_id, contact_email) VALUES ($1,$2,$3,$4,$5,$6,$7,'New Drop',TRUE,'[]',$8,$9,$10) RETURNING *",
    [category, sub, TYPES[category], sku, String(name).slice(0, 120), String(req.body.specs || "").slice(0, 200), price, image, req.user.id, contactEmail]
  );
  res.status(201).json(toProduct(rows[0]));
}));

// Admin: change name, price or picture of ANY item (built-in items are saved to the database on first edit)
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
    [id, p.category, sub, TYPES[p.category], String(p.sku || `PR-${id}`).slice(0, 30), String(p.name).slice(0, 120), String(p.specs || "").slice(0, 200),
     price, String(p.badge || "In Stock").slice(0, 30), p.inStock !== false, JSON.stringify(Array.isArray(p.connectivity) ? p.connectivity.slice(0, 10) : []), image]
  );
  res.json(toProduct(await getProduct(id)));
}));

/* ---------- Orders (purchase process) ---------- */
const ORDER_STATUSES = ["placed", "confirmed", "shipped", "delivered", "cancelled"];
const FREE_SHIPPING_FROM = 99; // keep in step with the website: free express shipping over $99
const SHIPPING_FEE = 9.99;
const r2 = (n) => Math.round(n * 100) / 100;

const ORDER_SQL = `SELECT o.*, u.username AS customer_email, u.name AS customer_name,
  COALESCE(json_agg(json_build_object('name', i.name, 'sku', i.sku, 'price', i.price, 'qty', i.qty) ORDER BY i.id)
    FILTER (WHERE i.id IS NOT NULL), '[]'::json) AS items
  FROM orders o LEFT JOIN users u ON u.id = o.user_id LEFT JOIN order_items i ON i.order_id = o.id`;
const toOrder = (r) => ({
  id: r.id, number: `CR-${String(r.id).padStart(5, "0")}`, status: r.status,
  subtotal: Number(r.subtotal), shipping: Number(r.shipping), total: Number(r.total), payment: r.payment,
  name: r.name, phone: r.phone, address: r.address, city: r.city, note: r.note || "", createdAt: r.created_at,
  items: r.items || [], customer: { email: r.customer_email || "", name: r.customer_name || "" },
});

// Any logged-in person can place an order. Prices come from the database; built-in products (ids 1-40)
// are not in the database until the admin edits them, so for those the price sent by the page is used.
app.post("/api/orders", requireRole(["customer", "seller", "admin"]), limiter(30, 15 * 60 * 1000), wrap(async (req, res) => {
  const clean = (v, n) => String(v || "").trim().replace(/\s+/g, " ").slice(0, n);
  const d = req.body.delivery || {};
  const delivery = { name: clean(d.name, 80), phone: clean(d.phone, 30), address: clean(d.address, 200), city: clean(d.city, 60), note: clean(d.note, 300) };
  if (!delivery.name || !/^[+\d][\d\s()-]{6,}$/.test(delivery.phone) || !delivery.address || !delivery.city) {
    return res.status(400).json({ error: "Please fill in your name, phone number, address and city" });
  }
  if (!["cash"].includes(req.body.payment)) return res.status(400).json({ error: "Please choose how you will pay" });
  const raw = Array.isArray(req.body.items) ? req.body.items.slice(0, 50) : [];
  if (!raw.length) return res.status(400).json({ error: "Your bag is empty" });

  const ids = [...new Set(raw.map((i) => Number(i.id)).filter(Number.isInteger))];
  const known = new Map((await query("SELECT id, name, sku, price, contact_email FROM products WHERE id = ANY($1::int[])", [ids])).rows.map((r) => [r.id, r]));
  const hidden = new Set((await query("SELECT id FROM hidden_products WHERE id = ANY($1::int[])", [ids])).rows.map((r) => r.id));
  const lines = [];
  for (const i of raw) {
    const id = Number(i.id);
    const qty = Math.floor(Number(i.qty));
    if (!Number.isInteger(id) || !(qty >= 1 && qty <= 20)) return res.status(400).json({ error: "One of the items in your bag is not valid" });
    if (hidden.has(id)) return res.status(400).json({ error: "A product in your bag is no longer available" });
    const k = known.get(id);
    let line;
    if (k) line = { id, name: k.name, sku: k.sku, price: Number(k.price), qty, email: k.contact_email || DEFAULT_ORDER_EMAIL };
    else if (id < 1000) line = { id, name: clean(i.name, 120), sku: clean(i.sku, 30), price: Number(i.price), qty, email: DEFAULT_ORDER_EMAIL };
    else return res.status(400).json({ error: "A product in your bag no longer exists" });
    if (!line.name || !(line.price > 0 && line.price < 1e6)) return res.status(400).json({ error: "One of the items in your bag is not valid" });
    lines.push(line);
  }
  const subtotal = r2(lines.reduce((s, l) => s + l.price * l.qty, 0));
  const shipping = subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING_FEE;
  const total = r2(subtotal + shipping);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const o = (await client.query(
      `INSERT INTO orders (user_id, subtotal, shipping, total, payment, name, phone, address, city, note)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [req.user.id, subtotal, shipping, total, req.body.payment, delivery.name, delivery.phone, delivery.address, delivery.city, delivery.note]
    )).rows[0];
    for (const l of lines) {
      await client.query("INSERT INTO order_items (order_id, product_id, name, sku, price, qty) VALUES ($1,$2,$3,$4,$5,$6)", [o.id, l.id, l.name, l.sku, l.price, l.qty]);
    }
    await client.query("COMMIT");
    const row = (await query(`${ORDER_SQL} WHERE o.id = $1 GROUP BY o.id, u.id`, [o.id])).rows[0];
    const order = toOrder(row);
    res.status(201).json(order);
    notifyOrder({ order, lines, delivery, customerEmail: req.user.username }); // emails go out after the customer has their answer
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}));

// The logged-in person's own orders
app.get("/api/orders/mine", requireRole(["customer", "seller", "admin"]), wrap(async (req, res) => {
  const { rows } = await query(`${ORDER_SQL} WHERE o.user_id = $1 GROUP BY o.id, u.id ORDER BY o.id DESC LIMIT 50`, [req.user.id]);
  res.set("Cache-Control", "no-store");
  res.json(rows.map(toOrder));
}));

// Admin: all orders, and changing an order's status
app.get("/api/orders", requireRole(["admin"]), wrap(async (req, res) => {
  const { rows } = await query(`${ORDER_SQL} GROUP BY o.id, u.id ORDER BY o.id DESC LIMIT 200`);
  res.set("Cache-Control", "no-store");
  res.json(rows.map(toOrder));
}));

app.patch("/api/orders/:id/status", requireRole(["admin"]), wrap(async (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body.status || "");
  if (!Number.isInteger(id) || !ORDER_STATUSES.includes(status)) return res.status(400).json({ error: "Bad order or status" });
  const before = (await query("SELECT status FROM orders WHERE id = $1", [id])).rows[0];
  await query("UPDATE orders SET status = $1 WHERE id = $2", [status, id]);
  const row = (await query(`${ORDER_SQL} WHERE o.id = $1 GROUP BY o.id, u.id`, [id])).rows[0];
  if (!row) return res.status(404).json({ error: "Order not found" });
  const order = toOrder(row);
  if (status === "delivered" && before && before.status !== "delivered") notifyDelivered(order);
  res.json(order);
}));

// Admin: delete a product. Products added by sellers are removed completely. Built-in products
// (ids 1-40, which live in the website code) are hidden instead, so they stay deleted after a refresh.
app.delete("/api/products/:id", requireRole(["admin"]), wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "Bad product id" });
  const old = await getProduct(id);
  await query("DELETE FROM products WHERE id = $1", [id]);
  if (id < 1000) await query("INSERT INTO hidden_products (id) VALUES ($1) ON CONFLICT DO NOTHING", [id]);
  // remove the picture that belonged to this product, if no other product still uses it
  const m = old && /^\/api\/images\/(\d+)$/.exec(old.image || "");
  if (m) await query("DELETE FROM images WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM products WHERE image = $2)", [Number(m[1]), old.image]);
  res.json({ ok: true, id });
}));

/* ---------- Website content (admin) ---------- */
app.get("/api/content", wrap(async (req, res) => {
  const { rows } = await query("SELECT k, v FROM site_content");
  const c = Object.fromEntries(rows.map((r) => [r.k, r.v]));
  res.json({ title: c.title || "", banner: c.banner || "" });
}));

app.put("/api/content", requireRole(["admin"]), wrap(async (req, res) => {
  const title = String(req.body.title || "").slice(0, 120);
  const banner = String(req.body.banner || "").slice(0, 300);
  for (const [k, v] of [["title", title], ["banner", banner]]) {
    await query("INSERT INTO site_content (k, v) VALUES ($1, $2) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v", [k, v]);
  }
  res.json({ title, banner });
}));

/* ---------- Errors ---------- */
app.use((req, res) => res.status(404).json({ error: "Not found" }));
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: err.code === "LIMIT_FILE_SIZE" ? "Picture is too large (max 5 MB)" : "Upload error" });
  }
  if (err && /images are allowed/.test(err.message || "")) return res.status(400).json({ error: err.message });
  if (err && err.type === "entity.parse.failed") return res.status(400).json({ error: "Bad request" });
  console.error(err);
  res.status(500).json({ error: "Server error" });
});

/* ---------- Start: create tables, keep product ids safe, sync the admin account with .env ---------- */
async function ensureSchema() {
  await query(`CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT,
    role TEXT NOT NULL DEFAULT 'seller'
  )`);
  // Google sign-in users have no password, so this column must allow empty values (safe to run every start)
  await query("ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL");
  await query("ALTER TABLE users ADD COLUMN IF NOT EXISTS name TEXT");
  await query("ALTER TABLE users ALTER COLUMN role SET DEFAULT 'customer'");
  await query(`CREATE TABLE IF NOT EXISTS products (
    id INTEGER GENERATED BY DEFAULT AS IDENTITY (START WITH 1000) PRIMARY KEY,
    category TEXT NOT NULL, sub TEXT, type TEXT, sku TEXT, name TEXT NOT NULL, specs TEXT,
    price NUMERIC(10,2) NOT NULL, badge TEXT DEFAULT 'In Stock', in_stock BOOLEAN DEFAULT TRUE,
    connectivity JSONB DEFAULT '[]', image TEXT, seller_id INTEGER REFERENCES users(id)
  )`);
  await query("ALTER TABLE products ADD COLUMN IF NOT EXISTS contact_email TEXT"); // where orders for this product are emailed
  await query("CREATE TABLE IF NOT EXISTS site_content (k TEXT PRIMARY KEY, v TEXT)");
  await query("CREATE TABLE IF NOT EXISTS images (id SERIAL PRIMARY KEY, mime TEXT NOT NULL, data BYTEA NOT NULL)");
  await query("CREATE TABLE IF NOT EXISTS hidden_products (id INTEGER PRIMARY KEY)");
  await query(`CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'placed',
    subtotal NUMERIC(10,2) NOT NULL, shipping NUMERIC(10,2) NOT NULL, total NUMERIC(10,2) NOT NULL,
    payment TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL, address TEXT NOT NULL, city TEXT NOT NULL, note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  await query(`CREATE TABLE IF NOT EXISTS order_items (
    id SERIAL PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER, name TEXT NOT NULL, sku TEXT, price NUMERIC(10,2) NOT NULL, qty INTEGER NOT NULL
  )`);

  // New products must never reuse ids 1–40 (those belong to the built-in products in the website code).
  try {
    await query("SELECT setval(pg_get_serial_sequence('products','id'), GREATEST(1000, (SELECT COALESCE(MAX(id), 0) + 1 FROM products)), false)");
    // Rescue seller/admin products that earlier took a low id, by giving them a safe one.
    await query("UPDATE products SET id = nextval(pg_get_serial_sequence('products','id')) WHERE seller_id IS NOT NULL AND id < 1000");
  } catch (e) {
    console.warn("Note: could not adjust product ids automatically:", e.message);
  }
}

// Pictures saved by earlier versions live in the "uploads" folder. Copy them into the database once.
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
        /* the file is already gone: leave this product as it is */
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
  // Any other admin account (for example an old "admin1906") is removed, so old passwords stop working.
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