import { useEffect, useMemo, useRef, useState } from "react";

/* ---------- Data ---------- */
const CATEGORIES = [
  { id: "all", label: "All", count: 148 },
  { id: "smartphones", label: "Smartphones", count: 28 },
  { id: "computers", label: "Computers", count: 34 },
  { id: "wearables", label: "Wearables", count: 19 },
  { id: "audio", label: "Audio", count: 24 },
  { id: "gaming", label: "Gaming", count: 16 },
  { id: "home", label: "Home & Kitchen", count: 15 },
  { id: "networking", label: "Networking", count: 12 },
];

// Types shown when the Networking tab is open
const NETWORK_TYPES = [
  { id: "all", label: "All types" },
  { id: "routers", label: "Routers" },
  { id: "mesh", label: "Mesh Systems" },
  { id: "switches", label: "Switches" },
  { id: "aps", label: "Access Points" },
  { id: "modems", label: "Modems & Gateways" },
  { id: "extenders", label: "Range Extenders" },
];

const PRICE_RANGES = [
  { id: "under200", label: "Under $200", min: 0, max: 200 },
  { id: "200-500", label: "$200 – $500", min: 200, max: 500 },
  { id: "500-1200", label: "$500 – $1,200", min: 500, max: 1200 },
  { id: "1200+", label: "$1,200+", min: 1200, max: Infinity },
];

const CONNECTIVITY = ["USB-C / Thunderbolt 4", "Wi-Fi 7 / Matter", "Bluetooth 5.4 LE"];

// Replace `image` with your own product image URLs.
const U = (id) => `https://unsplash.com/photos/${id}/download?force=true&w=800`;
// Pexels photos (used for the new networking products)
const P = (id) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=800`;

const PRODUCTS = [
  { id: 1, category: "audio", type: "AUDIO", sku: "CR-ANC1", name: "CIRCUIT Studio ANC-1", specs: "48h Battery · USB-C Lossless", price: 349, inStock: true, badge: "In Stock", connectivity: ["USB-C / Thunderbolt 4", "Bluetooth 5.4 LE"], image: U("btxp7v1WNCo") },
  { id: 2, category: "wearables", type: "WEARABLE", sku: "CT-U2", name: "Chrono Ti Watch Ultra", specs: "72h GPS · Sapphire Glass", price: 429, inStock: true, badge: "In Stock", connectivity: ["Bluetooth 5.4 LE"], image: "https://images.pexels.com/photos/437037/pexels-photo-437037.jpeg?auto=compress&cs=tinysrgb&w=800" },
  { id: 3, category: "networking", sub: "mesh", type: "NETWORK", sku: "MN-W7", name: "MeshNode Wi-Fi 7 Node", specs: "10Gbps WAN · 3,200 sq ft", price: 279, inStock: true, badge: "In Stock", connectivity: ["Wi-Fi 7 / Matter"], image: U("43ak6tfF4Ss") },
  { id: 4, category: "smartphones", type: "MOBILE", sku: "SL-16P", name: "Slate Phone 16 Pro", specs: "256GB · 120Hz LTPO OLED", price: 999, inStock: true, badge: "New Drop", connectivity: ["USB-C / Thunderbolt 4", "Bluetooth 5.4 LE"], image: U("1QEs6h9s4XQ") },
  { id: 5, category: "gaming", type: "GAMING", sku: "AX-PAD", name: "Apex Pro Wireless Pad", specs: "Hall-Effect · 1000Hz Poll", price: 149, inStock: true, badge: "In Stock", connectivity: ["Bluetooth 5.4 LE"], image: U("5X39cfzKX3o") },
  { id: 6, category: "audio", type: "AUDIO", sku: "PB-P2", name: "Pulse Buds Pro 2", specs: "36h Case · IPX5 Rated", price: 189, inStock: true, badge: "In Stock", connectivity: ["Bluetooth 5.4 LE"], image: U("rN1hLIGV4gE") },
  { id: 7, category: "smartphones", type: "MOBILE", sku: "SL-16", name: "Slate Phone 16", specs: "128GB · 60Hz OLED", price: 799, inStock: true, badge: "In Stock", connectivity: ["USB-C / Thunderbolt 4", "Bluetooth 5.4 LE"], image: U("KeVWtMw0fsw") },
  { id: 8, category: "smartphones", type: "MOBILE", sku: "SL-A5", name: "Slate Phone A5", specs: "128GB · 90Hz Display", price: 399, inStock: true, badge: "In Stock", connectivity: ["Bluetooth 5.4 LE"], image: U("h3Gj2hYIcVI") },
  { id: 9, category: "smartphones", type: "MOBILE", sku: "SL-LT", name: "Slate Phone Lite", specs: "64GB · Fingerprint Unlock", price: 199, inStock: true, badge: "In Stock", connectivity: ["Bluetooth 5.4 LE"], image: U("RDufjtg6JpQ") },
  { id: 10, category: "smartphones", type: "FOLDABLE", sku: "SL-FD", name: "Slate Fold", specs: "512GB · Book-Style Fold", price: 1799, inStock: true, badge: "New Drop", connectivity: ["USB-C / Thunderbolt 4", "Bluetooth 5.4 LE"], image: U("vLriX-QE3Ow") },
  { id: 11, category: "smartphones", type: "FLIP", sku: "SL-FL", name: "Slate Flip", specs: "256GB · Compact Flip", price: 1099, inStock: true, badge: "New Drop", connectivity: ["USB-C / Thunderbolt 4", "Bluetooth 5.4 LE"], image: U("uk5FrhKtr7E") },
  { id: 12, category: "computers", type: "LAPTOP", sku: "NV-L14", name: "Nova Laptop 14", specs: "14\" · 16GB · 512GB SSD", price: 1199, inStock: true, badge: "In Stock", connectivity: ["USB-C / Thunderbolt 4", "Wi-Fi 7 / Matter"], image: U("k3jAkUXY9iQ") },
  { id: 13, category: "computers", type: "LAPTOP", sku: "NV-L16", name: "Nova Laptop Pro 16", specs: "16\" · 32GB · 1TB SSD", price: 1899, inStock: true, badge: "New Drop", connectivity: ["USB-C / Thunderbolt 4", "Wi-Fi 7 / Matter"], image: U("7uSKXpksCKg") },
  { id: 14, category: "computers", type: "DESKTOP", sku: "NV-DS", name: "Nova Desktop Studio", specs: "32GB · 1TB · Compact Tower", price: 1599, inStock: true, badge: "In Stock", connectivity: ["USB-C / Thunderbolt 4", "Wi-Fi 7 / Matter"], image: U("3ncm8VhcDiM") },
  { id: 15, category: "computers", type: "MONITOR", sku: "VS-M27", name: "Vision 27 Monitor", specs: "27\" 4K · USB-C 90W", price: 449, inStock: true, badge: "In Stock", connectivity: ["USB-C / Thunderbolt 4"], image: U("JT1AI1nKWhg") },
  { id: 16, category: "wearables", type: "WEARABLE", sku: "PB-5", name: "Pulse Band 5", specs: "AMOLED · 14-Day Battery", price: 79, inStock: true, badge: "In Stock", connectivity: ["Bluetooth 5.4 LE"], image: U("q8Emkm9ooig") },
  { id: 17, category: "wearables", type: "WEARABLE", sku: "CS-W", name: "Chrono Sport Watch", specs: "Heart Rate · GPS · 5ATM", price: 249, inStock: true, badge: "In Stock", connectivity: ["Bluetooth 5.4 LE"], image: U("N1zRvlXf-IM") },
  { id: 18, category: "wearables", type: "WEARABLE", sku: "CH-W", name: "Chrono Health Watch", specs: "ECG · SpO2 · Sleep Tracking", price: 329, inStock: true, badge: "In Stock", connectivity: ["Bluetooth 5.4 LE"], image: U("BR8MqYyOPiU") },
  { id: 19, category: "wearables", type: "WEARABLE", sku: "CU-B", name: "Chrono Ultra Black", specs: "Titanium · 100m Water Resist", price: 599, inStock: true, badge: "New Drop", connectivity: ["Bluetooth 5.4 LE"], image: U("Ca9ZFS2tl5U") },
  { id: 20, category: "audio", type: "HEADPHONES", sku: "AU-OE1", name: "Studio Over-Ear Wireless", specs: "40h Battery · Bluetooth 5.4", price: 229, inStock: true, badge: "In Stock", connectivity: ["Bluetooth 5.4 LE"], image: U("6jMXHpbpL0M") },
  { id: 21, category: "audio", type: "EARPHONES", sku: "PB-M", name: "Pulse Buds Mini", specs: "28h Case · Low Latency", price: 99, inStock: true, badge: "In Stock", connectivity: ["Bluetooth 5.4 LE"], image: U("XGIulH5L8lU") },
  { id: 22, category: "audio", type: "EARPHONES", sku: "WE-L", name: "Wired Earphones Lite", specs: "3.5mm · In-Line Mic", price: 29, inStock: true, badge: "In Stock", connectivity: [], image: U("8tl8K-2aINQ") },
  { id: 23, category: "gaming", type: "VR", sku: "AX-VR", name: "Apex VR Headset", specs: "4K Per Eye · Inside-Out Tracking", price: 499, inStock: true, badge: "New Drop", connectivity: ["Wi-Fi 7 / Matter", "Bluetooth 5.4 LE"], image: U("T9pAIy_vEn4") },
  { id: 24, category: "gaming", type: "GAMING", sku: "AX-MC", name: "Apex Motion Controllers", specs: "Haptic Feedback · 6DoF", price: 149, inStock: true, badge: "In Stock", connectivity: ["Bluetooth 5.4 LE"], image: U("yUWqeffdUa0") },
  { id: 25, category: "gaming", type: "GAMING", sku: "AX-PW", name: "Apex Pad White", specs: "Hall-Effect · 1000Hz Poll", price: 129, inStock: true, badge: "In Stock", connectivity: ["Bluetooth 5.4 LE"], image: U("s4A3YYhz7II") },
  { id: 26, category: "home", type: "KITCHEN", sku: "CR-AF5", name: "Crisp Air Fryer 5L", specs: "1500W · 8 Cooking Presets", price: 129, inStock: true, badge: "In Stock", connectivity: [], image: U("tdUOpMLDPGo") },
  { id: 27, category: "home", type: "KITCHEN", sku: "BR-ES", name: "Brew Espresso Machine", specs: "15 Bar · Milk Frother", price: 349, inStock: true, badge: "In Stock", connectivity: [], image: U("P5VxP8SRkkA") },
  { id: 28, category: "home", type: "APPLIANCE", sku: "GL-RV", name: "Glide Robot Vacuum", specs: "4000Pa · Auto-Empty Dock", price: 399, inStock: true, badge: "In Stock", connectivity: ["Wi-Fi 7 / Matter"], image: U("uhJgh4FHi6I") },
  { id: 29, category: "home", type: "APPLIANCE", sku: "GL-RM", name: "Glide Robot Vacuum Max", specs: "Vacuum + Mop · LiDAR Mapping", price: 599, inStock: true, badge: "New Drop", connectivity: ["Wi-Fi 7 / Matter"], image: U("GVHu2oJimH4") },

  /* ----- Networking: more device types ----- */
  { id: 30, category: "networking", sub: "routers", type: "ROUTER", sku: "RT-W7P", name: "Router AX Pro Wi-Fi 7", specs: "Tri-Band · 10Gbps WAN · 8 Streams", price: 349, inStock: true, badge: "New Drop", connectivity: ["Wi-Fi 7 / Matter"], image: ["https://images.pexels.com/photos/1629299/pexels-photo-1629299.jpeg?auto=compress&cs=tinysrgb&w=800", "https://michigan.it.umich.edu/news/wp-content/uploads/2019/02/Router-pexels-photo-1629299-e1550759662584.jpeg", U("43ak6tfF4Ss")] },
  { id: 31, category: "networking", sub: "routers", type: "ROUTER", sku: "RT-W6L", name: "Router Lite Wi-Fi 6", specs: "Dual-Band · AX1800 · 4 LAN", price: 89, inStock: true, badge: "In Stock", connectivity: [], image: ["https://images.pexels.com/photos/159304/network-cable-ethernet-computer-159304.jpeg?auto=compress&cs=tinysrgb&w=800", P(159304), U("43ak6tfF4Ss")] },
  { id: 32, category: "networking", sub: "routers", type: "ROUTER", sku: "RT-GX", name: "Router Gaming X", specs: "Low-Latency · 2.5G Port · QoS", price: 399, inStock: true, badge: "In Stock", connectivity: ["Wi-Fi 7 / Matter"], image: P(13963756) },
  { id: 33, category: "networking", sub: "mesh", type: "MESH", sku: "MN-W7-3", name: "MeshNode Wi-Fi 7 · 3-Pack", specs: "Whole-Home · 6,500 sq ft", price: 699, inStock: true, badge: "New Drop", connectivity: ["Wi-Fi 7 / Matter"], image: U("43ak6tfF4Ss") },
  { id: 34, category: "networking", sub: "switches", type: "SWITCH", sku: "SW-8G", name: "Switch 8-Port 2.5G", specs: "Unmanaged · Fanless · Metal Case", price: 119, inStock: true, badge: "In Stock", connectivity: [], image: P(4657256) },
  { id: 35, category: "networking", sub: "switches", type: "SWITCH", sku: "SW-24P", name: "Switch 24-Port PoE+", specs: "370W PoE · Managed · 10G Uplink", price: 329, inStock: true, badge: "In Stock", connectivity: ["USB-C / Thunderbolt 4"], image: P(2881232) },
  { id: 36, category: "networking", sub: "aps", type: "ACCESS POINT", sku: "AP-C7", name: "Ceiling Access Point 7", specs: "Wi-Fi 7 · PoE Powered · 4x4 MIMO", price: 199, inStock: true, badge: "In Stock", connectivity: ["Wi-Fi 7 / Matter"], image: P(4508751) },
  { id: 37, category: "networking", sub: "aps", type: "ACCESS POINT", sku: "AP-OD", name: "Outdoor Access Point", specs: "IP67 · Long Range · PoE", price: 249, inStock: true, badge: "In Stock", connectivity: ["Wi-Fi 7 / Matter"], image: P(1624895) },
  { id: 38, category: "networking", sub: "modems", type: "MODEM", sku: "MD-D31", name: "Cable Modem DOCSIS 3.1", specs: "2.5G Port · Up to 2Gbps", price: 149, inStock: true, badge: "In Stock", connectivity: [], image: P(5073493) },
  { id: 39, category: "networking", sub: "modems", type: "GATEWAY", sku: "GW-5G", name: "5G Home Gateway", specs: "Sub-6 5G · Wi-Fi 7 · SIM Slot", price: 299, inStock: true, badge: "New Drop", connectivity: ["Wi-Fi 7 / Matter"], image: P(5354506) },
  { id: 40, category: "networking", sub: "extenders", type: "EXTENDER", sku: "EX-W7", name: "Range Extender Wi-Fi 7", specs: "Plug-In · Gigabit Port", price: 59, inStock: true, badge: "In Stock", connectivity: ["Wi-Fi 7 / Matter"], image: P(4818711) },
];

const SORTS = {
  featured: { label: "Sort: Featured", fn: () => 0 },
  low: { label: "Price: Low to High", fn: (a, b) => a.price - b.price },
  high: { label: "Price: High to Low", fn: (a, b) => b.price - a.price },
  name: { label: "Name: A–Z", fn: (a, b) => a.name.localeCompare(b.name) },
};

const fmt = (n) => `$${n.toFixed(2)}`;

// Everything a shopper might type to find a product: name, model number, type, specs, category
const searchText = (p) =>
  [
    p.name,
    p.sku,
    p.type,
    p.specs,
    CATEGORIES.find((c) => c.id === p.category)?.label,
    NETWORK_TYPES.find((t) => t.id === p.sub)?.label,
    ...(p.connectivity || []),
  ]
    .join(" ")
    .toLowerCase();

/* ---------- Backend (Node + Postgres) ---------- */
const API = "http://localhost:4000"; // change this when you deploy the backend
// Your Google OAuth Client ID. Put VITE_GOOGLE_CLIENT_ID=... in the .env file of this React project
// (or paste the ID between the quotes below), then restart "npm run dev".
const GOOGLE_CLIENT_ID = "914930044066-i6tn8curngnpnt7591vm6oa327r85iib.apps.googleusercontent.com";
// Pictures saved by the server (from /uploads or from the database) need the server address in front
const imgUrl = (u) => (u && (u.startsWith("/uploads") || u.startsWith("/api/images")) ? API + u : u);
const SELL_CATEGORIES = CATEGORIES.filter((c) => c.id !== "all");
// Shows the person's name (never their email address)
const displayName = (u) => u.name || (u.username.includes("@") ? u.username.split("@")[0] : u.username);

async function api(path, { token, method = "GET", body } = {}) {
  const isForm = body instanceof FormData;
  const res = await fetch(API + path, {
    method,
    headers: {
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(body && !isForm && { "Content-Type": "application/json" }),
    },
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  // An expired login (older than 8 hours) logs the person out automatically
  if (res.status === 401 && token) window.dispatchEvent(new Event("circuit:expired"));
  if (!res.ok) throw new Error(data.error || "Something went wrong");
  return data;
}

/* ---------- Product details ---------- */
const FINISHES = {
  audio: ["Obsidian Matte", "Anodized Silver"],
  wearables: ["Graphite", "Silver"],
  smartphones: ["Midnight", "Titanium", "Glacier"],
  computers: ["Space Gray", "Silver"],
  gaming: ["Black", "White"],
  home: ["Matte Black", "White"],
  networking: ["Matte White", "Matte Black"],
};

// Per-product overrides. Anything missing is generated from the product's own data.
const DETAIL_OVERRIDES = {
  1: {
    description:
      "Reference-grade wireless over-ear headphones with 40mm beryllium drivers, hybrid 46dB active noise cancellation, and 24-bit USB-C audio.",
    rating: 4.9,
    reviews: 214,
    specs: [
      ["DRIVERS", "40mm Beryllium Dynamic"],
      ["BATTERY", "48 hrs ANC / 60 hrs Off"],
      ["CONNECTIVITY", "Bluetooth 5.4 · USB-C"],
      ["WEIGHT", "258 g (Anodized Alu)"],
    ],
  },
};

function detailsFor(p) {
  const o = DETAIL_OVERRIDES[p.id] || {};
  const parts = p.specs.split(" · ");
  return {
    description:
      o.description ||
      `${p.name} with ${parts.join(", ")}. Engineered for daily reliability and backed by a 2-year hardware warranty.`,
    rating: o.rating || 4.5 + (p.id % 5) / 10,
    reviews: o.reviews || 60 + ((p.id * 47) % 340),
    finishes: o.finishes || FINISHES[p.category] || [],
    specs:
      o.specs || [
        ["KEY SPEC", parts[0]],
        ["ALSO INCLUDES", parts.slice(1).join(" · ") || p.type],
        ["CONNECTIVITY", p.connectivity.length ? p.connectivity.join(" · ") : "Wired"],
        ["WARRANTY", "2 years"],
      ],
  };
}

// Three views of the same photo: full, and two zoomed crops
const VIEWS = [
  { z: 1, pos: "50% 50%" },
  { z: 1.7, pos: "25% 30%" },
  { z: 1.7, pos: "75% 70%" },
];

/* ---------- Small components ---------- */
function Photo({ sources, alt, label, view }) {
  const list = [].concat(sources || []);
  const [idx, setIdx] = useState(0);
  if (idx >= list.length) {
    return (
      <div className="img-placeholder">
        <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
          <rect x="6" y="3" width="12" height="18" rx="2.5" />
          <path d="M10 18h4" />
        </svg>
        <span>{label}</span>
      </div>
    );
  }
  const v = view || VIEWS[0];
  return (
    <img
      className="photo"
      src={list[idx]}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setIdx((i) => i + 1)}
      style={{ objectPosition: v.pos, transformOrigin: v.pos, transform: `scale(${v.z})` }}
    />
  );
}

function ProductCard({ product, onAdd, onOpen }) {
  return (
    <article className="card" onClick={() => onOpen(product)}>
      <div className="card-img">
        <Photo sources={product.image} alt={product.name} label={product.sku} />
      </div>
      <div className="card-meta">
        <span className="mono muted">
          {product.type} · {product.sku}
        </span>
        <span className={`pill ${product.badge === "New Drop" ? "pill-light" : "pill-green"}`}>
          {product.badge}
        </span>
      </div>
      <h3 className="card-title">
        <button className="card-link" onClick={() => onOpen(product)}>
          {product.name}
        </button>
      </h3>
      <p className="mono muted card-specs">{product.specs}</p>
      <div className="card-foot">
        <span className="mono price">{fmt(product.price)}</span>
        <button
          className="btn-main"
          onClick={(e) => {
            e.stopPropagation();
            onAdd(product);
          }}
        >
          Add to bag
        </button>
      </div>
    </article>
  );
}

function ProductDetail({ product, categoryLabel, onBack, onAdd }) {
  const d = detailsFor(product);
  const [view, setView] = useState(0);
  const [finish, setFinish] = useState(d.finishes[0]);
  const [care, setCare] = useState(false);

  const carePrice = product.price >= 1000 ? 99 : product.price >= 300 ? 49 : 19;
  const careText =
    product.category === "home" || product.category === "networking"
      ? "Replacement & priority support"
      : "Accidental damage & battery replacement";
  const total = product.price + (care ? carePrice : 0);

  return (
    <>
      <div className="detail-top">
        <button className="tab" onClick={onBack}>
          ← Back to catalog
        </button>
      </div>
      <p className="mono muted crumbs">
        CATALOG / {categoryLabel.toUpperCase()} / {product.sku}
      </p>

      <div className="detail">
        <div>
          <div className="gallery-main">
            <Photo key={view} sources={product.image} alt={product.name} label={product.sku} view={VIEWS[view]} />
          </div>
          <div className="thumbs">
            {VIEWS.map((v, i) => (
              <button
                key={i}
                className={`thumb ${view === i ? "thumb-active" : ""}`}
                onClick={() => setView(i)}
                aria-label={`Show view ${i + 1}`}
              >
                <Photo sources={product.image} alt="" label={product.sku} view={v} />
              </button>
            ))}
          </div>
        </div>

        <div className="panel">
          <div className="panel-top">
            <span className={`pill ${product.badge === "New Drop" ? "pill-light" : "pill-green"}`}>
              {product.badge === "New Drop" ? "New Drop · Ships Today" : "In Stock · Ships Today"}
            </span>
            <span className="mono muted rating">
              ★ {d.rating.toFixed(1)} ({d.reviews} reviews)
            </span>
          </div>
          <h2 className="d-title">{product.name}</h2>
          <p className="d-desc">{d.description}</p>
          <p className="d-price">{fmt(product.price)}</p>

          {d.finishes.length > 0 && (
            <div className="d-group">
              <h3>
                Finish: <span className="muted">{finish}</span>
              </h3>
              <div className="opts">
                {d.finishes.map((f) => (
                  <button key={f} className={`opt ${finish === f ? "opt-active" : ""}`} onClick={() => setFinish(f)}>
                    {f}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="d-group">
            <h3>Protection Plan</h3>
            <label className={`care ${care ? "care-on" : ""}`}>
              <input type="checkbox" checked={care} onChange={() => setCare(!care)} />
              <span className="care-text">
                <strong>2-Year CIRCUIT Care+</strong>
                <span className="muted">{careText}</span>
              </span>
              <span className="mono">+{fmt(carePrice)}</span>
            </label>
          </div>

          <button className="btn-main btn-wide" onClick={() => onAdd(product)}>
            {`Add to bag · ${fmt(total)}`}
          </button>
          <p className="mono muted d-note">Free express shipping over $99 · 30-day returns</p>

          <div className="specs">
            {d.specs.map(([label, value]) => (
              <div className="spec" key={label}>
                <span className="mono muted">{label}</span>
                <span>{value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

function Bag({ open, items, onClose, onQty, onRemove, onClear, onCheckout }) {
  const count = items.reduce((n, i) => n + i.qty, 0);
  const subtotal = items.reduce((s, i) => s + i.product.price * i.qty, 0);
  const toFree = Math.max(0, 99 - subtotal);

  return (
    <>
      <div className={`overlay ${open ? "overlay-on" : ""}`} onClick={onClose} />
      <aside className={`bag ${open ? "bag-open" : ""}`} aria-label="Shopping bag" aria-hidden={!open}>
        <div className="bag-head">
          <h2>Your Bag ({count})</h2>
          <button className="link" onClick={onClose}>
            Close
          </button>
        </div>

        {items.length === 0 ? (
          <div className="bag-empty">
            <p>Your bag is empty.</p>
            <button className="btn-main" onClick={onClose}>
              Continue shopping
            </button>
          </div>
        ) : (
          <>
            <div className="bag-list">
              {items.map(({ product: p, qty }) => (
                <div className="bag-item" key={p.id}>
                  <div className="bag-thumb">
                    <Photo sources={p.image} alt={p.name} label={p.sku} />
                  </div>
                  <div className="bag-info">
                    <span className="bag-name">{p.name}</span>
                    <span className="mono muted bag-sku">{p.sku}</span>
                    <div className="qty">
                      <button onClick={() => onQty(p.id, -1)} aria-label={`Decrease ${p.name}`}>
                        −
                      </button>
                      <span className="mono">{qty}</span>
                      <button onClick={() => onQty(p.id, 1)} aria-label={`Increase ${p.name}`}>
                        +
                      </button>
                    </div>
                  </div>
                  <div className="bag-side">
                    <span className="mono">{fmt(p.price * qty)}</span>
                    <button className="link" onClick={() => onRemove(p.id)}>
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="bag-foot">
              <div className="bag-row">
                <span>Subtotal</span>
                <span className="mono">{fmt(subtotal)}</span>
              </div>
              <p className="mono muted bag-note">
                {toFree > 0 ? `Add ${fmt(toFree)} more for free express shipping` : "You get free express shipping"}
              </p>
              <button className="btn-main btn-wide" onClick={onCheckout}>
                Checkout
              </button>
              <button className="link bag-clear" onClick={onClear}>
                Clear bag
              </button>
            </div>
          </>
        )}
      </aside>
    </>
  );
}

/* ---------- Login, seller & admin ---------- */
function Modal({ title, onClose, wide, children }) {
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="modal" onClick={onClose}>
      <div className={`dialog ${wide ? "dialog-wide" : ""}`} role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="dialog-head">
          <h2>{title}</h2>
          <button className="link" onClick={onClose}>
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function GoogleButton({ onCredential, onError }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    const init = () => {
      window.google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: (r) => onCredential(r.credential) });
      window.google.accounts.id.renderButton(ref.current, { theme: "filled_black", size: "large", shape: "pill", text: "continue_with", width: 360 });
    };
    if (window.google?.accounts?.id) return init();
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = init;
    s.onerror = () => onError("Could not load Google sign-in. Check your connection.");
    document.head.appendChild(s);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!GOOGLE_CLIENT_ID)
    return (
      <button type="button" className="google-btn" onClick={() => onError("Google sign-in isn't set up yet: add your Google Client ID at the top of this file.")}>
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.5 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.5 17.7 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
          <path fill="#FBBC05" d="M10.4 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.8-6.1z" />
          <path fill="#34A853" d="M24 48c6.2 0 11.6-2 15.4-5.6l-7.5-5.8c-2.1 1.4-4.8 2.3-7.9 2.3-6.3 0-11.7-4-13.6-9.8l-7.8 6.1C6.5 42.6 14.6 48 24 48z" />
        </svg>
        Continue with Google
      </button>
    );
  return <div ref={ref} className="google-slot" />;
}

function LoginModal({ onClose, onAuth, intent }) {
  const [mode, setMode] = useState("login");
  const [accountType, setAccountType] = useState(intent === "sell" ? "seller" : "customer");
  const roleRef = useRef("customer");
  // keep the Google button (which only sets itself up once) aware of the chosen account type
  useEffect(() => {
    roleRef.current = mode === "register" ? accountType : "customer";
  }, [mode, accountType]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = { email, password, ...(mode === "register" && { name, accountType }) };
      if (mode === "register") await api("/api/register", { method: "POST", body });
      onAuth(await api("/api/login", { method: "POST", body }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const google = async (credential) => {
    setError("");
    try {
      onAuth(await api("/api/auth/google", { method: "POST", body: { credential, role: roleRef.current } }));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Modal title={mode === "login" ? "Log in" : "Create seller account"} onClose={onClose}>
      <div className="form">
        <GoogleButton onCredential={google} onError={setError} />
        <div className="or-divider">
          <span className="mono muted">OR WITH EMAIL</span>
        </div>
      </div>
      <form className="form" onSubmit={submit}>
        {mode === "register" && (
          <label className="field">
            <span className="mono muted">YOUR NAME</span>
            <input autoComplete="name" placeholder="Jane Doe" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
        )}
        {mode === "register" && (
          <div className="field">
            <span className="mono muted">I WANT TO</span>
            <div className="opts">
              {[["customer", "Buy products"], ["seller", "Sell products"]].map(([id, label]) => (
                <button type="button" key={id} className={`opt ${accountType === id ? "opt-active" : ""}`} onClick={() => setAccountType(id)}>
                  {label}
                </button>
              ))}
            </div>
            <p className="mono muted type-hint">
              {accountType === "seller" ? "Seller accounts can add products to the store." : "Customer accounts can browse and buy. They cannot add products."}
            </p>
          </div>
        )}
        <label className="field">
          <span className="mono muted">{mode === "login" ? "EMAIL OR USERNAME" : "EMAIL"}</span>
          <input
            type={mode === "login" ? "text" : "email"}
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className="field">
          <span className="mono muted">PASSWORD</span>
          <input
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {error && <p className="form-error">{error}</p>}
        <button className="btn-main btn-wide" disabled={busy}>
          {busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}
        </button>
        <button
          type="button"
          className="link form-switch"
          onClick={() => {
            setMode(mode === "login" ? "register" : "login");
            setError("");
          }}
        >
          {mode === "login" ? "New seller? Create an account" : "Already have an account? Log in"}
        </button>
      </form>
    </Modal>
  );
}

function SellModal({ token, onClose, onAdded, onLogout, defaultEmail = "", title = "Sell a product" }) {
  const blank = { name: "", category: "smartphones", sub: "routers", price: "", specs: "", contactEmail: defaultEmail };
  const [f, setF] = useState(blank);
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : ""), [file]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (!file) return setError("Please add a picture of your product.");
    setBusy(true);
    setError("");
    const fd = new FormData();
    Object.entries(f).forEach(([k, v]) => fd.append(k, v));
    fd.append("image", file);
    try {
      onAdded(await api("/api/products", { token, method: "POST", body: fd }));
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (done)
    return (
      <Modal title="Product added" onClose={onClose}>
        <div className="form">
          <p className="d-desc">Your product is now live in the catalog.</p>
          <button
            className="btn-main btn-wide"
            onClick={() => {
              setF(blank);
              setFile(null);
              setDone(false);
            }}
          >
            Sell another product
          </button>
          <button className="link form-switch" onClick={onClose}>
            Close
          </button>
        </div>
      </Modal>
    );

  return (
    <Modal title={title} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label className="field">
          <span className="mono muted">PRODUCT NAME</span>
          <input value={f.name} onChange={set("name")} maxLength={120} required />
        </label>
        <label className="field">
          <span className="mono muted">CATEGORY</span>
          <select value={f.category} onChange={set("category")}>
            {SELL_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        {f.category === "networking" && (
          <label className="field">
            <span className="mono muted">NETWORKING TYPE</span>
            <select value={f.sub} onChange={set("sub")}>
              {NETWORK_TYPES.filter((t) => t.id !== "all").map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="field">
          <span className="mono muted">PRICE (USD)</span>
          <input type="number" min="1" step="0.01" value={f.price} onChange={set("price")} required />
        </label>
        <label className="field">
          <span className="mono muted">SPECS (e.g. 128GB · 90Hz Display)</span>
          <input value={f.specs} onChange={set("specs")} maxLength={200} />
        </label>
        <label className="field">
          <span className="mono muted">EMAIL FOR ORDERS OF THIS PRODUCT</span>
          <input type="email" placeholder="you@example.com" maxLength={254} value={f.contactEmail} onChange={set("contactEmail")} required />
          <span className="mono muted type-hint">When someone buys this product, the order and delivery address are emailed here.</span>
        </label>
        <div className="field">
          <span className="mono muted">PICTURE</span>
          <label className="file-btn">
            {file ? file.name : "Choose an image"}
            <input type="file" accept="image/*" hidden onChange={(e) => setFile(e.target.files[0] || null)} />
          </label>
          {preview && <img className="sell-preview" src={preview} alt="Preview" />}
        </div>
        {error && <p className="form-error">{error}</p>}
        <button className="btn-main btn-wide" disabled={busy}>
          {busy ? "Uploading…" : "Add product"}
        </button>
        <button type="button" className="link form-switch" onClick={onLogout}>
          Log out
        </button>
      </form>
    </Modal>
  );
}

function AdminRow({ product, token, onSaved, onDeleted }) {
  const [confirming, setConfirming] = useState(false);
  const [name, setName] = useState(product.name);
  const [price, setPrice] = useState(product.price);
  const [file, setFile] = useState(null);
  const [msg, setMsg] = useState("");
  const dirty = name !== product.name || Number(price) !== product.price || file;

  const save = async () => {
    const fd = new FormData();
    const image = ([].concat(product.image)[0] || "").replace(API, "");
    fd.append("product", JSON.stringify({ ...product, name, price: Number(price), image }));
    if (file) fd.append("image", file);
    try {
      onSaved(await api(`/api/products/${product.id}`, { token, method: "PUT", body: fd }));
      setFile(null);
      setMsg("Saved ✓");
    } catch (e) {
      setMsg(e.message);
    }
  };

  // two clicks to delete: the first asks "Are you sure?", the second deletes
  const askDelete = async () => {
    if (!confirming) {
      setConfirming(true);
      setTimeout(() => setConfirming(false), 4000);
      return;
    }
    try {
      await api(`/api/products/${product.id}`, { token, method: "DELETE" });
      onDeleted(product.id);
    } catch (e) {
      setConfirming(false);
      setMsg(e.message);
    }
  };

  return (
    <div className="admin-row">
      <div className="bag-thumb">
        <Photo key={String(product.image)} sources={product.image} alt="" label={product.sku} />
      </div>
      <div className="admin-main">
        <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Name" />
        <span className="mono muted">{product.sku}</span>
      </div>
      <input className="admin-price mono" type="number" min="1" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} aria-label="Price" />
      <label className="file-btn">
        {file ? "Picture ✓" : "Picture"}
        <input type="file" accept="image/*" hidden onChange={(e) => setFile(e.target.files[0] || null)} />
      </label>
      <button className="btn-main" disabled={!dirty} onClick={save}>
        Save
      </button>
      <button className={`btn-main btn-danger ${confirming ? "btn-danger-on" : ""}`} onClick={askDelete}>
        {confirming ? "Sure?" : "Delete"}
      </button>
      {msg && <span className="mono muted admin-msg">{msg}</span>}
    </div>
  );
}

function AdminPage({ auth, products, content, onBack, onAddProduct, onSaved, onDeleted, onContent }) {
  const token = auth.token;
  const [title, setTitle] = useState(content.title || "");
  const [banner, setBanner] = useState(content.banner || "");
  const [msg, setMsg] = useState("");
  const [q, setQ] = useState("");

  const saveContent = async () => {
    try {
      onContent(await api("/api/content", { token, method: "PUT", body: { title, banner } }));
      setMsg("Saved ✓");
    } catch (e) {
      setMsg(e.message);
    }
  };
  const list = products.filter((p) => `${p.name} ${p.sku}`.toLowerCase().includes(q.toLowerCase()));
  const fromSellers = products.filter((p) => p.id >= 1000).length;

  return (
    <main className="container">
      <div className="detail-top">
        <button className="tab" onClick={onBack}>
          ← Back to store
        </button>
      </div>
      <p className="mono muted crumbs">ADMIN / DASHBOARD</p>
      <h1>Admin dashboard</h1>

      <div className="stats">
        <div className="stat">
          <span className="mono muted">PRODUCTS</span>
          <strong>{products.length}</strong>
        </div>
        <div className="stat">
          <span className="mono muted">ADDED BY SELLERS</span>
          <strong>{fromSellers}</strong>
        </div>
        <button className="btn-main stat-add" onClick={onAddProduct}>
          + Add a product
        </button>
      </div>

      <div className="admin-grid">
        <section className="panel">
          <h2 className="admin-h first">Website content</h2>
          <div className="form">
            <label className="field">
              <span className="mono muted">PAGE TITLE</span>
              <input value={title} placeholder="All Electronic Devices" onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label className="field">
              <span className="mono muted">ANNOUNCEMENT BANNER (leave empty to hide)</span>
              <input value={banner} onChange={(e) => setBanner(e.target.value)} />
            </label>
            <div className="admin-actions">
              <button className="btn-main" onClick={saveContent}>
                Save content
              </button>
              <span className="mono muted">{msg}</span>
            </div>
          </div>
        </section>

        <AdminOrders token={token} />

        <section className="panel">
          <h2 className="admin-h first">Products ({list.length})</h2>
          <input className="admin-search" placeholder="Search by name or SKU" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="admin-list">
            {list.map((p) => (
              <AdminRow key={p.id} product={p} token={token} onSaved={onSaved} onDeleted={onDeleted} />
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}

function AdminGate({ loggedIn, onLogin, onBack }) {
  return (
    <main className="container">
      <div className="gate">
        <h1>Admin area</h1>
        <p className="d-desc">
          {loggedIn ? "This account does not have admin access." : "Please log in with an admin account to continue."}
        </p>
        {!loggedIn && (
          <button className="btn-main" onClick={onLogin}>
            Log in
          </button>
        )}
        <button className="tab" onClick={onBack}>
          ← Back to store
        </button>
      </div>
    </main>
  );
}

/* ---------- Checkout & orders ---------- */
const PAYMENTS = [["cash", "Cash on delivery", "Pay in cash when your order arrives."]];
const PAYMENT_LABELS = { cash: "Cash on delivery", mobile_money: "Mobile money on delivery" }; // (older orders may use mobile money)
const FREE_SHIPPING_FROM = 99;
const SHIPPING_FEE = 9.99;
const ORDER_STATUSES = ["placed", "confirmed", "shipped", "delivered", "cancelled"];
const statusClass = (s) => (s === "delivered" || s === "shipped" ? "pill-green" : s === "cancelled" ? "pill-red" : "pill-light");
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function CheckoutModal({ items, user, token, onClose, onPlaced }) {
  const [step, setStep] = useState(1);
  const [d, setD] = useState({ name: displayName(user), phone: "", address: "", city: "", note: "" });
  const [payment, setPayment] = useState("cash");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState(null);
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value });
  const subtotal = items.reduce((s, i) => s + i.product.price * i.qty, 0);
  const shipping = subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING_FEE;

  const place = async () => {
    setBusy(true);
    setError("");
    try {
      const body = {
        items: items.map(({ id, qty, product: p }) => ({ id, qty, name: p.name, sku: p.sku, price: p.price })),
        delivery: d,
        payment,
      };
      setOrder(await api("/api/orders", { token, method: "POST", body }));
      onPlaced();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (order)
    return (
      <Modal title="Order placed" onClose={onClose}>
        <div className="form">
          <p className="d-desc">
            Thank you, {d.name.split(" ")[0]}! Your order <strong>{order.number}</strong> has been received. We will call {d.phone} to confirm delivery.{user.username.includes("@") && ` A confirmation email is on its way to ${user.username}.`}
          </p>
          <div className="co-lines">
            <div className="co-line">
              <span>Payment</span>
              <span>{PAYMENT_LABELS[order.payment] || order.payment}</span>
            </div>
            <div className="co-line co-total">
              <span>Total to pay</span>
              <span className="mono">{fmt(order.total)}</span>
            </div>
          </div>
          <button className="btn-main btn-wide" onClick={onClose}>
            Continue shopping
          </button>
        </div>
      </Modal>
    );

  if (!items.length)
    return (
      <Modal title="Checkout" onClose={onClose}>
        <div className="form">
          <p className="d-desc">Your bag is empty.</p>
          <button className="btn-main btn-wide" onClick={onClose}>
            Continue shopping
          </button>
        </div>
      </Modal>
    );

  return (
    <Modal title="Checkout" onClose={onClose}>
      <p className="mono muted step-label">STEP {step} OF 2 · {step === 1 ? "DELIVERY" : "PAYMENT & REVIEW"}</p>
      {step === 1 ? (
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            setStep(2);
          }}
        >
          <label className="field">
            <span className="mono muted">FULL NAME</span>
            <input autoComplete="name" maxLength={80} value={d.name} onChange={set("name")} required />
          </label>
          <label className="field">
            <span className="mono muted">PHONE NUMBER</span>
            <input type="tel" autoComplete="tel" placeholder="+256 700 000000" maxLength={30} value={d.phone} onChange={set("phone")} required />
          </label>
          <label className="field">
            <span className="mono muted">DELIVERY ADDRESS</span>
            <input autoComplete="street-address" placeholder="Street, area, landmark" maxLength={200} value={d.address} onChange={set("address")} required />
          </label>
          <label className="field">
            <span className="mono muted">CITY / TOWN</span>
            <input autoComplete="address-level2" maxLength={60} value={d.city} onChange={set("city")} required />
          </label>
          <label className="field">
            <span className="mono muted">NOTE FOR THE DELIVERY PERSON (OPTIONAL)</span>
            <input maxLength={300} value={d.note} onChange={set("note")} />
          </label>
          <button className="btn-main btn-wide">Continue to payment</button>
        </form>
      ) : (
        <div className="form">
          <div className="co-lines">
            {items.map(({ product: p, qty }) => (
              <div className="co-line" key={p.id}>
                <span>
                  {p.name} × {qty}
                </span>
                <span className="mono">{fmt(p.price * qty)}</span>
              </div>
            ))}
            <div className="co-line">
              <span className="muted">Subtotal</span>
              <span className="mono">{fmt(subtotal)}</span>
            </div>
            <div className="co-line">
              <span className="muted">Express shipping</span>
              <span className="mono">{shipping ? fmt(shipping) : "Free"}</span>
            </div>
            <div className="co-line co-total">
              <span>Total</span>
              <span className="mono">{fmt(subtotal + shipping)}</span>
            </div>
          </div>

          <div className="field">
            <span className="mono muted">HOW WILL YOU PAY?</span>
            {PAYMENTS.map(([id, label, hint]) => (
              <label key={id} className={`care ${payment === id ? "care-on" : ""}`}>
                <input type="radio" name="payment" checked={payment === id} onChange={() => setPayment(id)} />
                <span className="care-text">
                  <strong>{label}</strong>
                  <span className="muted">{hint}</span>
                </span>
              </label>
            ))}
            <p className="mono muted type-hint">You pay in cash when your order arrives. We email you and the seller the order details and the delivery address.</p>
          </div>

          <p className="mono muted order-meta">
            Deliver to {d.name}, {d.phone}
            <br />
            {d.address}, {d.city}
          </p>
          {error && <p className="form-error">{error}</p>}
          <button className="btn-main btn-wide" disabled={busy} onClick={place}>
            {busy ? "Placing order…" : `Place order · ${fmt(subtotal + shipping)}`}
          </button>
          <button type="button" className="link form-switch" onClick={() => setStep(1)}>
            ← Back to delivery details
          </button>
        </div>
      )}
    </Modal>
  );
}

// One order. With onStatus (admin) the status can be changed; otherwise it is just shown.
function OrderCard({ order: o, onStatus }) {
  return (
    <div className="order-card">
      <div className="order-head">
        <span>
          <strong className="mono">{o.number}</strong> <span className="mono muted">· {new Date(o.createdAt).toLocaleString()}</span>
        </span>
        {onStatus ? (
          <select className="order-status" value={o.status} onChange={(e) => onStatus(o.id, e.target.value)} aria-label="Order status">
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {cap(s)}
              </option>
            ))}
          </select>
        ) : (
          <span className={`pill ${statusClass(o.status)}`}>{cap(o.status)}</span>
        )}
      </div>
      {o.items.map((i, k) => (
        <div className="co-line" key={k}>
          <span>
            {i.name} × {i.qty}
          </span>
          <span className="mono">{fmt(i.price * i.qty)}</span>
        </div>
      ))}
      <div className="co-line co-total">
        <span>Total · {PAYMENT_LABELS[o.payment] || o.payment}</span>
        <span className="mono">{fmt(o.total)}</span>
      </div>
      <p className="mono muted order-meta">
        {onStatus && o.customer.email ? <>Customer: {o.customer.name ? `${o.customer.name} · ` : ""}{o.customer.email}<br /></> : null}
        {o.name} · {o.phone}
        <br />
        {o.address}, {o.city}
        {o.note ? <><br />Note: {o.note}</> : null}
      </p>
    </div>
  );
}

function MyOrdersModal({ token, onClose }) {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api("/api/orders/mine", { token }).then(setOrders).catch((e) => setError(e.message));
  }, [token]);
  return (
    <Modal title="My orders" wide onClose={onClose}>
      {error && <p className="form-error">{error}</p>}
      {!orders && !error && <p className="d-desc">Loading…</p>}
      {orders && !orders.length && <p className="d-desc">You have not placed any orders yet.</p>}
      <div className="orders-list">{(orders || []).map((o) => <OrderCard key={o.id} order={o} />)}</div>
    </Modal>
  );
}

function AdminOrders({ token }) {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api("/api/orders", { token }).then(setOrders).catch((e) => setError(e.message));
  }, [token]);
  const setStatus = async (id, status) => {
    try {
      const o = await api(`/api/orders/${id}/status`, { token, method: "PATCH", body: { status } });
      setOrders((list) => list.map((x) => (x.id === id ? o : x)));
    } catch (e) {
      setError(e.message);
    }
  };
  return (
    <section className="panel">
      <h2 className="admin-h first">Orders {orders ? `(${orders.length})` : ""}</h2>
      {error && <p className="form-error">{error}</p>}
      {orders && !orders.length && <p className="d-desc">No orders yet.</p>}
      <div className="orders-list">{(orders || []).map((o) => <OrderCard key={o.id} order={o} onStatus={setStatus} />)}</div>
    </section>
  );
}

function Footer() {
  const [email, setEmail] = useState("");
  const [joined, setJoined] = useState(false);

  return (
    <footer className="footer">
      <div className="footer-inner">
        <div>
          <div className="footer-logo">CIRCUIT</div>
          <p className="footer-copy">
            Monochrome consumer electronics engineered for daily reliability. Powered by Shopify.
          </p>
        </div>
        <div>
          <h4>Categories</h4>
          <a href="#">Smartphones &amp; Mobile</a>
          <a href="#">Computers &amp; Accessories</a>
          <a href="#">Smart Wearables</a>
          <a href="#">Audio &amp; Gaming</a>
        </div>
        <div>
          <h4>Support</h4>
          <a href="#">2-Year Warranty</a>
          <a href="#">Express Shipping</a>
          <a href="#">30-Day Returns</a>
        </div>
        <div>
          <h4>Hardware Drops</h4>
          {joined ? (
            <p className="footer-copy">Thanks, you're on the list.</p>
          ) : (
            <div className="join">
              <input
                type="email"
                placeholder="you@domain.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <button className="btn-main" onClick={() => email.includes("@") && setJoined(true)}>
                Join
              </button>
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}

/* ---------- Page ---------- */
export default function CircuitCatalog() {
  const [category, setCategory] = useState("all");
  const [netType, setNetType] = useState("all");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [preorder, setPreorder] = useState(false);
  const [priceIds, setPriceIds] = useState([]);
  const [connect, setConnect] = useState([]);
  const [sort, setSort] = useState("featured");
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState([]); // [{ id, qty }]
  const [bagOpen, setBagOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const scrollY = useRef(0);

  /* ----- Backend data, login, seller & admin ----- */
  const [dbProducts, setDbProducts] = useState(() => {
    try {
      const cached = JSON.parse(localStorage.getItem("circuit_products"));
      return Array.isArray(cached) ? cached : [];
    } catch {
      return []; // no saved copy yet
    }
  });
  const [content, setContent] = useState({ title: "", banner: "" });
  // ids of built-in products the admin has deleted
  const [hiddenIds, setHiddenIds] = useState(() => {
    try {
      const cached = JSON.parse(localStorage.getItem("circuit_hidden"));
      return Array.isArray(cached) ? cached : [];
    } catch {
      return [];
    }
  });
  const [auth, setAuth] = useState(() => {
    try {
      const a = JSON.parse(localStorage.getItem("circuit_auth"));
      return a && a.token && a.user ? a : null;
    } catch {
      return null;
    }
  });
  const [modal, setModal] = useState(null); // "login" | "login-sell" | "login-checkout" | "sell" | "checkout" | "orders"
  const [toast, setToast] = useState("");
  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };
  const withImg = (p) => ({ ...p, image: imgUrl(p.image) });
  // Built-in products come from this file. Products added by sellers come from the database and
  // are shown first, newest on top. If the admin edits a built-in product, that edit replaces it.
  const products = useMemo(() => {
    const builtIn = new Map(PRODUCTS.map((p) => [p.id, p]));
    const added = [];
    dbProducts.forEach((p) => (builtIn.has(p.id) ? builtIn.set(p.id, p) : added.push(p)));
    added.sort((a, b) => b.id - a.id);
    return [...added, ...builtIn.values()].filter((p) => !hiddenIds.includes(p.id));
  }, [dbProducts, hiddenIds]);
  const selected = products.find((p) => p.id === selectedId);

  // Products added by sellers live in the database. This browser also keeps a copy of the last list it
  // received, so they appear straight away, and the page keeps retrying if the server is slow to answer.
  useEffect(() => {
    let cancelled = false;
    const load = (attempt = 1) =>
      api("/api/products")
        .then((rows) => !cancelled && setDbProducts(rows.map(withImg)))
        .catch(() => {
          if (!cancelled && attempt < 6) setTimeout(() => load(attempt + 1), 3000 * attempt);
        });
    load();
    api("/api/hidden").then((ids) => !cancelled && setHiddenIds(ids)).catch(() => {});
    api("/api/content").then(setContent).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);  
  useEffect(() => {
    try {
      localStorage.setItem("circuit_products", JSON.stringify(dbProducts));
      localStorage.setItem("circuit_hidden", JSON.stringify(hiddenIds));
    } catch {
      /* storage full or blocked */
    }
  }, [dbProducts, hiddenIds]);
  useEffect(() => {
    if (auth) localStorage.setItem("circuit_auth", JSON.stringify(auth));
    else localStorage.removeItem("circuit_auth");
  }, [auth]);

  const [route, setRoute] = useState(window.location.hash);
  useEffect(() => {
    const onHash = () => setRoute(window.location.hash);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const adminRoute = route === "#admin";
  const isAdmin = auth?.user.role === "admin";
  const goAdmin = () => {
    window.location.hash = "admin";
    window.scrollTo(0, 0);
  };
  const leaveAdmin = () => {
    window.history.pushState(null, "", window.location.pathname + window.location.search);
    setRoute("");
  };

  // If the saved login has expired (after 8 hours), log out and ask the person to log in again
  useEffect(() => {
    const expired = () => {
      setAuth(null);
      leaveAdmin();
      setModal("login");
    };
    window.addEventListener("circuit:expired", expired);
    return () => window.removeEventListener("circuit:expired", expired);
  }, []);  

  const upsertProduct = (p) => setDbProducts((list) => [...list.filter((x) => x.id !== p.id), withImg(p)]);
  const checkout = () => {
    setBagOpen(false);
    setModal(auth ? "checkout" : "login-checkout");
  };
  const removeProduct = (id) => {
    setDbProducts((list) => list.filter((x) => x.id !== id));
    if (id < 1000) setHiddenIds((h) => (h.includes(id) ? h : [...h, id]));
    setCart((c) => c.filter((i) => i.id !== id));
    showToast("Product deleted");
  };
  const sellClick = () => setModal(auth ? "sell" : "login-sell");
  const logout = () => {
    setAuth(null);
    setModal(null);
    leaveAdmin();
    showToast("You have logged out");
  };

  const openProduct = (p) => {
    scrollY.current = window.scrollY;
    setSelectedId(p.id);
  };
  const closeProduct = () => {
    setSelectedId(null);
    requestAnimationFrame(() => window.scrollTo(0, scrollY.current));
  };
  useEffect(() => {
    if (selectedId) window.scrollTo(0, 0);
  }, [selectedId]);
  /* ----- Bag ----- */
  const bagCount = cart.reduce((n, i) => n + i.qty, 0);
  const bagItems = cart.map((i) => ({ ...i, product: products.find((p) => p.id === i.id) })).filter((i) => i.product);

  const addToBag = (prod) => {
    setCart((c) =>
      c.some((i) => i.id === prod.id)
        ? c.map((i) => (i.id === prod.id ? { ...i, qty: i.qty + 1 } : i))
        : [...c, { id: prod.id, qty: 1 }]
    );
    setBagOpen(true);
  };
  const changeQty = (id, delta) =>
    setCart((c) => c.map((i) => (i.id === id ? { ...i, qty: i.qty + delta } : i)).filter((i) => i.qty > 0));
  const removeItem = (id) => setCart((c) => c.filter((i) => i.id !== id));

  useEffect(() => {
    if (!bagOpen) return;
    const onKey = (e) => e.key === "Escape" && setBagOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [bagOpen]);

  const toggle = (list, setList, value) =>
    setList(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  const selectCategory = (id) => {
    setCategory(id);
    setNetType("all");
  };

  const clearAll = () => {
    setQuery("");
    setInStockOnly(false);
    setPreorder(false);
    setPriceIds([]);
    setConnect([]);
    setCategory("all");
    setNetType("all");
  };

  const networkCount = (id) =>
    products.filter((p) => p.category === "networking" && (id === "all" || p.sub === id)).length;

  const visible = useMemo(() => {
    const ranges = PRICE_RANGES.filter((r) => priceIds.includes(r.id));
    const words = query.toLowerCase().split(/\s+/).filter(Boolean); // every word typed must match
    return products.filter((p) => {
      if (words.length && !words.every((w) => searchText(p).includes(w))) return false;
      if (category !== "all" && p.category !== category) return false;
      if (category === "networking" && netType !== "all" && p.sub !== netType) return false;
      if (inStockOnly && !p.inStock) return false;
      if (preorder && !p.preorder) return false;
      if (ranges.length && !ranges.some((r) => p.price >= r.min && p.price < r.max)) return false;
      if (connect.length && !connect.some((c) => p.connectivity.includes(c))) return false;
      return true;
    }).sort(SORTS[sort].fn);
  }, [products, query, category, netType, inStockOnly, preorder, priceIds, connect, sort]);

  const chips = [
    inStockOnly && { key: "stock", label: "In Stock Only", remove: () => setInStockOnly(false) },
    preorder && { key: "pre", label: "Pre-order Series 04", remove: () => setPreorder(false) },
    ...priceIds.map((id) => ({
      key: id,
      label: PRICE_RANGES.find((r) => r.id === id).label,
      remove: () => toggle(priceIds, setPriceIds, id),
    })),
    ...connect.map((c) => ({ key: c, label: c, remove: () => toggle(connect, setConnect, c) })),
  ].filter(Boolean);

  return (
    <div className="page">
      <style>{css}</style>

      <header className={adminRoute ? "account-bar account-bar-flow" : selected ? "account-bar account-bar-detail" : "account-bar"}>
        <div className="account-actions">
          {isAdmin && (
            <button className="bar-btn" onClick={goAdmin}>
              Admin
            </button>
          )}
          {(!auth || auth.user.role === "seller") && (
            <button className="bar-btn" onClick={sellClick}>
              Sell
            </button>
          )}
          {auth ? (
            <>
              <span className="who">
                <span className="who-dot" aria-hidden="true" />
                {displayName(auth.user)}
              </span>
              {!isAdmin && (
                <button className="bar-btn" onClick={() => setModal("orders")}>
                  Orders
                </button>
              )}
              <button className="bar-btn logout-btn" onClick={logout}>
                Log out
              </button>
            </>
          ) : (
            <button className="bar-btn" onClick={() => setModal("login")}>
              Log in
            </button>
          )}
          <span className="bar-sep" aria-hidden="true" />
          <button className="bag-fab" onClick={() => setBagOpen(true)} aria-label={`Open bag, ${bagCount} items`}>
            Bag <span className="bag-count">{bagCount}</span>
          </button>
        </div>
      </header>
      {toast && <div className="toast">{toast}</div>}

      <Bag
        open={bagOpen}
        items={bagItems}
        onClose={() => setBagOpen(false)}
        onQty={changeQty}
        onRemove={removeItem}
        onClear={() => setCart([])}
        onCheckout={checkout}
      />
      {modal?.startsWith("login") && (
        <LoginModal
          intent={modal === "login-sell" ? "sell" : ""}
          onClose={() => setModal(null)}
          onAuth={(data) => {
            setAuth(data);
            showToast(`Logged in as ${displayName(data.user)}`);
            if (modal === "login-checkout") {
              setModal("checkout"); // carry on with the purchase after logging in
            } else if (data.user.role === "admin") {
              setModal(null);
              goAdmin(); // admins land on their own page
            } else if (modal === "login-sell" && data.user.role !== "seller") {
              setModal(null);
              showToast("Only seller accounts can sell. Create a seller account to add products.");
            } else {
              setModal(modal === "login-sell" ? "sell" : null);
            }
          }}
        />
      )}
      {modal === "sell" && auth && (auth.user.role === "seller" || isAdmin) && (
        <SellModal
          title={isAdmin ? "Add a product" : "Sell a product"}
          defaultEmail={auth.user.username.includes("@") ? auth.user.username : ""}
          token={auth.token}
          onClose={() => setModal(null)}
          onAdded={upsertProduct}
          onLogout={logout}
        />
      )}
      {modal === "checkout" && auth && (
        <CheckoutModal items={bagItems} user={auth.user} token={auth.token} onClose={() => setModal(null)} onPlaced={() => setCart([])} />
      )}
      {modal === "orders" && auth && <MyOrdersModal token={auth.token} onClose={() => setModal(null)} />}
      {adminRoute ? (
        isAdmin ? (
          <AdminPage
            auth={auth}
            products={products}
            content={content}
            onBack={leaveAdmin}
            onAddProduct={() => setModal("sell")}
            onDeleted={removeProduct}
            onSaved={upsertProduct}
            onContent={setContent}
          />
        ) : (
          <AdminGate loggedIn={!!auth} onLogin={() => setModal("login")} onBack={leaveAdmin} />
        )
      ) : selected ? (
        <main className="container">
          <ProductDetail
            key={selected.id}
            product={selected}
            categoryLabel={CATEGORIES.find((c) => c.id === selected.category)?.label || ""}
            onBack={closeProduct}
            onAdd={addToBag}
          />
        </main>
      ) : (
      <main className="container">
        {content.banner && <div className="banner">{content.banner}</div>}
        <p className="mono muted crumbs crumbs-top">CATALOG / ALL ELECTRONIC DEVICES</p>
        <div className="title-row">
          <h1>{content.title || "All Electronic Devices"}</h1>
          <div className="title-tools">
            <span className="mono muted">{visible.length} PRODUCTS</span>
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort products">
              {Object.entries(SORTS).map(([k, s]) => (
                <option key={k} value={k}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="search">
          <svg className="search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            type="text"
            inputMode="search"
            autoComplete="off"
            placeholder="Search devices, brands, model numbers…"
            aria-label="Search products"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setQuery("")}
          />
          {query && (
            <button className="search-clear" onClick={() => setQuery("")} aria-label="Clear search">
              ✕
            </button>
          )}
        </div>

        <div className="tabs">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              className={`tab ${category === c.id ? "tab-active" : ""}`}
              onClick={() => selectCategory(c.id)}
            >
              {c.label} ({c.count})
            </button>
          ))}
        </div>

        {category === "networking" && (
          <div className="tabs subtabs" role="group" aria-label="Networking types">
            {NETWORK_TYPES.map((t) => (
              <button
                key={t.id}
                className={`tab tab-sub ${netType === t.id ? "tab-active" : ""}`}
                onClick={() => setNetType(t.id)}
              >
                {t.label} ({networkCount(t.id)})
              </button>
            ))}
          </div>
        )}
        <hr className="rule" />

        <div className="layout">
          {/* Filters */}
          <aside className="filters">
            <div className="filters-head">
              <h2>Filters</h2>
              <button className="link" onClick={clearAll}>
                Clear all
              </button>
            </div>

            <div className="fgroup">
              <h3>Availability</h3>
              <label className="check">
                <input type="checkbox" checked={inStockOnly} onChange={() => setInStockOnly(!inStockOnly)} />
                <span>In stock &amp; ready to ship</span>
              </label>
              <label className="check">
                <input type="checkbox" checked={preorder} onChange={() => setPreorder(!preorder)} />
                <span>Pre-order Series 04</span>
              </label>
            </div>

            <div className="fgroup">
              <h3>Price Range</h3>
              {PRICE_RANGES.map((r) => (
                <label key={r.id} className="check">
                  <input
                    type="checkbox"
                    checked={priceIds.includes(r.id)}
                    onChange={() => toggle(priceIds, setPriceIds, r.id)}
                  />
                  <span className="mono">{r.label}</span>
                </label>
              ))}
            </div>

            <div className="fgroup last">
              <h3>Connectivity</h3>
              {CONNECTIVITY.map((c) => (
                <label key={c} className="check">
                  <input type="checkbox" checked={connect.includes(c)} onChange={() => toggle(connect, setConnect, c)} />
                  <span>{c}</span>
                </label>
              ))}
            </div>
          </aside>

          {/* Grid */}
          <section>
            {chips.length > 0 && (
              <div className="chips">
                {chips.map((c) => (
                  <span className="chip" key={c.key}>
                    {c.label}
                    <button onClick={c.remove} aria-label={`Remove ${c.label}`}>
                      ✕
                    </button>
                  </span>
                ))}
              </div>
            )}

            {visible.length ? (
              <div className="grid">
                {visible.map((p) => (
                  <ProductCard key={p.id} product={p} onAdd={addToBag} onOpen={openProduct} />
                ))}
              </div>
            ) : (
              <div className="empty">
                <p>{query.trim() ? `No devices match “${query.trim()}”.` : "No devices match these filters."}</p>
                <button className="btn-main" onClick={clearAll}>
                  Clear all filters
                </button>
              </div>
            )}
          </section>
        </div>
      </main>
      )}

      <Footer />
    </div>
  );
}

/* ---------- Styles ---------- */
const css = `
@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');

body{margin:0;background:#000}
.page{position:relative;font-family:'Outfit',system-ui,sans-serif;background:#000;color:#f2f2f2;color-scheme:dark;min-height:100vh;width:100%}
.page *{box-sizing:border-box}
.page a{color:inherit;text-decoration:none}
.page :focus-visible{outline:2px solid #fff;outline-offset:2px}
.mono{font-family:'JetBrains Mono',ui-monospace,monospace}
.muted{color:#aaa}

.container{padding:32px clamp(20px,3vw,48px) 80px}
.crumbs{font-size:12px;letter-spacing:.06em;margin:0 0 6px}
.crumbs-top{min-height:44px;display:flex;align-items:center;margin-bottom:12px}
.title-row{display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:16px}
h1{font-size:44px;line-height:1.1;font-weight:600;letter-spacing:-.02em;margin:0}
.title-tools{display:flex;align-items:center;gap:20px;font-size:12px}
.title-tools select{height:36px;border:1px solid #2a2a2a;border-radius:8px;background:#111;color:#f2f2f2;padding:0 12px;font:500 14px 'Outfit',sans-serif;cursor:pointer}

.tabs{display:flex;flex-wrap:wrap;gap:10px;margin-top:24px}
.subtabs{margin-top:14px}
.tab{border:1px solid #2a2a2a;background:#111;color:#f2f2f2;border-radius:999px;padding:10px 18px;font:500 14px 'Outfit',sans-serif;cursor:pointer}
.tab-sub{padding:7px 14px;font-size:13px;background:#000}
.tab:hover{border-color:#fff}
.tab-active{background:#fff;color:#000;border-color:#fff}
.search{position:relative;width:min(420px,100%);margin:24px auto 0}
.search input{width:100%;height:44px;background:#111;border:1px solid #2a2a2a;border-radius:999px;color:#f2f2f2;padding:0 48px;font:15px 'Outfit',sans-serif}
.search input::placeholder{color:#888}
.search input:focus{border-color:#fff;outline:none}
.search-icon{position:absolute;left:18px;top:50%;transform:translateY(-50%);color:#888;pointer-events:none}
.search-clear{position:absolute;right:14px;top:50%;transform:translateY(-50%);width:28px;height:28px;border:0;border-radius:50%;background:#1c1c1c;color:#f2f2f2;font-size:12px;cursor:pointer}
.search-clear:hover{background:#333}
.rule{border:0;border-top:1px solid #2a2a2a;margin:28px 0}

.layout{display:grid;grid-template-columns:284px 1fr;gap:32px;align-items:start}
.filters{background:#111;border:1px solid #2a2a2a;border-radius:14px;padding:20px}
.filters-head{display:flex;justify-content:space-between;align-items:center;padding-bottom:16px;border-bottom:1px solid #2a2a2a}
.filters-head h2{font-size:18px;font-weight:600;margin:0}
.link{background:none;border:0;color:#f2f2f2;font:500 12px 'JetBrains Mono',monospace;text-decoration:underline;cursor:pointer}
.fgroup{padding:16px 0;border-bottom:1px solid #2a2a2a}
.fgroup.last{border-bottom:0;padding-bottom:0}
.fgroup h3{font-size:14px;font-weight:600;margin:0 0 12px}
.check{display:flex;align-items:center;gap:12px;font-size:14px;margin-bottom:12px;cursor:pointer}
.check:last-child{margin-bottom:0}
.check input{appearance:none;width:18px;height:18px;border:1.5px solid #888;border-radius:50%;background:transparent;display:grid;place-items:center;margin:0;cursor:pointer;flex:none}
.check input:checked{background:#fff;border-color:#fff}
.check input:checked::after{content:'';width:8px;height:4px;border-left:2px solid #000;border-bottom:2px solid #000;transform:rotate(-45deg) translate(1px,-1px)}
.check .mono{font-size:13px}

.chips{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:20px}
.chip{display:inline-flex;align-items:center;gap:10px;background:#1c1c1c;border-radius:999px;padding:8px 14px;font-size:14px;font-weight:500}
.chip button{background:none;border:0;cursor:pointer;font-size:12px;padding:0;color:#f2f2f2}

.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:20px}
.card{background:#111;border:1px solid #2a2a2a;border-radius:18px;padding:16px;display:flex;flex-direction:column}
.card:hover{border-color:#555}
.card-img{aspect-ratio:1/1;background:#1c1c1c;border-radius:12px;overflow:hidden;display:grid;place-items:center;margin-bottom:16px}
.card-img img{width:100%;height:100%;object-fit:cover;filter:brightness(.9)}
.img-placeholder{font:500 13px 'JetBrains Mono',monospace;color:#777}
.card-meta{display:flex;justify-content:space-between;align-items:center;font-size:12px;letter-spacing:.04em}
.pill{font:600 11px 'Outfit',sans-serif;padding:3px 10px;border-radius:999px}
.pill-green{background:#2e7d32;color:#fff}
.pill-light{background:#fff;color:#000}
.card-title{font-size:17px;font-weight:600;margin:8px 0 4px}
.card-specs{font-size:12px;margin:0 0 16px}
.card-foot{margin-top:auto;border-top:1px solid #2a2a2a;padding-top:16px;display:flex;justify-content:space-between;align-items:center}
.price{font-weight:500;font-size:14px}
.btn-main{background:#fff;color:#000;border:0;border-radius:8px;padding:10px 18px;font:600 14px 'Outfit',sans-serif;cursor:pointer}
.btn-main:hover{background:#ddd}
.empty{text-align:center;padding:60px 0;display:flex;flex-direction:column;align-items:center;gap:16px}

.footer{background:#0a0a0a;border-top:1px solid #2a2a2a;padding:56px clamp(20px,3vw,48px) 64px}
.footer-inner{display:grid;grid-template-columns:1.2fr 1fr 1fr 1.2fr;gap:32px}
.footer-logo{font-size:18px;font-weight:500;letter-spacing:.04em;margin-bottom:14px}
.footer-copy{font-size:14px;line-height:1.5;margin:0;max-width:260px}
.footer h4{font-size:14px;font-weight:600;margin:0 0 16px}
.footer a{display:block;font-size:14px;margin-bottom:12px;color:#eee}
.join{display:flex;gap:12px}
.join input{flex:1;min-width:0;background:#111;border:1px solid #333;border-radius:10px;color:#fff;padding:0 14px;height:40px;font:14px 'Outfit',sans-serif}
.join input::placeholder{color:#888}

.card{cursor:pointer}
.card-link{background:none;border:0;color:inherit;font:inherit;padding:0;text-align:left;cursor:pointer}
.card-link:hover{text-decoration:underline}
.photo{width:100%;height:100%;object-fit:cover;display:block}

.detail-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:24px}
.detail{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:32px;align-items:start;margin-top:12px}
.gallery-main{aspect-ratio:1/1;background:#1c1c1c;border:1px solid #2a2a2a;border-radius:28px;overflow:hidden;display:grid;place-items:center}
.gallery-main .photo{filter:brightness(.92)}
.thumbs{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:16px}
.thumb{aspect-ratio:1/1;border:1.5px solid #2a2a2a;border-radius:18px;background:#1c1c1c;padding:0;overflow:hidden;cursor:pointer;display:grid;place-items:center}
.thumb:hover{border-color:#777}
.thumb-active{border-color:#fff}
.thumb .photo{filter:brightness(.9)}
.panel{background:#111;border:1px solid #2a2a2a;border-radius:28px;padding:32px}
.panel-top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.rating{font-size:12px}
.d-title{font-size:40px;line-height:1.1;font-weight:600;letter-spacing:-.02em;margin:18px 0 12px}
.d-desc{font-size:15px;line-height:1.55;color:#ccc;margin:0 0 20px}
.d-price{font:600 28px 'JetBrains Mono',monospace;margin:0 0 24px;padding-bottom:24px;border-bottom:1px solid #2a2a2a}
.d-group{margin-bottom:22px}
.d-group h3{font-size:14px;font-weight:600;margin:0 0 12px}
.opts{display:flex;flex-wrap:wrap;gap:10px}
.opt{border:1px solid #2a2a2a;background:#000;color:#f2f2f2;border-radius:999px;padding:10px 18px;font:500 14px 'Outfit',sans-serif;cursor:pointer}
.opt:hover{border-color:#fff}
.opt-active{background:#fff;color:#000;border-color:#fff}
.care{display:flex;align-items:center;gap:14px;border:1px solid #2a2a2a;background:#000;border-radius:16px;padding:14px 16px;cursor:pointer}
.care-on{border-color:#fff}
.care input{appearance:none;width:18px;height:18px;border:1.5px solid #888;border-radius:50%;background:transparent;display:grid;place-items:center;margin:0;cursor:pointer;flex:none}
.care input:checked{background:#fff;border-color:#fff}
.care input:checked::after{content:'';width:8px;height:4px;border-left:2px solid #000;border-bottom:2px solid #000;transform:rotate(-45deg) translate(1px,-1px)}
.care-text{display:flex;flex-direction:column;gap:2px;flex:1;font-size:14px}
.care-text .muted{font-size:13px}
.care .mono{font-size:13px}
.btn-wide{width:100%;padding:16px 18px;font-size:16px;border-radius:999px}
.d-note{font-size:12px;text-align:center;margin:12px 0 0}
.specs{display:grid;grid-template-columns:1fr 1fr;gap:20px 24px;margin-top:28px;padding-top:24px;border-top:1px solid #2a2a2a}
.spec{display:flex;flex-direction:column;gap:6px;padding-bottom:10px;border-bottom:1px solid #2a2a2a;font-size:14px}
.spec .mono{font-size:11px;letter-spacing:.06em}

.bag-fab{position:static;flex:none;margin:0;display:flex;align-items:center;gap:10px;background:#fff;color:#000;border:0;border-radius:999px;padding:10px 18px;font:600 14px 'Outfit',sans-serif;cursor:pointer}
.bag-count{background:#000;color:#fff;font-size:12px;min-width:20px;height:20px;border-radius:10px;display:grid;place-items:center;padding:0 5px}
.account-bar{position:absolute;top:32px;right:clamp(20px,3vw,48px);z-index:30;display:flex;justify-content:flex-end}
.account-bar-detail{top:32px}
.account-bar-flow{position:static;padding:16px clamp(20px,3vw,48px) 0}
.account-actions{display:flex;align-items:flex-start;flex-wrap:nowrap;justify-content:flex-end;gap:12px 20px}
/* every item is exactly 40px tall and starts at the same height, so Sell, Log in and Bag always share one line */
.account-actions>*{position:relative!important;top:0!important;bottom:auto!important;left:auto!important;right:auto!important;transform:none!important;margin:0!important;flex:none;height:40px;box-sizing:border-box}
.bar-sep{width:1px;height:28px!important;background:#444;margin:6px 6px 0!important}
.bar-btn{background:#111;color:#f2f2f2;border:1px solid #2a2a2a;border-radius:999px;padding:10px 18px;font:600 14px 'Outfit',sans-serif;cursor:pointer}
.bar-btn:hover{border-color:#fff}
.who{display:inline-flex;align-items:center;gap:8px;max-width:240px;border:1px solid #2a2a2a;background:#000;border-radius:999px;padding:10px 16px;font:500 12px 'JetBrains Mono',monospace;color:#ccc;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.who-dot{width:8px;height:8px;border-radius:50%;background:#2e7d32;flex:none}
.logout-btn{background:#000;color:#ff8a80;border-color:#7a3b3b}
.logout-btn:hover{background:#2a1212;border-color:#ff8a80}
.toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#fff;color:#000;padding:10px 18px;border-radius:999px;font:600 14px 'Outfit',sans-serif;z-index:80}
.overlay{position:fixed;inset:0;background:rgba(0,0,0,.6);opacity:0;pointer-events:none;transition:opacity .25s;z-index:40}
.overlay-on{opacity:1;pointer-events:auto}
.bag{position:fixed;top:0;right:0;bottom:0;width:min(420px,100%);background:#111;border-left:1px solid #2a2a2a;z-index:50;display:flex;flex-direction:column;transform:translateX(100%);visibility:hidden;transition:transform .25s,visibility .25s}
.bag-open{transform:translateX(0);visibility:visible}
.bag-head{display:flex;justify-content:space-between;align-items:center;padding:20px 24px;border-bottom:1px solid #2a2a2a}
.bag-head h2{font-size:20px;font-weight:600;margin:0}
.bag-list{flex:1;overflow-y:auto;padding:8px 24px}
.bag-item{display:grid;grid-template-columns:72px 1fr auto;gap:14px;padding:16px 0;border-bottom:1px solid #2a2a2a}
.bag-thumb{width:72px;height:72px;border-radius:12px;background:#1c1c1c;overflow:hidden;display:grid;place-items:center;flex:none}
.bag-thumb .photo{width:100%;height:100%;object-fit:cover}
.bag-info{display:flex;flex-direction:column;gap:4px;min-width:0}
.bag-name{font-size:15px;font-weight:600}
.bag-sku{font-size:11px}
.qty{display:inline-flex;align-items:center;gap:12px;margin-top:6px;border:1px solid #2a2a2a;border-radius:999px;padding:2px 6px;width:fit-content}
.qty button{background:none;border:0;color:#f2f2f2;font-size:16px;width:24px;height:24px;cursor:pointer}
.qty .mono{font-size:13px;min-width:14px;text-align:center}
.bag-side{display:flex;flex-direction:column;align-items:flex-end;justify-content:space-between;font-size:14px}
.bag-foot{padding:20px 24px 24px;border-top:1px solid #2a2a2a;display:flex;flex-direction:column;gap:12px}
.bag-row{display:flex;justify-content:space-between;font-size:16px;font-weight:600}
.bag-note{font-size:12px;margin:0}
.bag-clear{align-self:center}
.bag-empty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px}

.banner{background:#fff;color:#000;border-radius:12px;padding:12px 18px;font-weight:500;margin-bottom:20px}
.modal{position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:60;display:grid;place-items:center;padding:16px}
.dialog{background:#111;border:1px solid #2a2a2a;border-radius:24px;padding:28px;width:min(460px,100%);max-height:90vh;overflow-y:auto}
.dialog-wide{width:min(940px,100%)}
.dialog-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px}
.dialog-head h2{font-size:24px;font-weight:600;margin:0}
.form{display:flex;flex-direction:column;gap:16px}
.field{display:flex;flex-direction:column;gap:8px}
.field .mono{font-size:11px;letter-spacing:.06em}
.field input,.field select,.admin-search,.admin-row input[type=text],.admin-main input,.admin-price{background:#000;border:1px solid #2a2a2a;border-radius:10px;color:#f2f2f2;padding:0 14px;height:42px;font:14px 'Outfit',sans-serif;min-width:0}
.field input:focus,.field select:focus{border-color:#fff;outline:none}
.form-error{color:#ff8a80;font-size:14px;margin:0}
.form-switch{align-self:center}
.btn-main:disabled{opacity:.4;cursor:not-allowed}
.step-label{font-size:11px;letter-spacing:.06em;margin:0 0 16px}
.co-lines{display:flex;flex-direction:column;gap:10px;border:1px solid #2a2a2a;border-radius:16px;padding:14px 16px;background:#000}
.co-line{display:flex;justify-content:space-between;gap:12px;font-size:14px}
.co-line .mono{font-size:13px;white-space:nowrap}
.co-total{border-top:1px solid #2a2a2a;padding-top:10px;font-weight:600;font-size:15px}
.pill-red{background:#7a3b3b;color:#ffd7d3}
.orders-list{display:flex;flex-direction:column;gap:14px}
.order-card{border:1px solid #2a2a2a;border-radius:16px;padding:16px;background:#000;display:flex;flex-direction:column;gap:10px}
.order-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.order-meta{font-size:12px;line-height:1.6;margin:0}
.order-status{height:36px;border:1px solid #2a2a2a;border-radius:8px;background:#111;color:#f2f2f2;padding:0 10px;font:500 13px 'Outfit',sans-serif;cursor:pointer}
.btn-danger{background:#000;color:#ff8a80;border:1px solid #7a3b3b}
.btn-danger:hover{background:#2a1212}
.btn-danger-on{background:#ff8a80;color:#000;border-color:#ff8a80}
.btn-danger-on:hover{background:#ff6f64}
.file-btn{display:inline-flex;align-items:center;justify-content:center;border:1px dashed #555;border-radius:10px;padding:10px 14px;font:500 13px 'Outfit',sans-serif;cursor:pointer;color:#f2f2f2;text-align:center}
.file-btn:hover{border-color:#fff}
.sell-preview{width:100%;max-height:220px;object-fit:cover;border-radius:12px;margin-top:4px}
.admin-h{font-size:16px;font-weight:600;margin:24px 0 12px}
.admin-actions{display:flex;align-items:center;gap:14px}
.admin-search{width:100%;margin-bottom:12px}
.admin-list{display:flex;flex-direction:column}
.admin-row{display:grid;grid-template-columns:72px minmax(0,1fr) 110px auto auto auto;gap:12px;align-items:center;padding:12px 0;border-top:1px solid #2a2a2a}
.admin-main{display:flex;flex-direction:column;gap:6px;min-width:0}
.admin-main .mono{font-size:11px}
.admin-msg{grid-column:2/-1;font-size:12px}

.admin-grid{display:grid;gap:24px;margin-top:24px}
.admin-h.first{margin-top:0}
.stats{display:flex;flex-wrap:wrap;gap:16px;margin-top:24px}
.stat{background:#111;border:1px solid #2a2a2a;border-radius:18px;padding:18px 24px;display:flex;flex-direction:column;gap:8px;min-width:200px}
.stat .mono{font-size:11px;letter-spacing:.06em}
.stat strong{font-size:32px;font-weight:600}
.stat-add{margin-left:auto;align-self:center;padding:14px 22px;border-radius:999px}
.type-hint{font-size:11px;margin:0;line-height:1.5}
.gate{max-width:480px;margin:80px auto;text-align:center;display:flex;flex-direction:column;align-items:center;gap:16px}

.google-slot{display:flex;justify-content:center;min-height:44px}
.google-btn{display:flex;align-items:center;justify-content:center;gap:12px;width:100%;height:44px;background:#fff;color:#000;border:0;border-radius:999px;font:600 14px 'Outfit',sans-serif;cursor:pointer}
.google-btn:hover{background:#ddd}
.or-divider{display:flex;align-items:center;gap:12px}
.or-divider::before,.or-divider::after{content:'';flex:1;border-top:1px solid #2a2a2a}
.or-divider .mono{font-size:11px;letter-spacing:.06em}

@media (max-width:1100px){
  .account-bar{position:static;padding:16px clamp(20px,3vw,48px) 0}
  .account-actions{flex-wrap:wrap;align-items:center}
  .crumbs-top{min-height:0;display:block;margin-bottom:6px}
}
@media (max-width:1000px){
  .layout,.detail{grid-template-columns:1fr}
  .footer-inner{grid-template-columns:1fr 1fr}
}
@media (max-width:620px){
  h1{font-size:32px}
  .panel{padding:22px}
  .d-title{font-size:30px}
  .specs{grid-template-columns:1fr}
  .admin-row{grid-template-columns:72px minmax(0,1fr)}
  .admin-msg{grid-column:1/-1}
  .bar-sep{display:none}
}
`;