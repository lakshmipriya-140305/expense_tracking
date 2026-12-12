const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, "expenses.json");

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// ---- tiny JSON-file "database" ----
function load() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, "utf8")); }
  catch { return []; }
}
function save(items) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(items, null, 2));
}

const CATEGORIES = ["Food", "Transport", "Bills", "Shopping", "Health", "Other"];

function validate(body) {
  const title = String(body.title || "").trim();
  const amount = Number(body.amount);
  const category = CATEGORIES.includes(body.category) ? body.category : "Other";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : new Date().toISOString().slice(0, 10);
  if (!title) return { error: "Title is required" };
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Amount must be a positive number" };
  return { value: { title, amount: Math.round(amount * 100) / 100, category, date } };
}

// ---- REST API ----
app.get("/api/expenses", (req, res) => {
  const items = load().sort((a, b) => b.date.localeCompare(a.date));
  res.json(items);
});

app.post("/api/expenses", (req, res) => {
  const { value, error } = validate(req.body);
  if (error) return res.status(400).json({ error });
  const items = load();
  const expense = { id: crypto.randomUUID(), ...value };
  items.push(expense);
  save(items);
  res.status(201).json(expense);
});

app.put("/api/expenses/:id", (req, res) => {
  const { value, error } = validate(req.body);
  if (error) return res.status(400).json({ error });
  const items = load();
  const i = items.findIndex((e) => e.id === req.params.id);
  if (i === -1) return res.status(404).json({ error: "Not found" });
  items[i] = { id: items[i].id, ...value };
  save(items);
  res.json(items[i]);
});

app.delete("/api/expenses/:id", (req, res) => {
  const items = load();
  const next = items.filter((e) => e.id !== req.params.id);
  if (next.length === items.length) return res.status(404).json({ error: "Not found" });
  save(next);
  res.status(204).end();
});

app.get("/api/categories", (req, res) => res.json(CATEGORIES));

app.listen(PORT, () => console.log(`Expense tracker running at http://localhost:${PORT}`));
