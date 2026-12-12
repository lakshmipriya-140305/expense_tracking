const $ = (id) => document.getElementById(id);
const fmt = (n) => "₹" + Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

let expenses = [];
let categories = [];

async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

async function init() {
  categories = await api("/api/categories");
  $("category").innerHTML = categories.map((c) => `<option>${c}</option>`).join("");
  $("filter").innerHTML = `<option value="">All categories</option>` +
    categories.map((c) => `<option>${c}</option>`).join("");
  $("date").value = new Date().toISOString().slice(0, 10);
  await refresh();
}

async function refresh() {
  expenses = await api("/api/expenses");
  render();
}

function render() {
  const filter = $("filter").value;
  const visible = filter ? expenses.filter((e) => e.category === filter) : expenses;

  $("total").textContent = fmt(visible.reduce((s, e) => s + e.amount, 0));
  $("empty").hidden = visible.length > 0;

  $("list").innerHTML = visible.map((e) => `
    <li>
      <div>
        <div>${escapeHtml(e.title)}</div>
        <div class="meta">${e.category} · ${e.date}</div>
      </div>
      <span class="amt">${fmt(e.amount)}</span>
      <span>
        <button class="ghost" data-edit="${e.id}">Edit</button>
        <button class="del" data-del="${e.id}">Delete</button>
      </span>
    </li>`).join("");

  // category breakdown (always across all expenses)
  const totals = {};
  expenses.forEach((e) => (totals[e.category] = (totals[e.category] || 0) + e.amount));
  const max = Math.max(1, ...Object.values(totals));
  $("breakdown").innerHTML = Object.entries(totals)
    .sort((a, b) => b[1] - a[1])
    .map(([c, v]) => `<div class="bar-row"><span>${c}</span>
      <div class="bar"><i style="width:${(v / max) * 100}%"></i></div><b>${fmt(v)}</b></div>`)
    .join("");
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function resetForm() {
  $("form").reset();
  $("editId").value = "";
  $("date").value = new Date().toISOString().slice(0, 10);
  $("submitBtn").textContent = "Add expense";
  $("cancelBtn").hidden = true;
  $("error").textContent = "";
}

$("form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const body = {
    title: $("title").value, amount: $("amount").value,
    category: $("category").value, date: $("date").value,
  };
  const id = $("editId").value;
  try {
    await api(id ? `/api/expenses/${id}` : "/api/expenses", { method: id ? "PUT" : "POST", body });
    resetForm();
    await refresh();
  } catch (err) {
    $("error").textContent = err.message;
  }
});

$("cancelBtn").addEventListener("click", resetForm);
$("filter").addEventListener("change", render);

$("list").addEventListener("click", async (ev) => {
  const del = ev.target.dataset.del, edit = ev.target.dataset.edit;
  if (del) {
    await api(`/api/expenses/${del}`, { method: "DELETE" });
    await refresh();
  } else if (edit) {
    const e = expenses.find((x) => x.id === edit);
    $("editId").value = e.id;
    $("title").value = e.title;
    $("amount").value = e.amount;
    $("category").value = e.category;
    $("date").value = e.date;
    $("submitBtn").textContent = "Save changes";
    $("cancelBtn").hidden = false;
    $("title").focus();
  }
});

init();
