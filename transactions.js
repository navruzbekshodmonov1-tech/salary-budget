(() => {
  "use strict";

  const App = window.BudgetApp;

  const state = {
    transactions: App.loadTransactions(),
    currency: App.loadCurrency(),
    filters: {
      period: App.getCurrentMonthKey(),
      type: "all",
      category: "all",
      search: ""
    }
  };

  const els = {
    filterPeriod: document.getElementById("filter-period"),
    filterType: document.getElementById("filter-type"),
    filterCategory: document.getElementById("filter-category"),
    filterSearch: document.getElementById("filter-search"),
    resetFiltersBtn: document.getElementById("reset-filters-btn"),
    clearAllBtn: document.getElementById("clear-all-btn"),
    filteredSummary: document.getElementById("filtered-summary"),
    transactionsList: document.getElementById("transactions-list"),
    editModal: document.getElementById("edit-modal"),
    closeModalBtn: document.getElementById("close-modal-btn"),
    cancelModalBtn: document.getElementById("cancel-modal-btn"),
    editForm: document.getElementById("edit-transaction-form"),
    editId: document.getElementById("edit-id"),
    editTypeRadios: document.querySelectorAll('input[name="edit-type"]'),
    editAmountInput: document.getElementById("edit-amount-input"),
    editDateInput: document.getElementById("edit-date-input"),
    editCategorySelect: document.getElementById("edit-category-select"),
    editNoteInput: document.getElementById("edit-note-input"),
    editFormError: document.getElementById("edit-form-error")
  };

  function populateCategoryFilter() {
    const typeFilter = state.filters.type;
    const prevValue = state.filters.category;
    const categories = new Set();

    if (typeFilter === "all" || typeFilter === "expense") {
      App.CATEGORIES.expense.forEach((c) => categories.add(c));
    }
    if (typeFilter === "all" || typeFilter === "income") {
      App.CATEGORIES.income.forEach((c) => categories.add(c));
    }
    state.transactions.forEach((tx) => {
      if (typeFilter === "all" || tx.type === typeFilter) {
        categories.add(tx.category);
      }
    });

    els.filterCategory.innerHTML = "";
    const allOpt = document.createElement("option");
    allOpt.value = "all";
    allOpt.textContent = "Все категории";
    els.filterCategory.appendChild(allOpt);

    Array.from(categories).forEach((cat) => {
      const opt = document.createElement("option");
      opt.value = cat;
      opt.textContent = cat;
      els.filterCategory.appendChild(opt);
    });

    if (prevValue === "all" || categories.has(prevValue)) {
      els.filterCategory.value = prevValue;
    } else {
      state.filters.category = "all";
      els.filterCategory.value = "all";
    }
  }

  function getFilteredTransactions() {
    const query = state.filters.search.trim().toLowerCase();

    return App.getPeriodTransactions(state.transactions, state.filters.period)
      .filter((tx) => {
        if (state.filters.type !== "all" && tx.type !== state.filters.type) return false;
        if (state.filters.category !== "all" && tx.category !== state.filters.category) return false;
        if (query) {
          const noteMatch = (tx.note || "").toLowerCase().includes(query);
          const catMatch = (tx.category || "").toLowerCase().includes(query);
          if (!noteMatch && !catMatch) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dateDiff = b.date.localeCompare(a.date);
        if (dateDiff !== 0) return dateDiff;
        return (b.createdAt || 0) - (a.createdAt || 0);
      });
  }

  function renderTransactions() {
    const filtered = getFilteredTransactions();
    els.transactionsList.innerHTML = "";

    let net = 0;
    filtered.forEach((tx) => {
      net += tx.type === "income" ? tx.amount : -tx.amount;
    });
    const netSign = net > 0 ? "+" : net < 0 ? "−" : "";
    els.filteredSummary.textContent = `Найдено: ${App.pluralizeOperations(filtered.length)} · Итого: ${netSign}${App.formatMoney(net, state.currency)}`;

    if (filtered.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent =
        state.transactions.length === 0
          ? "Операций пока нет. Добавьте первую запись на главной странице."
          : "По выбранным фильтрам ничего не найдено.";
      els.transactionsList.appendChild(empty);
      return;
    }

    filtered.forEach((tx) => {
      const row = document.createElement("article");
      row.className = "transaction-item";

      const info = document.createElement("div");
      info.className = "transaction-info";

      const top = document.createElement("div");
      top.className = "transaction-top";

      const badge = document.createElement("span");
      badge.className = `category-badge ${tx.type}`;
      badge.textContent = tx.category;

      const dateEl = document.createElement("span");
      dateEl.className = "transaction-date";
      dateEl.textContent = App.formatDate(tx.date);

      top.appendChild(badge);
      top.appendChild(dateEl);
      info.appendChild(top);

      if (tx.note) {
        const noteEl = document.createElement("div");
        noteEl.className = "transaction-note";
        noteEl.textContent = tx.note;
        noteEl.title = tx.note;
        info.appendChild(noteEl);
      }

      const right = document.createElement("div");
      right.className = "transaction-right";

      const amountEl = document.createElement("span");
      amountEl.className = `transaction-amount ${tx.type === "income" ? "income-text" : "expense-text"}`;
      amountEl.textContent = `${tx.type === "income" ? "+" : "−"}${App.formatMoney(tx.amount, state.currency)}`;

      const actions = document.createElement("div");
      actions.className = "transaction-actions";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "icon-btn";
      editBtn.textContent = "Изм.";
      editBtn.title = "Редактировать";
      editBtn.addEventListener("click", () => openEditModal(tx.id));

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "icon-btn delete";
      deleteBtn.textContent = "Удалить";
      deleteBtn.title = "Удалить";
      deleteBtn.addEventListener("click", () => deleteTransaction(tx.id));

      actions.appendChild(editBtn);
      actions.appendChild(deleteBtn);

      right.appendChild(amountEl);
      right.appendChild(actions);

      row.appendChild(info);
      row.appendChild(right);
      els.transactionsList.appendChild(row);
    });
  }

  function renderAll() {
    state.filters.period = App.populatePeriodSelect(
      els.filterPeriod,
      state.transactions,
      state.filters.period
    );
    populateCategoryFilter();
    renderTransactions();
  }

  function getSelectedEditType() {
    const checked = document.querySelector('input[name="edit-type"]:checked');
    return checked ? checked.value : "expense";
  }

  function openEditModal(id) {
    const tx = state.transactions.find((item) => item.id === id);
    if (!tx) return;

    els.editId.value = tx.id;
    els.editFormError.textContent = "";
    els.editFormError.classList.add("hidden");

    els.editTypeRadios.forEach((radio) => {
      radio.checked = radio.value === tx.type;
    });
    App.populateCategorySelect(els.editCategorySelect, tx.type, tx.category);

    els.editAmountInput.value = tx.amount;
    els.editDateInput.value = tx.date;
    els.editNoteInput.value = tx.note || "";

    els.editModal.classList.remove("hidden");
    els.editAmountInput.focus();
  }

  function closeEditModal() {
    els.editModal.classList.add("hidden");
    els.editId.value = "";
  }

  function handleEditSubmit(event) {
    event.preventDefault();
    els.editFormError.classList.add("hidden");

    const id = els.editId.value;
    const type = getSelectedEditType();
    const amount = Number.parseFloat(els.editAmountInput.value.replace(",", "."));
    const date = els.editDateInput.value;
    const category = els.editCategorySelect.value;
    const note = els.editNoteInput.value.trim();

    if (!Number.isFinite(amount) || amount <= 0) {
      els.editFormError.textContent = "Введите корректную сумму больше нуля.";
      els.editFormError.classList.remove("hidden");
      els.editAmountInput.focus();
      return;
    }

    if (!date) {
      els.editFormError.textContent = "Выберите дату операции.";
      els.editFormError.classList.remove("hidden");
      els.editDateInput.focus();
      return;
    }

    const index = state.transactions.findIndex((tx) => tx.id === id);
    if (index !== -1) {
      state.transactions[index] = {
        ...state.transactions[index],
        type,
        amount: Math.round(amount * 100) / 100,
        category,
        date,
        note
      };
      App.saveTransactions(state.transactions);
    }

    closeEditModal();
    renderAll();
  }

  function deleteTransaction(id) {
    const tx = state.transactions.find((item) => item.id === id);
    if (!tx) return;

    if (!confirm(`Удалить операцию «${tx.category}» на сумму ${App.formatMoney(tx.amount, state.currency)}?`)) {
      return;
    }

    state.transactions = state.transactions.filter((item) => item.id !== id);
    App.saveTransactions(state.transactions);
    renderAll();
  }

  function bindEvents() {
    els.filterPeriod.addEventListener("change", (e) => {
      state.filters.period = e.target.value;
      renderTransactions();
    });

    els.filterType.addEventListener("change", (e) => {
      state.filters.type = e.target.value;
      populateCategoryFilter();
      renderTransactions();
    });

    els.filterCategory.addEventListener("change", (e) => {
      state.filters.category = e.target.value;
      renderTransactions();
    });

    els.filterSearch.addEventListener("input", (e) => {
      state.filters.search = e.target.value;
      renderTransactions();
    });

    els.resetFiltersBtn.addEventListener("click", () => {
      state.filters.period = "all";
      state.filters.type = "all";
      state.filters.category = "all";
      state.filters.search = "";

      els.filterPeriod.value = "all";
      els.filterType.value = "all";
      els.filterSearch.value = "";
      populateCategoryFilter();
      renderTransactions();
    });

    els.clearAllBtn.addEventListener("click", () => {
      if (state.transactions.length === 0) return;
      if (!confirm("Вы уверены, что хотите удалить все операции? Это действие необратимо.")) {
        return;
      }
      state.transactions = [];
      App.saveTransactions(state.transactions);
      renderAll();
    });

    els.editTypeRadios.forEach((radio) => {
      radio.addEventListener("change", () => {
        App.populateCategorySelect(els.editCategorySelect, getSelectedEditType());
      });
    });

    els.editForm.addEventListener("submit", handleEditSubmit);
    els.closeModalBtn.addEventListener("click", closeEditModal);
    els.cancelModalBtn.addEventListener("click", closeEditModal);
    els.editModal.addEventListener("click", (e) => {
      if (e.target === els.editModal) closeEditModal();
    });

    App.bindHeaderActions({
      getState: () => state,
      onCurrencyChange: (nextCurrency) => {
        state.currency = nextCurrency;
        renderTransactions();
      },
      onTransactionsImported: (nextTransactions) => {
        state.transactions = nextTransactions;
        renderAll();
      }
    });
  }

  function init() {
    bindEvents();
    renderAll();
  }

  init();
})();
