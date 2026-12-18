(() => {
  "use strict";

  const App = window.BudgetApp;

  const state = {
    transactions: App.loadTransactions(),
    currency: App.loadCurrency(),
    period: App.getCurrentMonthKey(),
    analyticsType: "expense"
  };

  const els = {
    analyticsPeriod: document.getElementById("analytics-period"),
    totalBalance: document.getElementById("total-balance"),
    totalIncome: document.getElementById("total-income"),
    totalExpense: document.getElementById("total-expense"),
    incomeCount: document.getElementById("income-count"),
    expenseCount: document.getElementById("expense-count"),
    summaryPeriodLabel: document.getElementById("summary-period-label"),
    analyticsTabs: document.querySelectorAll(".mini-tab"),
    categoryBreakdown: document.getElementById("category-breakdown"),
    analyticsMetrics: document.getElementById("analytics-metrics"),
    visualChart: document.getElementById("visual-chart-container")
  };

  function renderSummary() {
    const periodTx = App.getPeriodTransactions(state.transactions, state.period);
    let income = 0;
    let expense = 0;
    let incomeCnt = 0;
    let expenseCnt = 0;

    periodTx.forEach((tx) => {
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

    els.summaryPeriodLabel.textContent =
      state.period === "all" ? "За всё время" : App.formatMonthLabel(state.period);
  }

  function renderBreakdown() {
    const targetType = state.analyticsType;
    const items = App.getPeriodTransactions(state.transactions, state.period).filter(
      (tx) => tx.type === targetType
    );

    els.categoryBreakdown.innerHTML = "";

    if (items.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent =
        targetType === "expense"
          ? "Нет расходов за выбранный период"
          : "Нет доходов за выбранный период";
      els.categoryBreakdown.appendChild(empty);
      return;
    }

    const totalsByCat = new Map();
    let grandTotal = 0;

    items.forEach((tx) => {
      grandTotal += tx.amount;
      totalsByCat.set(tx.category, (totalsByCat.get(tx.category) || 0) + tx.amount);
    });

    const sorted = Array.from(totalsByCat.entries()).sort((a, b) => b[1] - a[1]);

    sorted.forEach(([category, sum]) => {
      const percent = grandTotal > 0 ? Math.round((sum / grandTotal) * 100) : 0;

      const wrapper = document.createElement("div");
      wrapper.className = "breakdown-item";

      const top = document.createElement("div");
      top.className = "breakdown-top";

      const nameEl = document.createElement("span");
      nameEl.className = "breakdown-name";
      nameEl.textContent = category;

      const metaEl = document.createElement("span");
      metaEl.className = "breakdown-meta";
      metaEl.textContent = `${App.formatMoney(sum, state.currency)} (${percent}%)`;

      top.appendChild(nameEl);
      top.appendChild(metaEl);

      const track = document.createElement("div");
      track.className = "progress-track";

      const fill = document.createElement("div");
      fill.className = `progress-fill ${targetType}`;
      fill.style.width = `${percent}%`;

      track.appendChild(fill);
      wrapper.appendChild(top);
      wrapper.appendChild(track);
      els.categoryBreakdown.appendChild(wrapper);
    });
  }

  function getTopCategory(items) {
    if (items.length === 0) return null;
    const totals = new Map();
    items.forEach((tx) => {
      totals.set(tx.category, (totals.get(tx.category) || 0) + tx.amount);
    });
    return Array.from(totals.entries()).sort((a, b) => b[1] - a[1])[0];
  }

  function renderMetrics() {
    const periodTx = App.getPeriodTransactions(state.transactions, state.period);
    els.analyticsMetrics.innerHTML = "";

    if (periodTx.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = "Нет данных за выбранный период";
      els.analyticsMetrics.appendChild(empty);
      return;
    }

    const incomes = periodTx.filter((tx) => tx.type === "income");
    const expenses = periodTx.filter((tx) => tx.type === "expense");

    const totalIncome = incomes.reduce((sum, tx) => sum + tx.amount, 0);
    const totalExpense = expenses.reduce((sum, tx) => sum + tx.amount, 0);

    const savingsRate =
      totalIncome > 0 ? Math.round(((totalIncome - totalExpense) / totalIncome) * 100) : null;
    const avgExpense = expenses.length > 0 ? totalExpense / expenses.length : 0;
    const avgIncome = incomes.length > 0 ? totalIncome / incomes.length : 0;
    const topExpense = getTopCategory(expenses);
    const topIncome = getTopCategory(incomes);

    const rows = [
      {
        label: "Норма сбережений",
        value: savingsRate !== null ? `${savingsRate}%` : "—"
      },
      {
        label: "Средний расход",
        value: expenses.length > 0 ? App.formatMoney(avgExpense, state.currency) : "—"
      },
      {
        label: "Средний доход",
        value: incomes.length > 0 ? App.formatMoney(avgIncome, state.currency) : "—"
      },
      {
        label: "Крупнейшая категория расходов",
        value: topExpense
          ? `${topExpense[0]} (${App.formatMoney(topExpense[1], state.currency)})`
          : "—"
      },
      {
        label: "Крупнейшая категория доходов",
        value: topIncome
          ? `${topIncome[0]} (${App.formatMoney(topIncome[1], state.currency)})`
          : "—"
      },
      {
        label: "Всего операций за период",
        value: App.pluralizeOperations(periodTx.length)
      }
    ];

    rows.forEach(({ label, value }) => {
      const row = document.createElement("div");
      row.className = "stat-row";

      const labelEl = document.createElement("span");
      labelEl.className = "stat-label";
      labelEl.textContent = label;

      const valueEl = document.createElement("span");
      valueEl.className = "stat-value";
      valueEl.textContent = value;

      row.appendChild(labelEl);
      row.appendChild(valueEl);
      els.analyticsMetrics.appendChild(row);
    });
  }

  function renderVisualChart() {
    const periodTx = App.getPeriodTransactions(state.transactions, state.period);
    els.visualChart.innerHTML = "";

    if (periodTx.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = "Нет данных за выбранный период";
      els.visualChart.appendChild(empty);
      return;
    }

    let income = 0;
    let expense = 0;
    periodTx.forEach((tx) => {
      if (tx.type === "income") income += tx.amount;
      else expense += tx.amount;
    });

    const total = income + expense;
    const balance = Math.max(0, income - expense);
    const incPct = total > 0 ? Math.round((income / total) * 100) : 0;
    const expPct = total > 0 ? 100 - incPct : 0;

    // Build SVG pie + bar + trend chart in the reference icon's bold-outlined flat style
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 260 150");
    svg.setAttribute("class", "visual-chart-svg");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Диаграмма доходов, расходов и баланса");

    // Pie chart on the left (center 72, 80, radius 54)
    const cx = 72;
    const cy = 80;
    const r = 52;

    if (income > 0 && expense > 0) {
      const incAngle = (income / total) * Math.PI * 2;
      const startAngle = -Math.PI / 2;
      const midAngle = startAngle + incAngle;

      const x1 = cx + r * Math.cos(startAngle);
      const y1 = cy + r * Math.sin(startAngle);
      const x2 = cx + r * Math.cos(midAngle);
      const y2 = cy + r * Math.sin(midAngle);

      const largeArcInc = incAngle > Math.PI ? 1 : 0;
      const largeArcExp = Math.PI * 2 - incAngle > Math.PI ? 1 : 0;

      const incPath = document.createElementNS(svgNS, "path");
      incPath.setAttribute(
        "d",
        `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArcInc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`
      );
      incPath.setAttribute("fill", "#00D42F");
      incPath.setAttribute("stroke", "#2D2D2D");
      incPath.setAttribute("stroke-width", "3.5");
      incPath.setAttribute("stroke-linejoin", "round");
      svg.appendChild(incPath);

      const expPath = document.createElementNS(svgNS, "path");
      expPath.setAttribute(
        "d",
        `M ${cx} ${cy} L ${x2.toFixed(2)} ${y2.toFixed(2)} A ${r} ${r} 0 ${largeArcExp} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`
      );
      expPath.setAttribute("fill", "#E60049");
      expPath.setAttribute("stroke", "#2D2D2D");
      expPath.setAttribute("stroke-width", "3.5");
      expPath.setAttribute("stroke-linejoin", "round");
      svg.appendChild(expPath);
    } else {
      const circle = document.createElementNS(svgNS, "circle");
      circle.setAttribute("cx", String(cx));
      circle.setAttribute("cy", String(cy));
      circle.setAttribute("r", String(r));
      circle.setAttribute("fill", income > 0 ? "#00D42F" : "#E60049");
      circle.setAttribute("stroke", "#2D2D2D");
      circle.setAttribute("stroke-width", "3.5");
      svg.appendChild(circle);
    }

    // 3-bar + trend line on the right (Balance, Expense, Income)
    const maxVal = Math.max(income, expense, balance, 1);
    const barBaseY = 132;
    const maxBarH = 68;
    const bars = [
      { x: 150, val: balance, color: "#FFD646" },
      { x: 184, val: expense, color: "#E60049" },
      { x: 218, val: income, color: "#00D42F" }
    ];

    const linePoints = [];
    bars.forEach((b) => {
      const h = Math.max(12, Math.round((b.val / maxVal) * maxBarH));
      const y = barBaseY - h;

      const rect = document.createElementNS(svgNS, "rect");
      rect.setAttribute("x", String(b.x));
      rect.setAttribute("y", String(y));
      rect.setAttribute("width", "22");
      rect.setAttribute("height", String(h));
      rect.setAttribute("rx", "3");
      rect.setAttribute("fill", b.color);
      rect.setAttribute("stroke", "#2D2D2D");
      rect.setAttribute("stroke-width", "3.5");
      svg.appendChild(rect);

      linePoints.push({ x: b.x + 11, y: y - 16, color: b.color });
    });

    const baseLine = document.createElementNS(svgNS, "line");
    baseLine.setAttribute("x1", "142");
    baseLine.setAttribute("y1", String(barBaseY));
    baseLine.setAttribute("x2", "248");
    baseLine.setAttribute("y2", String(barBaseY));
    baseLine.setAttribute("stroke", "#2D2D2D");
    baseLine.setAttribute("stroke-width", "3.5");
    baseLine.setAttribute("stroke-linecap", "round");
    svg.appendChild(baseLine);

    const poly = document.createElementNS(svgNS, "polyline");
    poly.setAttribute("points", linePoints.map((p) => `${p.x},${p.y}`).join(" "));
    poly.setAttribute("fill", "none");
    poly.setAttribute("stroke", "#2D2D2D");
    poly.setAttribute("stroke-width", "3.5");
    poly.setAttribute("stroke-linecap", "round");
    poly.setAttribute("stroke-linejoin", "round");
    svg.appendChild(poly);

    linePoints.forEach((p) => {
      const dot = document.createElementNS(svgNS, "circle");
      dot.setAttribute("cx", String(p.x));
      dot.setAttribute("cy", String(p.y));
      dot.setAttribute("r", "5");
      dot.setAttribute("fill", p.color);
      dot.setAttribute("stroke", "#2D2D2D");
      dot.setAttribute("stroke-width", "3");
      svg.appendChild(dot);
    });

    // Legend
    const legend = document.createElement("div");
    legend.className = "chart-legend";

    const legendItems = [
      { label: `Доходы: ${App.formatMoney(income, state.currency)} (${incPct}%)`, color: "#00D42F" },
      { label: `Расходы: ${App.formatMoney(expense, state.currency)} (${expPct}%)`, color: "#E60049" },
      {
        label: `Остаток: ${App.formatMoney(income - expense, state.currency)}`,
        color: "#FFD646"
      }
    ];

    legendItems.forEach((item) => {
      const row = document.createElement("div");
      row.className = "legend-item";

      const swatch = document.createElement("span");
      swatch.className = "legend-swatch";
      swatch.style.backgroundColor = item.color;

      const text = document.createElement("span");
      text.textContent = item.label;

      row.appendChild(swatch);
      row.appendChild(text);
      legend.appendChild(row);
    });

    els.visualChart.appendChild(svg);
    els.visualChart.appendChild(legend);
  }

  function renderAll() {
    state.period = App.populatePeriodSelect(
      els.analyticsPeriod,
      state.transactions,
      state.period
    );
    renderSummary();
    renderVisualChart();
    renderBreakdown();
    renderMetrics();
  }

  function bindEvents() {
    els.analyticsPeriod.addEventListener("change", (e) => {
      state.period = e.target.value;
      renderSummary();
      renderVisualChart();
      renderBreakdown();
      renderMetrics();
    });

    els.analyticsTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        els.analyticsTabs.forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        state.analyticsType = tab.dataset.analyticsType || "expense";
        renderBreakdown();
      });
    });

    App.bindHeaderActions({
      getState: () => state,
      onCurrencyChange: (nextCurrency) => {
        state.currency = nextCurrency;
        renderSummary();
        renderVisualChart();
        renderBreakdown();
        renderMetrics();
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
