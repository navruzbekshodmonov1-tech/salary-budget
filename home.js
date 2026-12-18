(() => {
  "use strict";

  const App = window.BudgetApp;
  const RECENT_LIMIT = 8;

  const state = {
    transactions: App.loadTransactions(),
    currency: App.loadCurrency()
  };

  const els = {
    totalBalance: document.getElementById("total-balance"),
    totalIncome: document.getElementById("total-income"),
    totalExpense: document.getElementById("total-expense"),
    incomeCount: document.getElementById("income-count"),
    expenseCount: document.getElementById("expense-count"),
    summaryPeriodLabel: document.getElementById("summary-period-label"),
    form: document.getElementById("transaction-form"),
    formHeading: document.getElementById("form-heading"),
    editingId: document.getElementById("editing-id"),
    cancelEditBtn: document.getElementById("cancel-edit-btn"),
    typeRadios: document.querySelectorAll('input[name="type"]'),
    amountInput: document.getElementById("amount-input"),
    dateInput: document.getElementById("date-input"),
    categorySelect: document.getElementById("category-select"),
    noteInput: document.getElementById("note-input"),
    formError: document.getElementById("form-error"),
    submitBtn: document.getElementById("submit-btn"),
    recentList: document.getElementById("recent-transactions-list")
  };

  function getSelectedFormType() {
    const checked = document.querySelector('input[name="type"]:checked');
    return checked ? checked.value : "expense";
  }

  function showFormError(message) {
    els.formError.textContent = message;
    els.formError.classList.remove("hidden");
  }

  function hideFormError() {
    els.formError.textContent = "";
    els.formError.classList.add("hidden");
  }

  function resetForm(keepTypeAndDate = true) {
    const prevType = getSelectedFormType();
    const prevDate = els.dateInput.value || App.getTodayISO();

    els.editingId.value = "";
    els.formHeading.textContent = "Новая операция";
    els.submitBtn.textContent = "Добавить операцию";
    els.cancelEditBtn.classList.add("hidden");
    els.amountInput.value = "";
    els.noteInput.value = "";
    hideFormError();

    const targetType = keepTypeAndDate ? prevType : "expense";
    els.typeRadios.forEach((radio) => {
      radio.checked = radio.value === targetType;
    });
    App.populateCategorySelect(els.categorySelect, targetType);
    els.dateInput.value = keepTypeAndDate ? prevDate : App.getTodayISO();
  }

  function startEditTransaction(id) {
    const tx = state.transactions.find((item) => item.id === id);
    if (!tx) return;

    els.editingId.value = tx.id;
    els.formHeading.textContent = "Редактировать операцию";
    els.submitBtn.textContent = "Сохранить изменения";
    els.cancelEditBtn.classList.remove("hidden");
    hideFormError();

    els.typeRadios.forEach((radio) => {
      radio.checked = radio.value === tx.type;
    });
    App.populateCategorySelect(els.categorySelect, tx.type, tx.category);

    els.amountInput.value = tx.amount;
    els.dateInput.value = tx.date;
    els.noteInput.value = tx.note || "";
    els.amountInput.focus();
  }

  function deleteTransaction(id) {
    const tx = state.transactions.find((item) => item.id === id);
    if (!tx) return;

    if (!confirm(`Удалить операцию «${tx.category}» на сумму ${App.formatMoney(tx.amount, state.currency)}?`)) {
      return;
    }

    state.transactions = state.transactions.filter((item) => item.id !== id);
    if (els.editingId.value === id) {
      resetForm(false);
    }
    App.saveTransactions(state.transactions);
    renderAll();
  }

  function renderSummary() {
    const currentMonth = App.getCurrentMonthKey();
    const monthTx = App.getPeriodTransactions(state.transactions, currentMonth);

    let income = 0;
    let expense = 0;
    let incomeCnt = 0;
    let expenseCnt = 0;

    monthTx.forEach((tx) => {
      if (tx.type === "income") {
        income += tx.amount;
        incomeCnt += 1;
      } else {
        expense += tx.amount;
        expenseCnt += 1;
      }
    });

    const balance = income - expense;
    const sign = balance > 0 ? "+" : balance < 0 ? "−" : "";

    els.totalBalance.textContent = `${sign}${App.formatMoney(balance, state.currency)}`;
    els.totalBalance.classList.toggle("income-text", balance > 0);
    els.totalBalance.classList.toggle("expense-text", balance < 0);

    els.totalIncome.textContent = `+${App.formatMoney(income, state.currency)}`;
    els.totalExpense.textContent = `−${App.formatMoney(expense, state.currency)}`;
    els.incomeCount.textContent = App.pluralizeOperations(incomeCnt);
    els.expenseCount.textContent = App.pluralizeOperations(expenseCnt);
    els.summaryPeriodLabel.textContent = App.formatMonthLabel(currentMonth);
  }

  function renderRecentTransactions() {
    const recent = state.transactions
      .slice()
      .sort((a, b) => {
        const dateDiff = b.date.localeCompare(a.date);
        if (dateDiff !== 0) return dateDiff;
        return (b.createdAt || 0) - (a.createdAt || 0);
      })
      .slice(0, RECENT_LIMIT);

    els.recentList.innerHTML = "";

    if (recent.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = "Операций пока нет. Добавьте первую запись слева.";
      els.recentList.appendChild(empty);
      return;
    }

    recent.forEach((tx) => {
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
      editBtn.addEventListener("click", () => startEditTransaction(tx.id));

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
      els.recentList.appendChild(row);
    });
  }

  function renderAll() {
    renderSummary();
    renderRecentTransactions();
  }

  function handleFormSubmit(event) {
    event.preventDefault();
    hideFormError();

    const type = getSelectedFormType();
    const rawAmount = els.amountInput.value.replace(",", ".");
    const amount = Number.parseFloat(rawAmount);
    const date = els.dateInput.value;
    const category = els.categorySelect.value;
    const note = els.noteInput.value.trim();

    if (!Number.isFinite(amount) || amount <= 0) {
      showFormError("Введите корректную сумму больше нуля.");
      els.amountInput.focus();
      return;
    }

    if (!date) {
      showFormError("Выберите дату операции.");
      els.dateInput.focus();
      return;
    }

    if (!category) {
      showFormError("Выберите категорию.");
      els.categorySelect.focus();
      return;
    }

    const editingId = els.editingId.value;
    if (editingId) {
      const index = state.transactions.findIndex((tx) => tx.id === editingId);
      if (index !== -1) {
        state.transactions[index] = {
          ...state.transactions[index],
          type,
          amount: Math.round(amount * 100) / 100,
          category,
          date,
          note
        };
      }
      resetForm(false);
    } else {
      const newTx = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        type,
        amount: Math.round(amount * 100) / 100,
        category,
        date,
        note,
        createdAt: Date.now()
      };
      state.transactions.push(newTx);
      resetForm(true);
    }

    App.saveTransactions(state.transactions);
    renderAll();
  }

  function bindEvents() {
    els.typeRadios.forEach((radio) => {
      radio.addEventListener("change", () => {
        App.populateCategorySelect(els.categorySelect, getSelectedFormType());
      });
    });

    els.form.addEventListener("submit", handleFormSubmit);
    els.cancelEditBtn.addEventListener("click", () => resetForm(false));

    App.bindHeaderActions({
      getState: () => state,
      onCurrencyChange: (nextCurrency) => {
        state.currency = nextCurrency;
        renderAll();
      },
      onTransactionsImported: (nextTransactions) => {
        state.transactions = nextTransactions;
        renderAll();
      }
    });
  }

  function init() {
    els.dateInput.value = App.getTodayISO();
    App.populateCategorySelect(els.categorySelect, "expense");
    bindEvents();
    renderAll();
  }

  init();
})();
