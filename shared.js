(() => {
  "use strict";

  const STORAGE_KEYS = {
    transactions: "budget_tracker_transactions_v1",
    currency: "budget_tracker_currency_v1"
  };

  const CATEGORIES = {
    expense: [
      "Аренда / жильё",
      "Продукты",
      "Проезд / транспорт",
      "Коммунальные услуги",
      "Здоровье и аптека",
      "Кафе и развлечения",
      "Одежда и покупки",
      "Связь и подписки",
      "Прочее"
    ],
    income: [
      "Зарплата",
      "Подработка / фриланс",
      "Премия / бонус",
      "Подарки и возвраты",
      "Инвестиции / проценты",
      "Прочее"
    ]
  };

  const CURRENCIES = {
    RUB: { symbol: "₽", locale: "ru-RU" },
    USD: { symbol: "$", locale: "en-US" },
    EUR: { symbol: "€", locale: "de-DE" },
    KZT: { symbol: "₸", locale: "ru-KZ" }
  };

  function getTodayISO() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function getCurrentMonthKey() {
    return getTodayISO().slice(0, 7);
  }

  function loadTransactions() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.transactions);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveTransactions(transactions) {
    localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(transactions));
  }

  function loadCurrency() {
    const saved = localStorage.getItem(STORAGE_KEYS.currency);
    return saved && CURRENCIES[saved] ? saved : "RUB";
  }

  function saveCurrency(currency) {
    localStorage.setItem(STORAGE_KEYS.currency, currency);
  }

  function formatMoney(amount, currency) {
    const cfg = CURRENCIES[currency] || CURRENCIES.RUB;
    const formatted = new Intl.NumberFormat("ru-RU", {
      minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2
    }).format(Math.abs(amount));
    return `${formatted} ${cfg.symbol}`;
  }

  function formatDate(isoDate) {
    if (!isoDate) return "";
    const [year, month, day] = isoDate.split("-");
    return `${day}.${month}.${year}`;
  }

  function formatMonthLabel(monthKey) {
    const [year, month] = monthKey.split("-").map(Number);
    const date = new Date(year, month - 1, 1);
    const label = new Intl.DateTimeFormat("ru-RU", {
      month: "long",
      year: "numeric"
    }).format(date);
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  function pluralizeOperations(count) {
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) return `${count} операция`;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} операции`;
    return `${count} операций`;
  }

  function populateCategorySelect(selectEl, type, selectedCategory = "") {
    if (!selectEl) return;
    const list = CATEGORIES[type] || CATEGORIES.expense;
    selectEl.innerHTML = "";

    list.forEach((cat) => {
      const option = document.createElement("option");
      option.value = cat;
      option.textContent = cat;
      if (cat === selectedCategory) {
        option.selected = true;
      }
      selectEl.appendChild(option);
    });
  }

  function populatePeriodSelect(selectEl, transactions, currentSelection) {
    if (!selectEl) return currentSelection;
    const monthKeys = new Set([getCurrentMonthKey()]);
    transactions.forEach((tx) => {
      if (tx.date && tx.date.length >= 7) {
        monthKeys.add(tx.date.slice(0, 7));
      }
    });

    const sorted = Array.from(monthKeys).sort((a, b) => b.localeCompare(a));
    selectEl.innerHTML = "";

    const allOption = document.createElement("option");
    allOption.value = "all";
    allOption.textContent = "За всё время";
    selectEl.appendChild(allOption);

    sorted.forEach((key) => {
      const option = document.createElement("option");
      option.value = key;
      option.textContent = formatMonthLabel(key);
      selectEl.appendChild(option);
    });

    if (currentSelection === "all" || monthKeys.has(currentSelection)) {
      selectEl.value = currentSelection;
      return currentSelection;
    }

    const fallback = getCurrentMonthKey();
    selectEl.value = fallback;
    return fallback;
  }

  function getPeriodTransactions(transactions, period) {
    if (period === "all") return transactions;
    return transactions.filter((tx) => tx.date && tx.date.startsWith(period));
  }

  function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function exportJSON(transactions) {
    const payload = JSON.stringify(transactions, null, 2);
    downloadFile(payload, `budget-${getTodayISO()}.json`, "application/json;charset=utf-8");
  }

  function exportCSV(transactions) {
    const headers = ["Дата", "Тип", "Категория", "Сумма", "Комментарий"];
    const escapeCsv = (value) => `"${String(value).replace(/"/g, '""')}"`;

    const rows = transactions
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((tx) =>
        [
          tx.date,
          tx.type === "income" ? "Доход" : "Расход",
          tx.category,
          tx.amount,
          tx.note || ""
        ]
          .map(escapeCsv)
          .join(";")
      );

    const csvContent = "\uFEFF" + [headers.join(";"), ...rows].join("\n");
    downloadFile(csvContent, `budget-${getTodayISO()}.csv`, "text/csv;charset=utf-8");
  }

  function bindHeaderActions({ getState, onCurrencyChange, onTransactionsImported }) {
    const currencySelect = document.getElementById("currency-select");
    const exportCsvBtn = document.getElementById("export-csv-btn");
    const exportJsonBtn = document.getElementById("export-json-btn");
    const importJsonInput = document.getElementById("import-json-input");

    if (currencySelect) {
      currencySelect.value = getState().currency;
      currencySelect.addEventListener("change", (e) => {
        const nextCurrency = e.target.value;
        saveCurrency(nextCurrency);
        if (onCurrencyChange) onCurrencyChange(nextCurrency);
      });
    }

    if (exportJsonBtn) {
      exportJsonBtn.addEventListener("click", () => {
        exportJSON(getState().transactions);
      });
    }

    if (exportCsvBtn) {
      exportCsvBtn.addEventListener("click", () => {
        exportCSV(getState().transactions);
      });
    }

    if (importJsonInput) {
      importJsonInput.addEventListener("change", (event) => {
        const file = event.target.files && event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result));
            if (!Array.isArray(parsed)) {
              throw new Error("Некорректный формат файла");
            }

            const validItems = parsed.filter(
              (item) =>
                item &&
                (item.type === "income" || item.type === "expense") &&
                typeof item.amount === "number" &&
                item.amount > 0 &&
                typeof item.category === "string" &&
                typeof item.date === "string"
            );

            if (validItems.length === 0 && parsed.length > 0) {
              throw new Error("Не найдено корректных операций");
            }

            const replace = confirm(
              `Найдено операций: ${validItems.length}.\nНажмите «ОК», чтобы заменить текущие данные, или «Отмена», чтобы добавить к существующим.`
            );

            let nextTransactions;
            if (replace) {
              nextTransactions = validItems;
            } else {
              const current = getState().transactions;
              const existingIds = new Set(current.map((tx) => tx.id));
              nextTransactions = current.slice();
              validItems.forEach((item) => {
                const nextId = existingIds.has(item.id)
                  ? `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
                  : item.id;
                nextTransactions.push({ ...item, id: nextId });
              });
            }

            saveTransactions(nextTransactions);
            if (onTransactionsImported) onTransactionsImported(nextTransactions);
          } catch (err) {
            alert(`Ошибка импорта: ${err.message}`);
          } finally {
            event.target.value = "";
          }
        };
        reader.readAsText(file);
      });
    }
  }

  window.BudgetApp = {
    CATEGORIES,
    CURRENCIES,
    getTodayISO,
    getCurrentMonthKey,
    loadTransactions,
    saveTransactions,
    loadCurrency,
    saveCurrency,
    formatMoney,
    formatDate,
    formatMonthLabel,
    pluralizeOperations,
    populateCategorySelect,
    populatePeriodSelect,
    getPeriodTransactions,
    bindHeaderActions
  };
})();
