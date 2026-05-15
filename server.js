const path = require("path");
const fs = require("fs/promises");
const express = require("express");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const STORE_PATH = path.join(ROOT, "data", "store.json");

const defaultStore = () => ({
  contacts: [],
  newsletter: [],
  schemeApplications: [],
  dashboardAcknowledgments: [],
  marketplaceInquiries: [],
  marketplaceConnections: [],
  communityPosts: [],
  articleViews: [],
  videoPlays: [],
});

async function loadStore() {
  try {
    const raw = await fs.readFile(STORE_PATH, "utf8");
    return { ...defaultStore(), ...JSON.parse(raw) };
  } catch {
    return defaultStore();
  }
}

async function saveStore(store) {
  await fs.mkdir(path.dirname(STORE_PATH), { recursive: true });
  await fs.writeFile(STORE_PATH, JSON.stringify(store, null, 2), "utf8");
}

app.use(cors());
app.use(express.json({ limit: "64kb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "AgriSmart API" });
});

const seedCommunity = [
  { id: "s1", author: "Ravi", body: "Best fungicide for early blight on tomatoes?", at: "2m ago", bot: false },
  { id: "s2", author: "AgriSmart Bot", body: "Try copper-based protectants—see advisory for dosage.", at: "", bot: true },
  { id: "s3", author: "Meena", body: "Anyone selling drip parts near Indore?", at: "14m ago", bot: false },
];

app.get("/api/community", async (_req, res) => {
  const store = await loadStore();
  const merged = [...seedCommunity, ...store.communityPosts];
  res.json({ posts: merged });
});

app.post("/api/community", async (req, res) => {
  const body = (req.body && String(req.body.body || "").trim()) || "";
  if (!body || body.length > 2000) {
    return res.status(400).json({ error: "Message required (max 2000 chars)" });
  }
  const store = await loadStore();
  const post = {
    id: "c" + Date.now(),
    author: "You",
    body,
    at: "just now",
    bot: false,
  };
  store.communityPosts.push(post);
  await saveStore(store);
  res.json({ ok: true, post });
});

app.post("/api/contact", async (req, res) => {
  const { name, email, phone, message } = req.body || {};
  if (!name || !email) {
    return res.status(400).json({ error: "Name and email are required" });
  }
  const store = await loadStore();
  store.contacts.push({
    id: "ct" + Date.now(),
    name: String(name).slice(0, 200),
    email: String(email).slice(0, 200),
    phone: phone ? String(phone).slice(0, 50) : "",
    message: message ? String(message).slice(0, 5000) : "",
    createdAt: new Date().toISOString(),
  });
  await saveStore(store);
  res.json({ ok: true, id: store.contacts[store.contacts.length - 1].id });
});

app.post("/api/newsletter", async (req, res) => {
  const email = (req.body && String(req.body.email || "").trim()) || "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Valid email required" });
  }
  const store = await loadStore();
  store.newsletter.push({ email, createdAt: new Date().toISOString() });
  await saveStore(store);
  res.json({ ok: true });
});

app.post("/api/scheme-apply", async (req, res) => {
  const scheme = (req.body && String(req.body.scheme || "").trim()) || "";
  if (!scheme) return res.status(400).json({ error: "Scheme name required" });
  const store = await loadStore();
  store.schemeApplications.push({
    id: "sc" + Date.now(),
    scheme: scheme.slice(0, 200),
    createdAt: new Date().toISOString(),
  });
  await saveStore(store);
  res.json({ ok: true, reference: store.schemeApplications[store.schemeApplications.length - 1].id });
});

app.post("/api/dashboard-ack", async (_req, res) => {
  const store = await loadStore();
  store.dashboardAcknowledgments.push({ at: new Date().toISOString() });
  await saveStore(store);
  res.json({ ok: true, count: store.dashboardAcknowledgments.length });
});

app.post("/api/marketplace-inquiry", async (req, res) => {
  const product = (req.body && String(req.body.product || "").trim()) || "";
  if (!product) return res.status(400).json({ error: "Product required" });
  const store = await loadStore();
  store.marketplaceInquiries.push({
    id: "mi" + Date.now(),
    product: product.slice(0, 200),
    note: req.body.note ? String(req.body.note).slice(0, 500) : "",
    createdAt: new Date().toISOString(),
  });
  await saveStore(store);
  res.json({ ok: true });
});

app.post("/api/marketplace-connect", async (req, res) => {
  const { role, name } = req.body || {};
  if (!role || !name) return res.status(400).json({ error: "role and name required" });
  const store = await loadStore();
  store.marketplaceConnections.push({
    id: "mc" + Date.now(),
    role: String(role).slice(0, 50),
    name: String(name).slice(0, 200),
    createdAt: new Date().toISOString(),
  });
  await saveStore(store);
  res.json({ ok: true });
});

app.post("/api/article-view", async (req, res) => {
  const slug = (req.body && String(req.body.slug || "").trim()) || "";
  if (!slug) return res.status(400).json({ error: "slug required" });
  const store = await loadStore();
  store.articleViews.push({ slug: slug.slice(0, 120), at: new Date().toISOString() });
  await saveStore(store);
  res.json({
    ok: true,
    title: slug === "drip" ? "Drip irrigation on a budget" : "Soil microbiome basics",
    excerpt: "This is a demo article. Your view was logged on the server.",
  });
});

app.post("/api/video-play", async (_req, res) => {
  const store = await loadStore();
  store.videoPlays.push({ at: new Date().toISOString() });
  await saveStore(store);
  res.json({ ok: true, title: "Field Notes — Episode 12", note: "Playback would start here in a full app." });
});

app.get("/api/legal", (req, res) => {
  const page = String(req.query.page || "privacy").toLowerCase();
  const text =
    page === "terms"
      ? "Terms of use (demo): By using AgriSmart you agree to these placeholder terms. Replace with real legal copy before production."
      : "Privacy policy (demo): We collect submissions you send through this site for demonstration only. Data is stored locally in data/store.json on this machine.";
  res.json({ page, text });
});

app.use(express.static(ROOT, { index: "index.html", extensions: ["html"] }));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Server error" });
});

app.listen(PORT, () => {
  console.log(`AgriSmart server http://localhost:${PORT}`);
});
