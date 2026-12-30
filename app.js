(function () {
  "use strict";

  var STORAGE_KEY = "oggi-puoi-v1";
  var state = loadState();

  var $ = function (id) { return document.getElementById(id); };

  function emptyState() {
    return { salary: 0, fixed: [], expenses: [], goals: [] };
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyState();
      var data = JSON.parse(raw);
      if (!data || typeof data !== "object") return emptyState();
      return {
        salary: typeof data.salary === "number" && data.salary > 0 ? data.salary : 0,
        fixed: Array.isArray(data.fixed)
          ? data.fixed.filter(function (f) {
              return f && typeof f.amount === "number" && f.amount > 0;
            }).map(function (f) {
              return {
                id: String(f.id || Date.now() + Math.random()),
                name: String(f.name || "Spesa"),
                amount: f.amount
              };
            })
          : [],
        expenses: Array.isArray(data.expenses)
          ? data.expenses.filter(function (e) {
              return e && typeof e.amount === "number" && e.amount > 0;
            }).map(function (e) {
              return {
                id: String(e.id || Date.now() + Math.random()),
                desc: String(e.desc || ""),
                amount: e.amount,
                date: String(e.date || ""),
                month: String(e.month || "")
              };
            })
          : [],
        goals: Array.isArray(data.goals)
          ? data.goals.filter(function (g) {
              return g && typeof g.target === "number" && g.target > 0;
            }).map(function (g) {
              return {
                id: String(g.id || Date.now() + Math.random()),
                name: String(g.name || "Obiettivo"),
                target: g.target,
                saved: typeof g.saved === "number" && g.saved > 0 ? g.saved : 0,
                month: String(g.month || "")
              };
            })
          : []
      };
    } catch (err) {
      return emptyState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      /* storage may be unavailable: the prototype still works in memory */
    }
  }

  function euro(n) {
    return new Intl.NumberFormat("it-IT", {
      style: "currency",
      currency: "EUR"
    }).format(n);
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  function parseAmount(value) {
    var clean = String(value).replace(/\s/g, "").replace(",", ".");
    if (!/^\d+(\.\d{1,2})?$/.test(clean)) return NaN;
    var n = Number(clean);
    if (!isFinite(n) || n <= 0 || n > 10000000) return NaN;
    return round2(n);
  }

  function formatDate(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    return new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short" }).format(d);
  }

  function monthKey(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  }

  function sum(list, field) {
    return round2(list.reduce(function (acc, item) { return acc + item[field]; }, 0));
  }

  function showError(id, message) {
    var el = $(id);
    el.textContent = message;
    el.hidden = false;
  }

  function clearError(id) {
    $(id).hidden = true;
  }

  function render() {
    var now = new Date();
    var key = monthKey(now);
    var daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    var daysLeft = daysInMonth - now.getDate() + 1;

    // Monthly goals: the saved amount restarts every month
    var rolled = false;
    state.goals.forEach(function (g) {
      if (g.month !== key) {
        g.saved = 0;
        g.month = key;
        rolled = true;
      }
    });
    if (rolled) saveState();

    var salary = state.salary;
    var fixedTotal = sum(state.fixed, "amount");
    var monthExpenses = state.expenses.filter(function (e) { return e.month === key; });
    var spent = sum(monthExpenses, "amount");
    var savedTotal = sum(state.goals, "saved");

    var budget = round2(salary - fixedTotal); // money for day-to-day spending + saving
    var available = round2(salary - fixedTotal - spent - savedTotal);
    var daily = available > 0 ? Math.floor((available / daysLeft) * 100) / 100 : 0;

    // Setup card only when the salary is missing
    $("setupCard").hidden = salary > 0;

    // Hero
    var hero = document.querySelector(".hero");
    var heroAmount = $("heroAmount");
    var heroSub = $("heroSub");
    var heroNote = $("heroNote");
    var barFill = $("barFill");

    if (salary <= 0) {
      hero.classList.remove("over");
      heroAmount.textContent = "—";
      heroSub.textContent = "Inserisci lo stipendio per sapere quanto puoi spendere oggi.";
      heroNote.hidden = true;
      barFill.style.width = "0%";
    } else {
      hero.classList.toggle("over", available < 0);
      heroAmount.innerHTML = euro(daily).replace(/\u00a0/g, " ").replace("€", '<span class="cur">€</span>');

      if (available < 0) {
        heroSub.textContent = "Hai superato il budget di " + euro(Math.abs(available)) + " questo mese.";
      } else if (available === 0) {
        heroSub.textContent = "Hai finito i soldi per questo mese. Si riparte il primo del mese.";
      } else if (daysLeft === 1) {
        heroSub.textContent = "Ti resta 1 giorno questo mese: domani si azzera.";
      } else {
        heroSub.textContent = "Ti restano " + daysLeft + " giorni questo mese.";
      }

      if (budget > 0) {
        var pct = Math.max(0, Math.min(100, ((spent + savedTotal) / budget) * 100));
        barFill.style.width = pct.toFixed(1) + "%";
        heroNote.hidden = false;
        heroNote.textContent = savedTotal > 0
          ? "Hai speso " + euro(spent) + " e messo da parte " + euro(savedTotal) + " su " + euro(budget) + " per le spese del mese."
          : "Hai speso " + euro(spent) + " su " + euro(budget) + " per le spese del mese.";
      } else {
        barFill.style.width = spent + savedTotal > 0 ? "100%" : "0%";
        heroNote.hidden = spent + savedTotal <= 0;
        heroNote.textContent = savedTotal > 0
          ? "Hai speso " + euro(spent) + " e messo da parte " + euro(savedTotal) + " questo mese."
          : "Hai speso " + euro(spent) + " questo mese.";
      }
    }

    // Summary
    $("sumSalary").textContent = salary > 0 ? euro(salary) : "—";
    $("sumFixed").textContent = salary > 0 ? "− " + euro(fixedTotal) : "—";
    $("sumSpent").textContent = salary > 0 ? "− " + euro(spent) : "—";
    $("sumSaved").textContent = salary > 0 ? "− " + euro(savedTotal) : "—";
    var sumLeft = $("sumLeft");
    if (salary > 0) {
      sumLeft.textContent = euro(available);
      sumLeft.classList.toggle("negative", available < 0);
    } else {
      sumLeft.textContent = "—";
      sumLeft.classList.remove("negative");
    }

    // Salary field inside settings (do not disturb typing)
    var salaryInput = $("salaryInput");
    if (document.activeElement !== salaryInput) {
      salaryInput.value = salary > 0 ? String(salary).replace(".", ",") : "";
    }

    // Month expenses list
    var list = $("expenseList");
    list.innerHTML = "";
    $("emptyExpenses").hidden = monthExpenses.length > 0;
    $("monthTotal").textContent = monthExpenses.length > 0 ? "Totale: " + euro(spent) : "";

    monthExpenses.slice().reverse().forEach(function (e) {
      list.appendChild(expenseItem(e, function () {
        state.expenses = state.expenses.filter(function (x) { return x.id !== e.id; });
        saveState();
        render();
      }, "Elimina spesa: " + e.desc));
    });

    // Goals list
    var goalsList = $("goalsList");
    goalsList.innerHTML = "";
    $("emptyGoals").hidden = state.goals.length > 0;
    $("goalsTotal").textContent = savedTotal > 0 ? "Da parte: " + euro(savedTotal) : "";

    state.goals.forEach(function (g) {
      goalsList.appendChild(goalItem(g));
    });

    // Fixed expenses list
    var fixedList = $("fixedList");
    fixedList.innerHTML = "";
    $("emptyFixed").hidden = state.fixed.length > 0;
    $("fixedTotal").textContent = state.fixed.length > 0 ? "Totale: " + euro(fixedTotal) : "";

    state.fixed.forEach(function (f) {
      fixedList.appendChild(expenseItem(
        { desc: f.name, amount: f.amount, meta: "Ogni mese" },
        function () {
          state.fixed = state.fixed.filter(function (x) { return x.id !== f.id; });
          saveState();
          render();
        },
        "Elimina spesa fissa: " + f.name
      ));
    });
  }

  function expenseItem(e, onDelete, ariaLabel) {
    var li = document.createElement("li");
    li.className = "expense";

    var main = document.createElement("div");
    main.className = "expense-main";

    var desc = document.createElement("div");
    desc.className = "expense-desc";
    desc.textContent = e.desc;

    var meta = document.createElement("div");
    meta.className = "expense-meta";
    var dateText = e.meta !== undefined ? e.meta : formatDate(e.date);
    meta.textContent = dateText;

    main.appendChild(desc);
    main.appendChild(meta);

    var amount = document.createElement("div");
    amount.className = "expense-amount";
    amount.textContent = euro(e.amount);

    var del = document.createElement("button");
    del.type = "button";
    del.className = "del";
    del.setAttribute("aria-label", ariaLabel);
    del.title = "Elimina";
    del.textContent = "×";
    del.addEventListener("click", onDelete);

    li.appendChild(main);
    li.appendChild(amount);
    li.appendChild(del);
    return li;
  }

  function goalItem(g) {
    var reached = g.saved >= g.target;
    var li = document.createElement("li");
    li.className = "goal" + (reached ? " done" : "");

    var head = document.createElement("div");
    head.className = "goal-head";

    var name = document.createElement("div");
    name.className = "goal-name";
    name.textContent = g.name;

    var del = document.createElement("button");
    del.type = "button";
    del.className = "del";
    del.setAttribute("aria-label", "Elimina obiettivo: " + g.name);
    del.title = "Elimina";
    del.textContent = "×";
    del.addEventListener("click", function () {
      var ok = window.confirm(
        "Eliminare l'obiettivo \"" + g.name + "\"?" +
        (g.saved > 0 ? " I " + euro(g.saved) + " messi da parte tornano disponibili." : "")
      );
      if (!ok) return;
      state.goals = state.goals.filter(function (x) { return x.id !== g.id; });
      saveState();
      render();
    });

    head.appendChild(name);
    head.appendChild(del);

    var numbers = document.createElement("div");
    numbers.className = "goal-numbers";
    if (reached) {
      numbers.innerHTML = '<span class="goal-saved">' + euro(g.saved) + "</span> di " +
        euro(g.target) + ' <span class="goal-done">· Obiettivo raggiunto!</span>';
    } else {
      numbers.innerHTML = '<span class="goal-saved">' + euro(g.saved) + "</span> di " +
        euro(g.target) + ' <span class="goal-left">· mancano ' + euro(round2(g.target - g.saved)) + "</span>";
    }

    var bar = document.createElement("div");
    bar.className = "goal-bar";
    var fill = document.createElement("div");
    fill.className = "goal-fill";
    fill.style.width = Math.max(0, Math.min(100, (g.saved / g.target) * 100)).toFixed(1) + "%";
    bar.appendChild(fill);

    var form = document.createElement("form");
    form.className = "goal-save";
    form.setAttribute("autocomplete", "off");
    form.setAttribute("novalidate", "");

    var input = document.createElement("input");
    input.type = "text";
    input.setAttribute("inputmode", "decimal");
    input.placeholder = "Importo";
    input.setAttribute("aria-label", "Importo da mettere da parte per: " + g.name);
    input.maxLength = 12;

    var minus = document.createElement("button");
    minus.type = "button";
    minus.className = "btn small outline";
    minus.setAttribute("aria-label", "Togli dal messo da parte: " + g.name);
    minus.title = "Togli";
    minus.textContent = "−";

    var plus = document.createElement("button");
    plus.type = "submit";
    plus.className = "btn small";
    plus.setAttribute("aria-label", "Metti da parte per: " + g.name);
    plus.title = "Metti da parte";
    plus.textContent = "+";

    function applyDelta(sign) {
      var amount = parseAmount(input.value);
      if (isNaN(amount)) {
        showError("goalError", "Scrivi quanto vuoi mettere da parte, per esempio 20.");
        input.focus();
        return;
      }
      clearError("goalError");
      var next = round2(g.saved + sign * amount);
      g.saved = Math.max(0, Math.min(next, 10000000));
      g.month = monthKey(new Date());
      saveState();
      render();
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      applyDelta(1);
    });
    minus.addEventListener("click", function () {
      applyDelta(-1);
    });

    form.appendChild(input);
    form.appendChild(minus);
    form.appendChild(plus);

    li.appendChild(head);
    li.appendChild(numbers);
    li.appendChild(bar);
    li.appendChild(form);
    return li;
  }

  // Setup: first salary
  $("setupForm").addEventListener("submit", function (event) {
    event.preventDefault();
    var input = $("setupSalary");
    var value = parseAmount(input.value);
    if (isNaN(value)) {
      showError("setupError", "Inserisci un importo valido, per esempio 1500.");
      input.focus();
      return;
    }
    clearError("setupError");
    state.salary = value;
    saveState();
    input.value = "";
    render();
  });

  // Add expense
  $("expenseForm").addEventListener("submit", function (event) {
    event.preventDefault();
    var descInput = $("desc");
    var amountInput = $("amount");

    var desc = descInput.value.trim();
    var amount = parseAmount(amountInput.value);

    if (!desc) {
      showError("formError", "Scrivi per cosa è la spesa.");
      descInput.focus();
      return;
    }
    if (isNaN(amount)) {
      showError("formError", "Inserisci un importo valido, per esempio 12,50.");
      amountInput.focus();
      return;
    }
    clearError("formError");

    var now = new Date();
    state.expenses.push({
      id: now.getTime().toString(36) + Math.random().toString(36).slice(2, 7),
      desc: desc,
      amount: amount,
      date: now.toISOString(),
      month: monthKey(now)
    });
    saveState();

    descInput.value = "";
    amountInput.value = "";
    descInput.focus();
    render();
  });

  // Add goal
  $("goalForm").addEventListener("submit", function (event) {
    event.preventDefault();
    var nameInput = $("goalName");
    var targetInput = $("goalTarget");

    var name = nameInput.value.trim();
    var target = parseAmount(targetInput.value);

    if (!name) {
      showError("goalError", "Scrivi il nome dell'obiettivo, per esempio \"Mettere da parte\".");
      nameInput.focus();
      return;
    }
    if (isNaN(target)) {
      showError("goalError", "Inserisci un importo valido, per esempio 150.");
      targetInput.focus();
      return;
    }
    clearError("goalError");

    state.goals.push({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      name: name,
      target: target,
      saved: 0,
      month: monthKey(new Date())
    });
    saveState();

    nameInput.value = "";
    targetInput.value = "";
    nameInput.focus();
    render();
  });

  // Add fixed expense
  $("fixedForm").addEventListener("submit", function (event) {
    event.preventDefault();
    var nameInput = $("fixedName");
    var amountInput = $("fixedAmount");

    var name = nameInput.value.trim();
    var amount = parseAmount(amountInput.value);

    if (!name) {
      showError("fixedError", "Scrivi il nome della spesa fissa.");
      nameInput.focus();
      return;
    }
    if (isNaN(amount)) {
      showError("fixedError", "Inserisci un importo valido, per esempio 650.");
      amountInput.focus();
      return;
    }
    clearError("fixedError");

    state.fixed.push({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      name: name,
      amount: amount
    });
    saveState();

    nameInput.value = "";
    amountInput.value = "";
    nameInput.focus();
    render();
  });

  // Salary in settings
  var salaryInput = $("salaryInput");
  salaryInput.addEventListener("input", function () {
    var value = parseAmount(salaryInput.value);
    if (isNaN(value)) return;
    state.salary = value;
    saveState();
    render();
  });
  salaryInput.addEventListener("blur", function () {
    render();
  });

  render();

  // Offline support: register the service worker
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {
        /* without a service worker the app still works online */
      });
    });
  }
})();
