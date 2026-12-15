(() => {
  const STORAGE_KEY = "lateToOffice.state.v2";

  const SECTIONS = {
    late: {
      badge: "⏰",
      subtitle: "Fresh, non-repeating excuses for when you're running behind",
      buttonLabel: "Generate Excuse",
      allTabLabel: "All Excuses",
      searchPlaceholder: "Search all excuses...",
      emptyPrompt:
        "Click <strong>Generate Excuse</strong> below to get a unique, non-repeating reason for being late.",
      ratingLabel: "Believability",
      items: Array.isArray(window.EXCUSES_DATA) ? window.EXCUSES_DATA : [],
      categories: [
        { key: "all", label: "All" },
        { key: "commute", label: "🚗 Commute" },
        { key: "home", label: "🏠 Home & Tech" },
        { key: "errands", label: "🩺 Errands & Health" },
        { key: "pets", label: "🐾 Pets & Family" },
        { key: "creative", label: "🎭 Creative" }
      ]
    },
    extraWork: {
      badge: "💼",
      subtitle: "Polite, non-repeating replies when your manager assigns extra work",
      buttonLabel: "Generate Reply",
      allTabLabel: "All Replies",
      searchPlaceholder: "Search all replies...",
      emptyPrompt:
        "Click <strong>Generate Reply</strong> below to get a unique, non-repeating response for your manager.",
      ratingLabel: "Tact",
      items: Array.isArray(window.EXTRA_WORK_REPLIES) ? window.EXTRA_WORK_REPLIES : [],
      categories: [
        { key: "all", label: "All" },
        { key: "prioritize", label: "🎯 Reprioritize" },
        { key: "timeline", label: "📅 Timeline" },
        { key: "scope", label: "🤝 Scope & Delegate" },
        { key: "polite", label: "💬 Polite Pushback" },
        { key: "witty", label: "😏 Light & Witty" }
      ]
    },
    wfh: {
      badge: "🏠",
      subtitle: "Believable, non-repeating excuses to work from home today",
      buttonLabel: "Generate WFH Excuse",
      allTabLabel: "All WFH Excuses",
      searchPlaceholder: "Search all WFH excuses...",
      emptyPrompt:
        "Click <strong>Generate WFH Excuse</strong> below to get a unique, non-repeating reason to work from home.",
      ratingLabel: "Believability",
      items: Array.isArray(window.WFH_EXCUSES) ? window.WFH_EXCUSES : [],
      categories: [
        { key: "all", label: "All" },
        { key: "home", label: "🔧 Home & Deliveries" },
        { key: "focus", label: "🎧 Deep Focus" },
        { key: "commute", label: "🌧️ Weather & Transit" },
        { key: "health", label: "🤒 Mild Symptoms" },
        { key: "family", label: "🏡 Family & Errands" }
      ]
    }
  };

  // DOM Elements
  const brandBadgeEl = document.getElementById("brandBadge");
  const appSubtitleEl = document.getElementById("appSubtitle");
  const remainingCountEl = document.getElementById("remainingCount");
  const deckStatusEl = document.getElementById("deckStatus");
  const resetDeckBtn = document.getElementById("resetDeckBtn");
  const modeButtons = document.querySelectorAll(".mode-btn");
  const filterBarEl = document.getElementById("filterBar");
  const excuseCard = document.getElementById("excuseCard");
  const excuseCategoryEl = document.getElementById("excuseCategory");
  const excuseBelievabilityEl = document.getElementById("excuseBelievability");
  const excuseTextEl = document.getElementById("excuseText");
  const generateBtn = document.getElementById("generateBtn");
  const generateBtnLabelEl = document.getElementById("generateBtnLabel");
  const copyBtn = document.getElementById("copyBtn");
  const exhaustedBanner = document.getElementById("exhaustedBanner");
  const reshuffleBtn = document.getElementById("reshuffleBtn");

  const tabHistory = document.getElementById("tabHistory");
  const tabAll = document.getElementById("tabAll");
  const panelHistory = document.getElementById("panelHistory");
  const panelAll = document.getElementById("panelAll");
  const historyCountEl = document.getElementById("historyCount");
  const allTabLabelEl = document.getElementById("allTabLabel");
  const allCountEl = document.getElementById("allCount");
  const historyEmptyEl = document.getElementById("historyEmpty");
  const historyListEl = document.getElementById("historyList");
  const allListEl = document.getElementById("allList");
  const searchInput = document.getElementById("searchInput");
  const toastEl = document.getElementById("toast");

  function createEmptySectionState() {
    return { usedIds: [], historyIds: [], lastShownId: null, activeCategory: "all" };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          activeMode: SECTIONS[parsed.activeMode] ? parsed.activeMode : "late",
          sections: {
            late: { ...createEmptySectionState(), ...(parsed.sections?.late || {}) },
            extraWork: { ...createEmptySectionState(), ...(parsed.sections?.extraWork || {}) },
            wfh: { ...createEmptySectionState(), ...(parsed.sections?.wfh || {}) }
          }
        };
      }
    } catch {
      // Ignore storage errors
    }
    return {
      activeMode: "late",
      sections: {
        late: createEmptySectionState(),
        extraWork: createEmptySectionState(),
        wfh: createEmptySectionState()
      }
    };
  }

  let state = loadState();
  let toastTimer = null;

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage errors
    }
  }

  function getConfig() {
    return SECTIONS[state.activeMode];
  }

  function getSectionState() {
    return state.sections[state.activeMode];
  }

  function getCategoryLabel(categoryKey) {
    const found = getConfig().categories.find((c) => c.key === categoryKey);
    return found ? found.label : categoryKey;
  }

  function shuffle(array) {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function getFilteredPool(category = getSectionState().activeCategory) {
    const { items } = getConfig();
    if (category === "all") return items;
    return items.filter((item) => item.category === category);
  }

  function getUnseenPool(category = getSectionState().activeCategory) {
    const usedSet = new Set(getSectionState().usedIds);
    return getFilteredPool(category).filter((item) => !usedSet.has(item.id));
  }

  function formatRating(score) {
    const filled = "●".repeat(score);
    const empty = "○".repeat(5 - score);
    return `${getConfig().ratingLabel}: ${filled}${empty}`;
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
      showToast("Copied message to clipboard!");
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      showToast("Copied message to clipboard!");
    }
  }

  function renderFilterChips() {
    const config = getConfig();
    const secState = getSectionState();
    filterBarEl.innerHTML = "";

    config.categories.forEach((cat) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `chip ${secState.activeCategory === cat.key ? "active" : ""}`;
      btn.dataset.category = cat.key;
      btn.textContent = cat.label;
      btn.addEventListener("click", () => {
        secState.activeCategory = cat.key;
        saveState();
        renderFilterChips();
        updateUI();
      });
      filterBarEl.appendChild(btn);
    });
  }

  function renderCurrentCard() {
    const config = getConfig();
    const secState = getSectionState();
    const current = config.items.find((item) => item.id === secState.lastShownId) || null;

    if (!current) {
      excuseCategoryEl.textContent = "Ready";
      excuseBelievabilityEl.textContent = "";
      excuseTextEl.innerHTML = config.emptyPrompt;
      copyBtn.disabled = true;
      return;
    }

    excuseCategoryEl.textContent = getCategoryLabel(current.category);
    excuseBelievabilityEl.textContent = formatRating(current.believability);
    excuseTextEl.textContent = `"${current.text}"`;
    copyBtn.disabled = false;
  }

  function generateNext() {
    const secState = getSectionState();
    const unseen = getUnseenPool(secState.activeCategory);
    if (unseen.length === 0) {
      updateUI();
      return;
    }

    const shuffled = shuffle(unseen);
    let next = shuffled[0];
    if (shuffled.length > 1 && next.id === secState.lastShownId) {
      next = shuffled[1];
    }

    secState.usedIds.push(next.id);
    secState.historyIds.unshift(next.id);
    secState.lastShownId = next.id;
    saveState();

    renderCurrentCard();
    excuseCard.classList.remove("pop");
    void excuseCard.offsetWidth;
    excuseCard.classList.add("pop");
    updateUI();
  }

  function resetCategoryOrAll(onlyActiveCategory = false) {
    const secState = getSectionState();
    if (onlyActiveCategory && secState.activeCategory !== "all") {
      const activeIds = new Set(getFilteredPool(secState.activeCategory).map((e) => e.id));
      secState.usedIds = secState.usedIds.filter((id) => !activeIds.has(id));
      showToast(`Reshuffled ${getCategoryLabel(secState.activeCategory)}!`);
    } else {
      secState.usedIds = [];
      secState.historyIds = [];
      secState.lastShownId = null;
      showToast("Deck reset and reshuffled!");
    }
    saveState();
    renderCurrentCard();
    updateUI();
  }

  function renderHistoryList() {
    const { items } = getConfig();
    const secState = getSectionState();
    const byId = new Map(items.map((e) => [e.id, e]));

    historyCountEl.textContent = String(secState.historyIds.length);
    historyListEl.innerHTML = "";

    if (secState.historyIds.length === 0) {
      historyEmptyEl.classList.remove("hidden");
      return;
    }

    historyEmptyEl.classList.add("hidden");
    secState.historyIds.forEach((id, index) => {
      const item = byId.get(id);
      if (!item) return;

      const li = document.createElement("li");
      li.className = "list-item";

      const top = document.createElement("div");
      top.className = "list-item-top";
      top.innerHTML = `<span>#${secState.historyIds.length - index} • ${getCategoryLabel(item.category)}</span><span>${formatRating(item.believability)}</span>`;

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
    const config = getConfig();
    const secState = getSectionState();
    const query = searchInput.value.trim().toLowerCase();
    const usedSet = new Set(secState.usedIds);
    const filtered = getFilteredPool(secState.activeCategory).filter((item) =>
      item.text.toLowerCase().includes(query)
    );

    allCountEl.textContent = String(config.items.length);
    allListEl.innerHTML = "";

    if (filtered.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty-state";
      empty.textContent = "No items match your search.";
      allListEl.appendChild(empty);
      return;
    }

    filtered.forEach((item) => {
      const isUsed = usedSet.has(item.id);
      const li = document.createElement("li");
      li.className = "list-item";

      const top = document.createElement("div");
      top.className = "list-item-top";
      top.innerHTML = `<span>${getCategoryLabel(item.category)}</span>`;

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
      meta.textContent = formatRating(item.believability);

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
    const config = getConfig();
    const secState = getSectionState();
    const unseen = getUnseenPool(secState.activeCategory);

    brandBadgeEl.textContent = config.badge;
    appSubtitleEl.textContent = config.subtitle;
    generateBtnLabelEl.textContent = config.buttonLabel;
    allTabLabelEl.textContent = config.allTabLabel;
    searchInput.placeholder = config.searchPlaceholder;

    remainingCountEl.textContent = String(unseen.length);
    deckStatusEl.classList.toggle("empty", unseen.length === 0);
    generateBtn.disabled = unseen.length === 0;
    exhaustedBanner.classList.toggle("hidden", unseen.length > 0);

    modeButtons.forEach((btn) => {
      const isActive = btn.dataset.mode === state.activeMode;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });

    renderHistoryList();
    renderAllList();
  }

  function switchMode(mode) {
    if (!SECTIONS[mode] || state.activeMode === mode) return;
    state.activeMode = mode;
    searchInput.value = "";
    saveState();
    renderFilterChips();
    renderCurrentCard();
    updateUI();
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
  generateBtn.addEventListener("click", generateNext);
  copyBtn.addEventListener("click", () => {
    const secState = getSectionState();
    const current = getConfig().items.find((item) => item.id === secState.lastShownId);
    if (current) copyText(current.text);
  });
  resetDeckBtn.addEventListener("click", () => resetCategoryOrAll(false));
  reshuffleBtn.addEventListener("click", () => resetCategoryOrAll(true));

  modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => switchMode(btn.dataset.mode));
  });

  tabHistory.addEventListener("click", () => switchTab("history"));
  tabAll.addEventListener("click", () => switchTab("all"));
  searchInput.addEventListener("input", renderAllList);

  // Initial render
  renderFilterChips();
  renderCurrentCard();
  updateUI();
})();
