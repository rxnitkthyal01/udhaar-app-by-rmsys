const STORAGE_KEY = "digital-udhaar-diary-v1";

const state = {
  customers: [],
  selectedCustomerId: null,
  entryType: "udhaar",
  customerSearch: ""
};

const elements = {
  customerForm: document.getElementById("customerForm"),
  customerName: document.getElementById("customerName"),
  customerPhone: document.getElementById("customerPhone"),
  customerSearch: document.getElementById("customerSearch"),
  customerList: document.getElementById("customerList"),
  emptyState: document.getElementById("emptyState"),
  customerDetail: document.getElementById("customerDetail"),
  detailCustomerName: document.getElementById("detailCustomerName"),
  detailMeta: document.getElementById("detailMeta"),
  currentBalance: document.getElementById("currentBalance"),
  balanceHint: document.getElementById("balanceHint"),
  customerPhoneForm: document.getElementById("customerPhoneForm"),
  detailCustomerPhone: document.getElementById("detailCustomerPhone"),
  entryForm: document.getElementById("entryForm"),
  entryAmount: document.getElementById("entryAmount"),
  noteField: document.getElementById("noteField"),
  entryNote: document.getElementById("entryNote"),
  transactionList: document.getElementById("transactionList"),
  archiveList: document.getElementById("archiveList"),
  transactionCount: document.getElementById("transactionCount"),
  archiveCount: document.getElementById("archiveCount"),
  deleteCustomerBtn: document.getElementById("deleteCustomerBtn"),
  newMonthBtn: document.getElementById("newMonthBtn"),
  reminderBtn: document.getElementById("reminderBtn"),
  toast: document.getElementById("toast"),
  customerItemTemplate: document.getElementById("customerItemTemplate"),
  transactionItemTemplate: document.getElementById("transactionItemTemplate"),
  archiveItemTemplate: document.getElementById("archiveItemTemplate"),
  toggleButtons: Array.from(document.querySelectorAll(".toggle-btn"))
};

function createId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function currency(amount) {
  return `Rs ${Number(amount).toFixed(2).replace(".00", "")}`;
}

function formatDate(dateString) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(dateString));
}

function monthLabel(dateString) {
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric"
  }).format(new Date(dateString));
}

function getBalance(customer) {
  return customer.transactions.reduce((sum, entry) => sum + Number(entry.amount), 0);
}

function normalizePhoneNumber(phone) {
  return String(phone || "").replace(/\D/g, "");
}

function formatPhoneForStorage(phone) {
  return normalizePhoneNumber(phone).slice(0, 15);
}

function getWhatsAppPhone(phone) {
  const normalized = formatPhoneForStorage(phone);

  if (!normalized) {
    return "";
  }

  if (normalized.length === 10) {
    return `91${normalized}`;
  }

  if (normalized.length >= 11 && normalized.length <= 15) {
    return normalized;
  }

  return "";
}

function migrateCustomer(customer) {
  return {
    ...customer,
    phone: formatPhoneForStorage(customer.phone),
    transactions: Array.isArray(customer.transactions) ? customer.transactions : [],
    archives: Array.isArray(customer.archives) ? customer.archives : []
  };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ customers: state.customers }));
}

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      return;
    }

    const parsed = JSON.parse(saved);
    state.customers = Array.isArray(parsed.customers) ? parsed.customers.map(migrateCustomer) : [];
    if (state.customers.length > 0) {
      state.selectedCustomerId = state.customers[0].id;
    }
  } catch (error) {
    console.error("Failed to load saved data", error);
    showToast("Purana data load nahi ho paaya");
  }
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.remove("hidden");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    elements.toast.classList.add("hidden");
  }, 2200);
}

function getSelectedCustomer() {
  return state.customers.find((customer) => customer.id === state.selectedCustomerId) || null;
}

function syncCustomerSearch(value) {
  state.customerSearch = value;
  elements.customerSearch.value = value;
}

function revealSelectedCustomer() {
  const activeCustomer = elements.customerList.querySelector(".customer-card.active");
  if (!activeCustomer) {
    return;
  }

  requestAnimationFrame(() => {
    activeCustomer.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: "smooth"
    });
  });
}

function renderCustomers() {
  elements.customerList.innerHTML = "";

  if (state.customers.length === 0) {
    elements.customerList.innerHTML = '<div class="empty-list">Abhi koi customer add nahi hua hai.</div>';
    return;
  }

  const sortedCustomers = [...state.customers].sort((a, b) => {
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
  const searchText = state.customerSearch.trim().toLowerCase();
  const filteredCustomers = sortedCustomers.filter((customer) => {
    return customer.name.toLowerCase().includes(searchText);
  });

  if (filteredCustomers.length === 0) {
    elements.customerList.innerHTML = '<div class="empty-list">Is naam ka koi customer nahi mila.</div>';
    return;
  }

  filteredCustomers.forEach((customer) => {
    const fragment = elements.customerItemTemplate.content.cloneNode(true);
    const button = fragment.querySelector(".customer-card");
    const name = fragment.querySelector(".customer-name");
    const subtitle = fragment.querySelector(".customer-subtitle");
    const balance = fragment.querySelector(".customer-balance");
    const currentBalance = getBalance(customer);

    button.dataset.id = customer.id;
    button.classList.toggle("active", customer.id === state.selectedCustomerId);
    name.textContent = customer.name;
    subtitle.textContent = `${customer.transactions.length} entries`;
    balance.textContent = currency(currentBalance);
    balance.classList.add(currentBalance > 0 ? "balance-positive" : "balance-settled");

    button.addEventListener("click", () => {
      state.selectedCustomerId = customer.id;
      render();
    });

    elements.customerList.appendChild(fragment);
  });

  revealSelectedCustomer();
}

function renderTransactions(customer) {
  elements.transactionList.innerHTML = "";
  const transactions = [...customer.transactions].sort((a, b) => {
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  elements.transactionCount.textContent = `${transactions.length} entries`;

  if (transactions.length === 0) {
    elements.transactionList.innerHTML = '<div class="empty-list">Abhi tak koi entry nahi hai.</div>';
    return;
  }

  transactions.forEach((entry) => {
    const fragment = elements.transactionItemTemplate.content.cloneNode(true);
    const amount = fragment.querySelector(".transaction-amount");
    const date = fragment.querySelector(".transaction-date");
    const note = fragment.querySelector(".transaction-note");

    amount.textContent = `${entry.amount > 0 ? "+" : "-"} ${currency(Math.abs(entry.amount))}`;
    amount.classList.add(entry.amount > 0 ? "amount-udhaar" : "amount-payment");
    date.textContent = formatDate(entry.createdAt);
    note.textContent = entry.note || "Bina note";

    elements.transactionList.appendChild(fragment);
  });
}

function renderArchives(customer) {
  elements.archiveList.innerHTML = "";
  elements.archiveCount.textContent = `${customer.archives.length} archives`;

  if (customer.archives.length === 0) {
    elements.archiveList.innerHTML = '<div class="empty-list">Pichhle mahino ka record yahan dikhega.</div>';
    return;
  }

  const archives = [...customer.archives].sort((a, b) => {
    return new Date(b.archivedAt).getTime() - new Date(a.archivedAt).getTime();
  });

  archives.forEach((archive) => {
    const fragment = elements.archiveItemTemplate.content.cloneNode(true);
    const month = fragment.querySelector(".archive-month");
    const meta = fragment.querySelector(".archive-meta");
    const total = fragment.querySelector(".archive-total");
    const list = fragment.querySelector(".archive-transactions");

    month.textContent = archive.label;
    meta.textContent = `${archive.transactions.length} entries | Reset on ${formatDate(archive.archivedAt)}`;
    total.textContent = currency(archive.closingBalance);
    total.classList.add(archive.closingBalance > 0 ? "balance-positive" : "balance-settled");

    archive.transactions
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .forEach((entry) => {
        const row = document.createElement("div");
        row.className = "archive-transaction";
        const note = document.createElement("span");
        const amount = document.createElement("strong");

        note.textContent = entry.note || "Bina note";
        amount.textContent = `${entry.amount > 0 ? "+" : "-"} ${currency(Math.abs(entry.amount))}`;
        amount.className = entry.amount > 0 ? "amount-udhaar" : "amount-payment";

        row.append(note, amount);
        list.appendChild(row);
      });

    elements.archiveList.appendChild(fragment);
  });
}

function renderDetail() {
  const customer = getSelectedCustomer();

  if (!customer) {
    elements.emptyState.classList.remove("hidden");
    elements.customerDetail.classList.add("hidden");
    return;
  }

  elements.emptyState.classList.add("hidden");
  elements.customerDetail.classList.remove("hidden");

  const balance = getBalance(customer);
  elements.detailCustomerName.textContent = customer.name;
  elements.detailMeta.textContent = customer.phone
    ? `Created ${formatDate(customer.createdAt)} | Phone: ${customer.phone}`
    : `Created ${formatDate(customer.createdAt)}`;
  elements.detailCustomerPhone.value = customer.phone || "";
  elements.currentBalance.textContent = currency(balance);
  elements.currentBalance.className = balance > 0 ? "balance-positive" : "balance-settled";

  if (balance > 0) {
    elements.balanceHint.textContent = "Itna paisa lena baaki hai";
  } else if (balance < 0) {
    elements.balanceHint.textContent = "Extra payment receive hua hai";
  } else {
    elements.balanceHint.textContent = "Sab clear hai";
  }

  renderTransactions(customer);
  renderArchives(customer);
}

function renderToggle() {
  elements.toggleButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.type === state.entryType);
  });

  const isUdhaar = state.entryType === "udhaar";
  elements.noteField.classList.toggle("is-hidden", !isUdhaar);
  elements.entryNote.value = isUdhaar ? elements.entryNote.value : "";
  elements.entryAmount.placeholder = isUdhaar ? "Jaise: 250" : "Jaise: 9000";
}

function render() {
  renderCustomers();
  renderDetail();
  renderToggle();
}

function normalizeCustomerName(name) {
  return name.trim().replace(/\s+/g, " ");
}

function addCustomer(event) {
  event.preventDefault();
  const name = normalizeCustomerName(elements.customerName.value);
  const phone = formatPhoneForStorage(elements.customerPhone.value);

  if (!name) {
    showToast("Customer naam likhiye");
    elements.customerName.focus();
    return;
  }

  const exists = state.customers.some((customer) => customer.name.toLowerCase() === name.toLowerCase());
  if (exists) {
    showToast("Ye customer pehle se maujood hai");
    return;
  }

  const now = new Date().toISOString();
  const customer = {
    id: createId(),
    name,
    phone,
    createdAt: now,
    updatedAt: now,
    transactions: [],
    archives: []
  };

  state.customers.unshift(customer);
  state.selectedCustomerId = customer.id;
  elements.customerForm.reset();
  syncCustomerSearch("");
  saveState();
  render();
  showToast("Naya customer add ho gaya");
}

function addEntry(event) {
  event.preventDefault();
  const customer = getSelectedCustomer();
  if (!customer) {
    showToast("Pehle customer select karein");
    return;
  }

  const rawAmount = elements.entryAmount.value.trim();
  const note = elements.entryNote.value.trim();

  if (!rawAmount) {
    showToast("Amount likhiye");
    elements.entryAmount.focus();
    return;
  }

  const parsedAmount = Number(rawAmount);
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    showToast("Sahi amount daaliye");
    elements.entryAmount.focus();
    return;
  }

  const signedAmount = state.entryType === "udhaar" ? parsedAmount : -parsedAmount;
  const now = new Date().toISOString();
  const entryNoteValue = state.entryType === "udhaar" ? note : "Payment receive hua";

  customer.transactions.push({
    id: createId(),
    amount: Number(signedAmount.toFixed(2)),
    note: entryNoteValue,
    createdAt: now
  });
  customer.updatedAt = now;

  elements.entryForm.reset();
  saveState();
  render();
  showToast("Entry save ho gayi");
}

function saveCustomerPhone(event) {
  event.preventDefault();
  const customer = getSelectedCustomer();
  if (!customer) {
    showToast("Pehle customer select karein");
    return;
  }

  customer.phone = formatPhoneForStorage(elements.detailCustomerPhone.value);
  customer.updatedAt = new Date().toISOString();
  saveState();
  renderDetail();
  renderCustomers();
  showToast(customer.phone ? "Phone number save ho gaya" : "Phone number hata diya gaya");
}

function deleteCustomer() {
  const customer = getSelectedCustomer();
  if (!customer) {
    return;
  }

  const shouldDelete = window.confirm(`${customer.name} ko delete karna hai?`);
  if (!shouldDelete) {
    return;
  }

  state.customers = state.customers.filter((item) => item.id !== customer.id);
  state.selectedCustomerId = state.customers[0]?.id || null;
  saveState();
  render();
  showToast("Customer delete ho gaya");
}

function startNewMonth() {
  const customer = getSelectedCustomer();
  if (!customer) {
    return;
  }

  if (customer.transactions.length === 0) {
    showToast("Archive ke liye entries honi chahiye");
    return;
  }

  const shouldArchive = window.confirm("Current month ko archive karke naya month start karna hai?");
  if (!shouldArchive) {
    return;
  }

  const now = new Date().toISOString();
  customer.archives.push({
    id: createId(),
    label: monthLabel(now),
    archivedAt: now,
    closingBalance: Number(getBalance(customer).toFixed(2)),
    transactions: customer.transactions.map((entry) => ({ ...entry }))
  });
  const carryForwardBalance = Number(getBalance(customer).toFixed(2));
  customer.transactions = [];

  if (carryForwardBalance !== 0) {
    customer.transactions.push({
      id: createId(),
      amount: carryForwardBalance,
      note: carryForwardBalance > 0 ? "Pichhle mahine se baki" : "Pichhle mahine ki extra payment",
      createdAt: now
    });
  }

  customer.updatedAt = now;

  saveState();
  render();
  showToast("Naya month start ho gaya");
}

function createReminderMessage(customer) {
  const balance = getBalance(customer);
  return `Bhai ${currency(Math.max(balance, 0))} udhaar pending hai 😄`;
}

function shareReminder() {
  const customer = getSelectedCustomer();
  if (!customer) {
    return;
  }

  const phone = getWhatsAppPhone(customer.phone);
  if (!phone) {
    window.alert("Is customer ka valid phone number nahi hai.");
    return;
  }

  const message = createReminderMessage(customer);
  const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  window.open(whatsappUrl, "_blank", "noopener");
  showToast("WhatsApp reminder ready hai");
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((error) => {
      console.error("Service worker registration failed", error);
    });
  });
}

function attachEvents() {
  elements.customerForm.addEventListener("submit", addCustomer);
  elements.customerPhoneForm.addEventListener("submit", saveCustomerPhone);
  elements.entryForm.addEventListener("submit", addEntry);
  elements.deleteCustomerBtn.addEventListener("click", deleteCustomer);
  elements.newMonthBtn.addEventListener("click", startNewMonth);
  elements.reminderBtn.addEventListener("click", shareReminder);
  elements.customerSearch.addEventListener("input", (event) => {
    syncCustomerSearch(event.target.value);
    renderCustomers();
  });

  elements.toggleButtons.forEach((button) => {
    button.addEventListener("click", () => {
      state.entryType = button.dataset.type;
      renderToggle();
    });
  });
}

function init() {
  loadState();
  attachEvents();
  render();
  registerServiceWorker();
}

init();
