(() => {
  const STORAGE_KEY = "lateToOffice.state.v1";
  const excuses = Array.isArray(window.EXCUSES_DATA) ? window.EXCUSES_DATA : [];

  const CATEGORY_LABELS = {
    all: "All",
    commute: "🚗 Commute",
    home: "🏠 Home & Tech",
    errands: "🩺 Errands & Health",
    pets: "🐾 Pets & Family",
    creative: "🎭 Creative"
  };

  // DOM Elements
  const remainingCountEl = document.getElementById("remainingCount");
  const deckStatusEl = document.getElementById("deckStatus");
  const resetDeckBtn = document.getElementById("resetDeckBtn");
  const filterChips = document.querySelectorAll(".chip");
  const excuseCard = document.getElementById("excuseCard");
  const excuseCategoryEl = document.getElementById("excuseCategory");
  const excuseBelievabilityEl = document.getElementById("excuseBelievability");
  const excuseTextEl = document.getElementById("excuseText");
  const generateBtn = document.getElementById("generateBtn");
  const copyBtn = document.getElementById("copyBtn");
  const exhaustedBanner = document.getElementById("exhaustedBanner");
  const reshuffleBtn = document.getElementById("reshuffleBtn");

  const tabHistory = document.getElementById("tabHistory");
  const tabAll = document.getElementById("tabAll");
  const panelHistory = document.getElementById("panelHistory");
  const panelAll = document.getElementById("panelAll");
  const historyCountEl = document.getElementById("historyCount");
  const allCountEl = document.getElementById("allCount");
  const historyEmptyEl = document.getElementById("historyEmpty");
  const historyListEl = document.getElementById("historyList");
  const allListEl = document.getElementById("allList");
  const searchInput = document.getElementById("searchInput");
  const toastEl = document.getElementById("toast");

  // State
  let state = loadState();
  let activeCategory = "all";
  let currentExcuse = null;
  let toastTimer = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          usedIds: Array.isArray(parsed.usedIds) ? parsed.usedIds : [],
          historyIds: Array.isArray(parsed.historyIds) ? parsed.historyIds : [],
          lastShownId: typeof parsed.lastShownId === "number" ? parsed.lastShownId : null
        };
      }
    } catch {
      // Ignore storage errors
    }
    return { usedIds: [], historyIds: [], lastShownId: null };
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage errors
    }
  }

  function shuffle(array) {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function getFilteredPool(category = activeCategory) {
    if (category === "all") return excuses;
    return excuses.filter((item) => item.category === category);
  }

  function getUnseenPool(category = activeCategory) {
    const usedSet = new Set(state.usedIds);
    return getFilteredPool(category).filter((item) => !usedSet.has(item.id));
  }

  function formatBelievability(score) {
    const filled = "●".repeat(score);
    const empty = "○".repeat(5 - score);
    return `Believability: ${filled}${empty}`;
  }

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("show");
    }, 2200);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      showToast("Copied excuse to clipboard!");
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      showToast("Copied excuse to clipboard!");
    }
  }

  function generateExcuse() {
    const unseen = getUnseenPool(activeCategory);
    if (unseen.length === 0) {
      updateUI();
      return;
    }

    // Shuffle unseen excuses and avoid repeating the immediately previous excuse if possible
    const shuffled = shuffle(unseen);
    let next = shuffled[0];
    if (shuffled.length > 1 && next.id === state.lastShownId) {
      next = shuffled[1];
    }

    state.usedIds.push(next.id);
    state.historyIds.unshift(next.id);
    state.lastShownId = next.id;
    currentExcuse = next;
    saveState();

    renderCurrentExcuse(next);
    updateUI();
  }

  function renderCurrentExcuse(excuse) {
    excuseCategoryEl.textContent = CATEGORY_LABELS[excuse.category] || excuse.category;
    excuseBelievabilityEl.textContent = formatBelievability(excuse.believability);
    excuseTextEl.textContent = `"${excuse.text}"`;
    copyBtn.disabled = false;

    excuseCard.classList.remove("pop");
    void excuseCard.offsetWidth; // trigger reflow for animation
    excuseCard.classList.add("pop");
  }

  function resetCategoryOrAll(onlyActiveCategory = false) {
    if (onlyActiveCategory && activeCategory !== "all") {
      const activeIds = new Set(getFilteredPool(activeCategory).map((e) => e.id));
      state.usedIds = state.usedIds.filter((id) => !activeIds.has(id));
    } else {
      state.usedIds = [];
      state.historyIds = [];
      state.lastShownId = null;
      currentExcuse = null;
      excuseCategoryEl.textContent = "Ready";
      excuseBelievabilityEl.textContent = "";
      excuseTextEl.innerHTML =
        "Click <strong>Generate Excuse</strong> below to get a unique, non-repeating reason for being late.";
      copyBtn.disabled = true;
    }
    saveState();
    updateUI();
    showToast(
      onlyActiveCategory && activeCategory !== "all"
        ? `Reshuffled ${CATEGORY_LABELS[activeCategory]} excuses!`
        : "Deck reset and reshuffled!"
    );
  }

  function renderHistoryList() {
    const byId = new Map(excuses.map((e) => [e.id, e]));
    historyCountEl.textContent = String(state.historyIds.length);
    historyListEl.innerHTML = "";

    if (state.historyIds.length === 0) {
      historyEmptyEl.classList.remove("hidden");
      return;
    }

    historyEmptyEl.classList.add("hidden");
    state.historyIds.forEach((id, index) => {
      const item = byId.get(id);
      if (!item) return;

      const li = document.createElement("li");
      li.className = "list-item";

      const top = document.createElement("div");
      top.className = "list-item-top";
      top.innerHTML = `<span>#${state.historyIds.length - index} • ${CATEGORY_LABELS[item.category]}</span><span>${formatBelievability(item.believability)}</span>`;

      const text = document.createElement("p");
      text.className = "list-item-text";
      text.textContent = item.text;

      const actions = document.createElement("div");
      actions.className = "list-item-actions";

      const copyMiniBtn = document.createElement("button");
      copyMiniBtn.type = "button";
      copyMiniBtn.className = "mini-copy";
      copyMiniBtn.textContent = "Copy";
      copyMiniBtn.addEventListener("click", () => copyText(item.text));

      actions.appendChild(document.createElement("span"));
      actions.appendChild(copyMiniBtn);

      li.append(top, text, actions);
      historyListEl.appendChild(li);
    });
  }

  function renderAllList() {
    const query = searchInput.value.trim().toLowerCase();
    const usedSet = new Set(state.usedIds);
    const filtered = getFilteredPool(activeCategory).filter((item) =>
      item.text.toLowerCase().includes(query)
    );

    allCountEl.textContent = String(excuses.length);
    allListEl.innerHTML = "";

    if (filtered.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty-state";
      empty.textContent = "No excuses match your search.";
      allListEl.appendChild(empty);
      return;
    }

    filtered.forEach((item) => {
      const isUsed = usedSet.has(item.id);
      const li = document.createElement("li");
      li.className = "list-item";

      const top = document.createElement("div");
      top.className = "list-item-top";
      top.innerHTML = `<span>${CATEGORY_LABELS[item.category]}</span>`;

      const status = document.createElement("span");
      status.className = `status-pill ${isUsed ? "used" : "unseen"}`;
      status.textContent = isUsed ? "Used" : "Unseen";
      top.appendChild(status);

      const text = document.createElement("p");
      text.className = "list-item-text";
      text.textContent = item.text;

      const actions = document.createElement("div");
      actions.className = "list-item-actions";
      const meta = document.createElement("span");
      meta.style.fontSize = "0.75rem";
      meta.style.color = "var(--text-muted)";
      meta.textContent = formatBelievability(item.believability);

      const copyMiniBtn = document.createElement("button");
      copyMiniBtn.type = "button";
      copyMiniBtn.className = "mini-copy";
      copyMiniBtn.textContent = "Copy";
      copyMiniBtn.addEventListener("click", () => copyText(item.text));

      actions.append(meta, copyMiniBtn);
      li.append(top, text, actions);
      allListEl.appendChild(li);
    });
  }

  function updateUI() {
    const unseen = getUnseenPool(activeCategory);
    remainingCountEl.textContent = String(unseen.length);
    deckStatusEl.classList.toggle("empty", unseen.length === 0);
    generateBtn.disabled = unseen.length === 0;
    exhaustedBanner.classList.toggle("hidden", unseen.length > 0);

    renderHistoryList();
    renderAllList();
  }

  function switchTab(tab) {
    const isHistory = tab === "history";
    tabHistory.classList.toggle("active", isHistory);
    tabAll.classList.toggle("active", !isHistory);
    tabHistory.setAttribute("aria-selected", String(isHistory));
    tabAll.setAttribute("aria-selected", String(!isHistory));
    panelHistory.classList.toggle("active", isHistory);
    panelAll.classList.toggle("active", !isHistory);
    panelHistory.hidden = !isHistory;
    panelAll.hidden = isHistory;
  }

  // Event Listeners
  generateBtn.addEventListener("click", generateExcuse);
  copyBtn.addEventListener("click", () => {
    if (currentExcuse) copyText(currentExcuse.text);
  });
  resetDeckBtn.addEventListener("click", () => resetCategoryOrAll(false));
  reshuffleBtn.addEventListener("click", () => resetCategoryOrAll(true));

  filterChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      filterChips.forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      activeCategory = chip.dataset.category || "all";
      updateUI();
    });
  });

  tabHistory.addEventListener("click", () => switchTab("history"));
  tabAll.addEventListener("click", () => switchTab("all"));
  searchInput.addEventListener("input", renderAllList);

  // Restore last shown excuse if available
  if (state.lastShownId !== null) {
    const found = excuses.find((e) => e.id === state.lastShownId);
    if (found) {
      currentExcuse = found;
      renderCurrentExcuse(found);
    }
  }

  updateUI();
})();
