const STORAGE_KEY = "order-desk-data-v1";

const sampleData = {
  retailers: [
    { id: "r1", name: "Shree Ganesh Stores", area: "Station Road", outstanding: 18450 },
    { id: "r2", name: "Modern Mart", area: "Market Yard", outstanding: 7200 },
    { id: "r3", name: "City Provision", area: "Main Bazaar", outstanding: 12680 }
  ],
  skus: [
    { id: "s1", name: "Tea Premium 250g", company: "North Leaf", rate: 148, stock: 120 },
    { id: "s2", name: "Tea Premium 500g", company: "North Leaf", rate: 286, stock: 72 },
    { id: "s3", name: "Soap Fresh 100g", company: "BrightCare", rate: 32, stock: 540 },
    { id: "s4", name: "Detergent 1kg", company: "BrightCare", rate: 118, stock: 96 },
    { id: "s5", name: "Biscuits Family Pack", company: "Daily Bite", rate: 54, stock: 220 }
  ],
  orders: [
    {
      id: "o1001",
      date: todayKey(),
      retailerId: "r1",
      status: "New",
      lines: [
        { skuId: "s1", qty: 12, rate: 148 },
        { skuId: "s3", qty: 24, rate: 32 }
      ]
    },
    {
      id: "o1002",
      date: todayKey(),
      retailerId: "r2",
      status: "Packed",
      lines: [
        { skuId: "s2", qty: 8, rate: 286 },
        { skuId: "s5", qty: 18, rate: 54 }
      ]
    }
  ],
  collections: [
    { id: "c1", date: todayKey(), retailerId: "r3", amount: 5000, mode: "UPI" }
  ]
};

let data = loadData();
let cart = [];

const views = {
  dashboard: ["Dashboard", "Today's order, collection, and packing position."],
  orders: ["Orders", "Book retailer orders and track order status."],
  collections: ["Collections", "Post cash, UPI, cheque, or bank receipts."],
  packing: ["Packing", "Consolidated godown list for open orders."],
  billing: ["Billing", "Packed orders waiting for invoice creation."],
  master: ["Master", "Retailer and SKU setup."]
};

document.addEventListener("DOMContentLoaded", () => {
  wireEvents();
  refresh();
});

function wireEvents() {
  document.querySelectorAll(".nav-item").forEach((button) => {
    button.addEventListener("click", () => showView(button.dataset.view));
  });

  document.querySelectorAll("[data-jump]").forEach((button) => {
    button.addEventListener("click", () => showView(button.dataset.jump));
  });

  document.querySelectorAll("[data-open-order]").forEach((button) => {
    button.addEventListener("click", () => showView("orders"));
  });

  document.getElementById("addSku").addEventListener("click", addSkuToCart);
  document.getElementById("clearCart").addEventListener("click", () => {
    cart = [];
    renderCart();
  });
  document.getElementById("saveOrder").addEventListener("click", saveOrder);
  document.getElementById("saveCollection").addEventListener("click", saveCollection);
  document.getElementById("orderStatusFilter").addEventListener("change", renderOrders);
  document.getElementById("exportBilling").addEventListener("click", exportBillingCsv);
  document.getElementById("printPacking").addEventListener("click", () => window.print());
  document.getElementById("resetSample").addEventListener("click", resetSample);
  document.getElementById("retailerForm").addEventListener("submit", addRetailer);
  document.getElementById("skuForm").addEventListener("submit", addSku);
}

function showView(name) {
  document.querySelectorAll(".view").forEach((view) => view.classList.remove("active"));
  document.getElementById(`${name}View`).classList.add("active");
  document.querySelectorAll(".nav-item").forEach((item) => {
    item.classList.toggle("active", item.dataset.view === name);
  });
  document.getElementById("viewTitle").textContent = views[name][0];
  document.getElementById("viewSubtitle").textContent = views[name][1];
  refresh();
}

function refresh() {
  saveData();
  fillSelectors();
  renderDashboard();
  renderOrders();
  renderCollections();
  renderPacking();
  renderBilling();
  renderMaster();
  renderCart();
}

function fillSelectors() {
  const retailerOptions = data.retailers
    .map((retailer) => `<option value="${retailer.id}">${retailer.name} - ${retailer.area}</option>`)
    .join("");
  document.getElementById("orderRetailer").innerHTML = retailerOptions;
  document.getElementById("collectionRetailer").innerHTML = retailerOptions;
  document.getElementById("skuPicker").innerHTML = data.skus
    .map((sku) => `<option value="${sku.id}">${sku.name} - Rs ${sku.rate} - Stock ${sku.stock}</option>`)
    .join("");
}

function renderDashboard() {
  const todaysOrders = data.orders.filter((order) => order.date === todayKey());
  const outstanding = data.retailers.reduce((sum, retailer) => sum + Number(retailer.outstanding || 0), 0);
  document.getElementById("metricOrders").textContent = todaysOrders.length;
  document.getElementById("metricValue").textContent = money(todaysOrders.reduce((sum, order) => sum + orderTotal(order), 0));
  document.getElementById("metricOutstanding").textContent = money(outstanding);
  document.getElementById("metricReady").textContent = data.orders.filter((order) => order.status === "Packed").length;

  document.getElementById("recentOrders").innerHTML = data.orders
    .slice()
    .reverse()
    .slice(0, 5)
    .map(orderCard)
    .join("") || empty("No orders yet.");

  document.getElementById("retailerOutstanding").innerHTML = data.retailers
    .slice()
    .sort((a, b) => b.outstanding - a.outstanding)
    .map((retailer) => `
      <div class="list-item">
        <div class="item-row">
          <div>
            <div class="item-title">${retailer.name}</div>
            <div class="item-meta">${retailer.area}</div>
          </div>
          <strong>${money(retailer.outstanding)}</strong>
        </div>
      </div>
    `)
    .join("");
}

function renderOrders() {
  const filter = document.getElementById("orderStatusFilter").value;
  const orders = data.orders.filter((order) => filter === "all" || order.status === filter);
  document.getElementById("ordersList").innerHTML = orders
    .slice()
    .reverse()
    .map(orderCard)
    .join("") || empty("No matching orders.");

  document.querySelectorAll("[data-status-order]").forEach((button) => {
    button.addEventListener("click", () => updateOrderStatus(button.dataset.statusOrder, button.dataset.nextStatus));
  });
}

function orderCard(order) {
  const retailer = findRetailer(order.retailerId);
  const lines = order.lines
    .map((line) => {
      const sku = findSku(line.skuId);
      return `${sku.name} x ${line.qty}`;
    })
    .join(", ");
  const nextAction = order.status === "New"
    ? `<button class="ghost small" data-status-order="${order.id}" data-next-status="Packed">Mark Packed</button>`
    : order.status === "Packed"
      ? `<button class="primary small" data-status-order="${order.id}" data-next-status="Billed">Mark Billed</button>`
      : "";

  return `
    <div class="list-item">
      <div class="item-row">
        <div>
          <div class="item-title">${retailer.name}</div>
          <div class="item-meta">${order.id} - ${order.date} - ${lines}</div>
        </div>
        <span class="pill ${order.status === "Billed" ? "good" : order.status === "New" ? "warn" : ""}">${order.status}</span>
      </div>
      <div class="item-row">
        <strong>${money(orderTotal(order))}</strong>
        <div class="item-actions">${nextAction}</div>
      </div>
    </div>
  `;
}

function renderCart() {
  document.getElementById("cartList").innerHTML = cart.map((line, index) => {
    const sku = findSku(line.skuId);
    return `
      <div class="cart-line">
        <div class="cart-row">
          <div>
            <div class="item-title">${sku.name}</div>
            <div class="item-meta">${sku.company} - ${line.qty} x Rs ${line.rate}</div>
          </div>
          <button class="ghost small" data-remove-cart="${index}">Remove</button>
        </div>
      </div>
    `;
  }).join("") || empty("No SKU added.");

  document.getElementById("cartTotal").textContent = money(cart.reduce((sum, line) => sum + line.qty * line.rate, 0));
  document.querySelectorAll("[data-remove-cart]").forEach((button) => {
    button.addEventListener("click", () => {
      cart.splice(Number(button.dataset.removeCart), 1);
      renderCart();
    });
  });
}

function renderCollections() {
  document.getElementById("collectionsList").innerHTML = data.collections
    .slice()
    .reverse()
    .map((collection) => {
      const retailer = findRetailer(collection.retailerId);
      return `
        <div class="list-item">
          <div class="item-row">
            <div>
              <div class="item-title">${retailer.name}</div>
              <div class="item-meta">${collection.date} - ${collection.mode}</div>
            </div>
            <strong>${money(collection.amount)}</strong>
          </div>
        </div>
      `;
    })
    .join("") || empty("No collections posted.");
}

function renderPacking() {
  const openOrders = data.orders.filter((order) => order.status !== "Billed");
  const rows = {};
  openOrders.forEach((order) => {
    order.lines.forEach((line) => {
      rows[line.skuId] = rows[line.skuId] || { qty: 0, orders: 0 };
      rows[line.skuId].qty += Number(line.qty);
      rows[line.skuId].orders += 1;
    });
  });

  const body = Object.entries(rows).map(([skuId, row]) => {
    const sku = findSku(skuId);
    const shortage = Math.max(0, row.qty - sku.stock);
    return `
      <tr>
        <td>${sku.company}</td>
        <td>${sku.name}</td>
        <td>${row.qty}</td>
        <td>${sku.stock}</td>
        <td>${row.orders}</td>
        <td>${shortage ? `<span class="pill warn">Short ${shortage}</span>` : `<span class="pill good">OK</span>`}</td>
      </tr>
    `;
  }).join("");

  document.getElementById("packingList").innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Company</th>
          <th>SKU</th>
          <th>Pick Qty</th>
          <th>Stock</th>
          <th>Lines</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>${body || `<tr><td colspan="6">No open orders.</td></tr>`}</tbody>
    </table>
  `;
}

function renderBilling() {
  const packed = data.orders.filter((order) => order.status === "Packed");
  document.getElementById("billingList").innerHTML = packed.map(orderCard).join("") || empty("No packed orders waiting for billing.");
  document.querySelectorAll("[data-status-order]").forEach((button) => {
    button.addEventListener("click", () => updateOrderStatus(button.dataset.statusOrder, button.dataset.nextStatus));
  });
}

function renderMaster() {
  document.getElementById("retailerList").innerHTML = data.retailers.map((retailer) => `
    <div class="list-item">
      <div class="item-row">
        <div>
          <div class="item-title">${retailer.name}</div>
          <div class="item-meta">${retailer.area}</div>
        </div>
        <strong>${money(retailer.outstanding)}</strong>
      </div>
    </div>
  `).join("");

  document.getElementById("skuList").innerHTML = data.skus.map((sku) => `
    <div class="list-item">
      <div class="item-row">
        <div>
          <div class="item-title">${sku.name}</div>
          <div class="item-meta">${sku.company} - Stock ${sku.stock}</div>
        </div>
        <strong>Rs ${sku.rate}</strong>
      </div>
    </div>
  `).join("");
}

function addSkuToCart() {
  const skuId = document.getElementById("skuPicker").value;
  const qty = Number(document.getElementById("skuQty").value);
  const sku = findSku(skuId);
  if (!sku || qty <= 0) return notify("Enter a valid quantity.");
  cart.push({ skuId, qty, rate: sku.rate });
  document.getElementById("skuQty").value = 1;
  renderCart();
}

function saveOrder() {
  if (!cart.length) return notify("Add at least one SKU.");
  const order = {
    id: `o${Date.now().toString().slice(-6)}`,
    date: todayKey(),
    retailerId: document.getElementById("orderRetailer").value,
    status: "New",
    lines: cart.map((line) => ({ ...line }))
  };
  data.orders.push(order);
  cart = [];
  refresh();
  notify("Order saved.");
}

function saveCollection() {
  const retailerId = document.getElementById("collectionRetailer").value;
  const amount = Number(document.getElementById("collectionAmount").value);
  const mode = document.getElementById("collectionMode").value;
  if (amount <= 0) return notify("Enter collection amount.");
  const retailer = findRetailer(retailerId);
  retailer.outstanding = Math.max(0, Number(retailer.outstanding) - amount);
  data.collections.push({ id: `c${Date.now()}`, date: todayKey(), retailerId, amount, mode });
  document.getElementById("collectionAmount").value = "";
  refresh();
  notify("Collection saved.");
}

function updateOrderStatus(orderId, status) {
  const order = data.orders.find((item) => item.id === orderId);
  if (!order) return;
  order.status = status;
  if (status === "Billed") {
    const retailer = findRetailer(order.retailerId);
    retailer.outstanding += orderTotal(order);
    order.lines.forEach((line) => {
      const sku = findSku(line.skuId);
      sku.stock = Math.max(0, sku.stock - Number(line.qty));
    });
  }
  refresh();
  notify(`Order marked ${status}.`);
}

function addRetailer(event) {
  event.preventDefault();
  data.retailers.push({
    id: `r${Date.now()}`,
    name: document.getElementById("retailerName").value.trim(),
    area: document.getElementById("retailerArea").value.trim(),
    outstanding: Number(document.getElementById("retailerOutstandingInput").value || 0)
  });
  event.target.reset();
  refresh();
  notify("Retailer added.");
}

function addSku(event) {
  event.preventDefault();
  data.skus.push({
    id: `s${Date.now()}`,
    name: document.getElementById("skuName").value.trim(),
    company: document.getElementById("skuCompany").value.trim(),
    rate: Number(document.getElementById("skuRate").value),
    stock: Number(document.getElementById("skuStock").value)
  });
  event.target.reset();
  refresh();
  notify("SKU added.");
}

function exportBillingCsv() {
  const rows = [["Order No", "Date", "Retailer", "SKU", "Qty", "Rate", "Amount"]];
  data.orders.filter((order) => order.status === "Packed").forEach((order) => {
    const retailer = findRetailer(order.retailerId);
    order.lines.forEach((line) => {
      const sku = findSku(line.skuId);
      rows.push([order.id, order.date, retailer.name, sku.name, line.qty, line.rate, line.qty * line.rate]);
    });
  });
  if (rows.length === 1) return notify("No packed orders to export.");
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `billing-${todayKey()}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

function resetSample() {
  data = JSON.parse(JSON.stringify(sampleData));
  cart = [];
  refresh();
  notify("Sample data reset.");
}

function loadData() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) return JSON.parse(stored);
  return JSON.parse(JSON.stringify(sampleData));
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function findRetailer(id) {
  return data.retailers.find((retailer) => retailer.id === id) || { name: "Unknown", area: "", outstanding: 0 };
}

function findSku(id) {
  return data.skus.find((sku) => sku.id === id) || { name: "Unknown SKU", company: "", rate: 0, stock: 0 };
}

function orderTotal(order) {
  return order.lines.reduce((sum, line) => sum + Number(line.qty) * Number(line.rate), 0);
}

function money(value) {
  return `Rs ${Number(value || 0).toLocaleString("en-IN")}`;
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function csvCell(value) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

function empty(message) {
  return `<div class="empty">${message}</div>`;
}

function notify(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 2200);
}
