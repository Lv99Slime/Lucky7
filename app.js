(function () {
  "use strict";

  const Core = window.Lucky7Core;
  const app = document.getElementById("app");
  const avatarChoices = [
    "\u{1F600}",
    "\u{1F60E}",
    "\u{1F913}",
    "\u{1F9E0}",
    "\u{1F3B2}",
    "\u{1F0CF}",
    "\u{2B50}",
    "\u{1F525}",
  ];
  const PREFS_KEY = "lucky7-classroom-preferences";
  const prefs = { chinese: false, projector: false, quick: false, sound: false, volume: 40 };
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY));
    for (const key of ["chinese", "projector", "quick", "sound"]) prefs[key] = saved?.[key] === true;
    if (Number.isInteger(saved?.volume) && saved.volume > 0 && saved.volume <= 100) prefs.volume = saved.volume;
  } catch { /* Preferences are optional on shared or restricted devices. */ }

  const t = text => prefs.chinese ? window.Lucky7Chinese.label(text) : text;
  const playerLabel = index => `${t("Player")} ${index + 1}`;
  let revealTimer;
  function scheduleReveal() {
    clearTimeout(revealTimer);
    if (!prefs.quick || state?.phase !== "reveal" || document.hidden || app.querySelector("dialog[open]")) return;
    const pending = state.pendingReveal;
    const button = app.querySelector('[data-action="continue-reveal"]');
    const delay = pending.nextPhase === "advanceTurn" && !app.querySelector(".bust-stamp") ? 1800 : 2800;
    button.textContent = prefs.chinese ? "立即繼續" : "Continue now";
    button.style.setProperty("--delay", delay + "ms");
    button.classList.remove("auto-next");
    void button.offsetWidth;
    button.classList.add("auto-next");
    revealTimer = setTimeout(() => {
      if (state?.pendingReveal !== pending || !button.isConnected || document.hidden || app.querySelector("dialog[open]")) return;
      Core.continueAfterReveal(state);
      render();
    }, delay);
  }
  const motion = window.Lucky7Motion;
  const audio = window.Lucky7Audio;
  audio.configure(prefs.sound, prefs.volume);
  document.addEventListener("click", audio.unlock, true);

  function updateSound(on, volume) {
    prefs.sound = on;
    prefs.volume = volume;
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* Session only. */ }
    audio.configure(on, volume);
    audio.unlock();
    const toggle = app.querySelector("[data-sound]");
    toggle?.setAttribute("aria-pressed", String(on));
    const slider = app.querySelector("[data-volume]");
    if (slider) {
      slider.value = on ? volume : 0;
      app.querySelector("[data-level]").textContent = on ? volume + "%" : t("Off");
    }
  }

  // Cards are immutable. Capture the hand before resolution so the animation never
  // depends on the current deck, on log wording, or on an Undo snapshot.
  function motionEvents(old) {
    const reveal = state.pendingReveal;
    const fresh = reveal && old.reveal !== reveal;
    const events = [];
    state.players.forEach((player, i) => {
      const before = old.hands[i];
      const drew = fresh && player.id === reveal.playerId;
      const bust = player.status === Core.PLAYER_STATUS.BUSTED && old.statuses[i] !== player.status;
      const lucky = player.flip7 && !before.lucky;
      if (!drew && !bust && !lucky) return;
      // Swap and Steal can settle a hand without passing through a reveal.
      const card = drew ? reveal.card : player.numberCards.find(c =>
        !before.cards.some(prior => prior.id === c.id));
      if (card) events.push({ player, card, before, kind: lucky ? "lucky" : bust ? "bust" : "draw" });
    });
    return events;
  }

  function presentEvents(events) {
    const ui = { chinese: prefs.chinese, quick: prefs.quick, face: renderDrawnCard, avatar: playerAvatar, audio };
    let index = 0;
    function next() {
      if (index < events.length && motion.play(events[index++], ui, next)) return;
      if (state.phase === "gameOver") audio.play("win");
      resumePlay();
    }
    return motion.play(events[index++], ui, next);
  }

  // Repainting or restoring the same game is silent.
  let previousFrame;
  function playTransition() {
    const old = previousFrame;
    if (!state) { previousFrame = null; return; }
    previousFrame = {
      game: state,
      round: state.round,
      phase: state.phase,
      reveal: state.pendingReveal,
      statuses: state.players.map(p => p.status),
      hands: state.players.map(p => ({ cards: p.numberCards.slice(), score: p.roundScore, lucky: p.flip7 })),
      lucky: state.players.some(p => p.flip7),
    };
    if (old?.game !== state) return;
    if (old.round === state.round && !motion.reduced()) {
      const events = motionEvents(old);
      if (events.length && presentEvents(events)) return;
    }
    const changedTo = status => state.players.some((p,i) => p.status === status && old.statuses[i] !== status);
    if (old.phase !== "gameOver" && state.phase === "gameOver") audio.play("win");
    else if (previousFrame.lucky && !old.lucky) audio.play("lucky");
    else if (changedTo(Core.PLAYER_STATUS.BUSTED)) audio.play("bust");
    else if (changedTo(Core.PLAYER_STATUS.FROZEN)) audio.play("freeze");
    else if (state.pendingReveal && old.reveal !== state.pendingReveal) audio.play("draw");
    else if (changedTo(Core.PLAYER_STATUS.STAYED)) audio.play("stay");
  }

  // Time only the active player's Hit/Stay decision. Pausing retains the fraction
  // of a second remaining, including on a settings repaint or tab switch.
  let runningClock;
  function pauseClock() {
    if (!runningClock) return;
    clearInterval(runningClock.interval);
    if (runningClock.game === state && state.phase === "turn") {
      state.remainingMs = Math.max(0, runningClock.deadline - performance.now());
    }
    runningClock = null;
  }

  function startClock() {
    if (runningClock || state?.phase !== "turn" || !state.turnSeconds ||
        document.hidden || app.querySelector("dialog[open]")) return;
    const timer = app.querySelector("[data-clock]");
    if (!timer) return;
    const clock = { game: state, deadline: performance.now() + state.remainingMs };
    let lastSecond = Math.ceil(state.remainingMs / 1000);
    function tick() {
      if (runningClock !== clock) return;
      const ms = Math.max(0, clock.deadline - performance.now());
      const seconds = Math.ceil(ms / 1000);
      timer.classList.toggle("urgent", seconds <= 3);
      timer.style.setProperty("--remaining", ms / (state.turnSeconds * 1000));
      const output = timer.querySelector("strong");
      if (!seconds) {
        pauseClock();
        output.textContent = t("Time’s up!");
        if (lastSecond) audio.play("time");
        if (state.autoStay) {
          Core.expireTurn(state);
          render();
        } else if (lastSecond) saveState();
        return;
      }
      if (seconds <= 3 && seconds !== lastSecond) audio.play("tick");
      output.textContent = seconds + (prefs.chinese ? " 秒" : "s");
      lastSecond = seconds;
    }
    runningClock = clock;
    clock.interval = setInterval(tick, 100);
    tick();
  }

  let pulse;
  function stopPulse() {
    clearInterval(pulse);
    pulse = null;
  }

  function syncPulse() {
    stopPulse();
    if (!prefs.sound || motion.reduced() || state?.phase !== "turn" ||
        Core.uniqueNumberCount(currentPlayer()) !== 6 || document.hidden ||
        app.querySelector("dialog[open]") || motion.busy()) return;
    audio.play("pulse");
    pulse = setInterval(() => audio.play("pulse"), 1450);
  }

  function suspendPlay() {
    motion.stop();
    stopPulse();
    pauseClock();
    clearTimeout(revealTimer);
    if (state?.phase === "turn" && state.turnSeconds) saveState(true);
  }

  function resumePlay() {
    if (motion.busy() || document.hidden) return;
    syncPulse();
    scheduleReveal();
    startClock();
  }

  document.addEventListener("visibilitychange", () => document.hidden ? suspendPlay() : resumePlay());
  window.addEventListener("pagehide", suspendPlay);
  window.addEventListener("pageshow", event => { if (event.persisted) resumePlay(); });

  function renderClock() {
    if (state.phase !== "turn" || !state.turnSeconds) return "";
    const text = !state.autoStay ? "Reminder only" : Core.canStay(state, currentPlayer()) ? "Auto Stay" : "Auto Hit · The Zero";
    return html`<div data-clock class="turn-clock">
      <span>${t(text)}</span><strong role="timer"></strong>
      <div aria-hidden="true"></div>
    </div>`;
  }

  function renderPaceSetup() {
    return html`
      <fieldset class="pace-setup">
        <legend>${t("Classroom settings")}</legend>
        <label>${t("Turn timer")}
          <select data-seconds>
            ${Core.TURN_SECONDS.map(n => `<option value="${n}" ${setup.turnSeconds === n ? "selected" : ""}>${n ? n + (prefs.chinese ? " 秒" : "s") : t("Unlimited")}</option>`).join("")}
          </select>
        </label>
        <label data-timeout-row ${setup.turnSeconds ? "" : "hidden"}>${t("When time runs out")}
          <select data-timeout>
            <option value="alert">${t("Reminder only")}</option>
            <option value="stay" ${setup.autoStay ? "selected" : ""}>${t("Auto Stay")}</option>
          </select>
        </label>
        <small data-zero-hint ${setup.turnSeconds && setup.autoStay && setup.mode === "vengeance" ? "" : "hidden"}>${t("With The Zero, time-out draws one card instead.")}</small>
        <label>${t("Sound effects")}
          <input type="range" min="0" max="100" step="5" value="${prefs.sound ? prefs.volume : 0}" data-volume>
          <output data-level>${prefs.sound ? prefs.volume + "%" : t("Off")}</output>
        </label>
      </fieldset>`;
  }



  function renderPreferences() {
    const zh = prefs.chinese;
    const quickHint = zh ? "略過交接，自動繼續揭牌，選擇仍需手動操作。" : "Skip Ready and advance reveals automatically. Choices stay manual.";
    return html`
      <nav class="play-options" aria-label="${zh ? "顯示與節奏" : "Display and pace"}">
        <button data-pref="chinese" lang="${zh ? "en" : "zh-HK"}">${zh ? "English" : "繁體中文"}</button>
        <button data-pref="projector" aria-pressed="${prefs.projector}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="3" width="20" height="13" rx="2"/><path d="M12 16v5m-5 0h10"/></svg>
          ${zh ? "投影" : "Projector"}
        </button>
        <button data-pref="quick" aria-pressed="${prefs.quick}" title="${quickHint}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5l9 7-9 7zm10 0 9 7-9 7z"/></svg>
          ${zh ? "快速" : "Quick"}
        </button>
        <button data-sound aria-pressed="${prefs.sound}" aria-label="${t("Sound effects")}" title="${t("Sound effects")}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-5v16l-5-5H3z"/><path class="waves" d="M15 8q4 4 0 8m3-11q7 7 0 14"/><path class="silent" d="M16 9l6 6m-6 0 6-6"/></svg>
        </button>
        ${prefs.projector && document.fullscreenEnabled ? '<button data-fullscreen></button>' : ""}
      </nav>
      ${prefs.quick && !state && ["home","target"].includes(view) ? `<p class="quick-hint">${quickHint}</p>` : ""}
    `;
  }

  function syncFullscreen() {
    const button = app.querySelector("[data-fullscreen]");
    if (!button) return;
    button.textContent = document.fullscreenElement ? "⤢" : "⛶";
    const label = document.fullscreenElement ? (prefs.chinese ? "離開全螢幕" : "Exit fullscreen")
      : (prefs.chinese ? "全螢幕" : "Fullscreen");
    button.title = label;
    button.setAttribute("aria-label", label);
  }
  document.addEventListener("fullscreenchange", syncFullscreen);

  function bindPreferences() {
    app.querySelector("[data-sound]").onclick = () => {
      updateSound(!prefs.sound, prefs.volume);
      syncPulse();
      audio.play("stay");
    };
    const slider = app.querySelector("[data-volume]");
    if (slider) {
      slider.oninput = () => updateSound(slider.valueAsNumber > 0, slider.valueAsNumber || prefs.volume);
      slider.onchange = () => audio.play("stay");
      const seconds = app.querySelector("[data-seconds]");
      const timeout = app.querySelector("[data-timeout]");
      seconds.onchange = timeout.onchange = () => {
        setup.turnSeconds = Number(seconds.value);
        setup.autoStay = timeout.value === "stay";
        app.querySelector("[data-timeout-row]").hidden = !setup.turnSeconds;
        app.querySelector("[data-zero-hint]").hidden = !setup.turnSeconds || !setup.autoStay || setup.mode !== "vengeance";
      };
    }

    for (const button of app.querySelectorAll("[data-pref]")) {
      const key = button.dataset.pref;
      button.onclick = () => {
        prefs[key] = !prefs[key];
        try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* Keep in memory. */ }
        if (!prefs.projector && document.fullscreenElement === document.documentElement) {
          document.exitFullscreen().catch(() => {});
        }
        render();
        app.querySelector(`[data-pref="${key}"]`).focus({ preventScroll: true });
      };
    }
    const fullscreen = app.querySelector("[data-fullscreen]");
    if (fullscreen) {
      syncFullscreen();
      fullscreen.onclick = async () => {
        try {
          if (document.fullscreenElement) await document.exitFullscreen();
          else await document.documentElement.requestFullscreen();
        } catch { fullscreen.hidden = true; }
      };
    }
  }

  let lastSave;
  let storageNotice = "";
  let state = loadState();
  let setup = {
    count: 4,
    names: ["Ada", "Ben", "Chloe", "Derek", null, null, null, null],
    avatars: avatarChoices.slice(),
    target: 200,
    customTarget: 150,
    mode: "classic",
    teacherControls: true,
    turnSeconds: 0,
    autoStay: false,
  };
  let view = state ? state.phase : "home";
  let lastScreen = "";

  function saveState(timerOnly = false) {
    if (!state) return;
    try {
      // A hidden tab must not overwrite a newer game just to store a countdown.
      if (timerOnly && localStorage.getItem(Core.STORAGE_KEY) !== lastSave) return;
      const serialized = JSON.stringify(state);
      localStorage.setItem(Core.STORAGE_KEY, serialized);
      lastSave = serialized;
      storageNotice = "";
    } catch {
      storageNotice = "Game not saved. Keep this tab open to continue playing.";
    }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(Core.STORAGE_KEY);
      if (!raw) return null;
      const saved = Core.restoreState(JSON.parse(raw));
      if (!saved) storageNotice = "Could not restore the previous game. Start a new one to replace it.";
      return saved;
    } catch {
      storageNotice = "Saved game unavailable. You can still play in this tab.";
      return null;
    }
  }

  function clearSavedState() {
    try {
      localStorage.removeItem(Core.STORAGE_KEY);
      storageNotice = "";
    } catch {
      storageNotice = "Previous save could not be cleared.";
    }
  }

  function html(strings, ...values) {
    return strings.reduce((result, part, index) => result + part + (values[index] ?? ""), "");
  }

  function escapeText(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function render() {
    motion.stop();
    stopPulse();
    pauseClock();
    clearTimeout(revealTimer);
    document.documentElement.lang = prefs.chinese ? "zh-HK" : "en";
    document.title = t("Lucky 7 Classroom");
    app.classList.toggle("projector", prefs.projector);
    if (state) {
      if (prefs.quick && state.phase === "pass") Core.beginTurn(state);
      view = state.phase;
      saveState();
    }
    app.dataset.phase = view;
    const content = state ? renderGameView() : renderSetupView();
    app.innerHTML = renderPreferences() + (storageNotice ? `<p class="storage-notice" role="alert">${escapeText(t(storageNotice))}</p>` : "") + content;
    bindEvents();
    bindPreferences();
    const screen = state ? [view, state.round, actorId(), state.pendingReveal?.card?.id,
      state.pendingTarget?.card?.id, state.pendingCardPick?.card?.id].join("/") : view;
    if (screen !== lastScreen) {
      lastScreen = screen;
      window.scrollTo(0, 0);
      const heading = app.querySelector("h1, h2");
      heading?.setAttribute("tabindex", "-1");
      heading?.focus({ preventScroll: true });
    }
    playTransition();
    resumePlay();
  }

  function renderSetupView() {
    if (view === "setup") return renderPlayerSetup();
    if (view === "mode") return renderModeSetup();
    if (view === "target") return renderTargetSetup();
    if (view === "rules") return renderRules();
    return renderHome();
  }

  function renderHome() {
    return html`
      <main class="home-screen">
        <div class="floating-sevens" aria-hidden="true">
          <span>7</span>
          <span>7</span>
          <span>7</span>
          <span>7</span>
        </div>
        <section class="hero">
          <div class="brand-row">
            <span class="brand-mark">7</span>
            <span class="pill">${t("3–8 players · One device")}</span>
          </div>
          <h1>${t("Lucky 7 Classroom")}</h1>
          <p>${t("Draw a card or bank your points. Collect seven different numbers for a +15 bonus!")}</p>
          <div class="hero-card-fan" aria-hidden="true">
            <span class="sample-card number">7</span>
            <span class="sample-card bonus">+10</span>
            <span class="sample-card action">${t("Freeze")}</span>
          </div>
          <div class="hero-actions">
            <button class="primary big" data-action="go-setup">${t("Start")}</button>
            <button class="secondary big" data-action="continue" ${state || loadState() ? "" : "disabled"}>${t("Continue Last Game")}</button>
          </div>
          <button class="text-button" data-action="rules">${t("Rules Summary")}</button>
        </section>
      </main>
    `;
  }

  function renderPlayerSetup() {
    const rows = Array.from({ length: setup.count }, (_, index) => {
      const selectedAvatar = setup.avatars[index] || avatarChoices[index % avatarChoices.length];
      return html`
        <div class="player-name-card">
          <button class="avatar-trigger" data-choose-avatar="${index}" aria-haspopup="dialog"
            aria-label="${prefs.chinese ? "更換頭像" : "Change avatar for player"} ${index+1}">${escapeText(selectedAvatar)}</button>
          <label class="player-name">
            <span>${index+1}</span>
            <input data-name-index="${index}" aria-label="${playerLabel(index)}" maxlength="24"
              placeholder="${playerLabel(index)}" value="${escapeText(setup.names[index] ?? playerLabel(index))}" />
          </label>
        </div>
      `;
    }).join("");
    return html`
      <main class="setup-screen">
        <header class="screen-header setup-header players-header">
          <button class="icon-button" data-action="home" aria-label="${t("Back")}">${t("Back")}</button>
          <div>
            <p class="eyebrow">${t("Setup")}</p>
            <h1>${t("Players")}</h1>
          </div>
          <select aria-label="${t("Number of players")}" data-action="player-count">
              ${[3, 4, 5, 6, 7, 8].map((count) => `<option value="${count}" ${setup.count === count ? "selected" : ""}>${count}</option>`).join("")}
          </select>
        </header>
        <section class="panel setup-panel">
          <div class="name-grid">${rows}</div>
          <div class="button-row">
            <button class="secondary" data-action="random-names">${t("Random Names")}</button>
            <button class="secondary" data-action="reset-names">${t("Reset Names")}</button>
          </div>
          <button class="primary wide" data-action="go-mode">${t("Next")}</button>
        </section>
      </main>
    `;
  }
  function renderModeSetup() {
    const modes = [
      { value: "classic", icon: "7", label: "Classic", meta: "Freeze, Flip Three and Second Chance" },
      { value: "vengeance", icon: "V", label: "With Vengeance", meta: "Steal, swap and challenge other players" },
    ];
    const modeOptions = modes
      .map((option) => {
        const selected = setup.mode === option.value;
        return html`
          <button class="choice mode-choice ${selected ? "selected" : ""}" aria-pressed="${selected}" data-mode="${option.value}">
            <span class="choice-icon card-mode-icon">${escapeText(option.icon)}</span>
            <strong>${escapeText(t(option.label))}</strong>
            <small>${escapeText(t(option.meta))}</small>
          </button>
        `;
      })
      .join("");
    return html`
      <main class="setup-screen">
        <header class="screen-header setup-header">
          <button class="icon-button" data-action="go-setup" aria-label="${t("Back")}">${t("Back")}</button>
          <div>
            <p class="eyebrow">${t("Setup")}</p>
            <h1>${t("Game Mode")}</h1>
          </div>
        </header>
        <section class="panel setup-panel">
          <div class="choice-grid mode-choice-grid">${modeOptions}</div>
          <button class="primary wide" data-action="go-target">${t("Next")}</button>
        </section>
      </main>
    `;
  }
  function renderTargetSetup() {
    const options = [
      { value: 100, icon: "100", label: "Short 100", meta: "Fast lesson closer" },
      { value: 200, icon: "200", label: "Standard 200", meta: "Full classroom game" },
      { value: "custom", icon: "TGT", label: "Custom", meta: "30–999 points" },
    ];
    const targetOptions = options
      .map((option) => {
        const selected = setup.target === option.value;
        return html`
          <button class="choice target-choice ${selected ? "selected" : ""}" aria-pressed="${selected}" data-target="${option.value}">
            <span class="choice-icon">${escapeText(option.icon)}</span>
            <strong>${escapeText(t(option.label))}</strong>
            <small>${escapeText(t(option.meta))}</small>
          </button>
        `;
      })
      .join("");
    return html`
      <main class="setup-screen">
        <header class="screen-header setup-header">
          <button class="icon-button" data-action="go-mode" aria-label="${t("Back")}">${t("Back")}</button>
          <div>
            <p class="eyebrow">${t("Setup")}</p>
            <h1>${t("Target Score")}</h1>
          </div>
        </header>
        <section class="panel setup-panel">
          <div class="choice-grid target-choice-grid">${targetOptions}</div>
          <label class="field ${setup.target === "custom" ? "" : "muted"}">
            <span>${t("Custom target")}</span>
            <input type="number" required step="1" min="30" max="999" data-action="custom-target" value="${setup.customTarget}" ${setup.target === "custom" ? "" : "disabled"} />
          </label>
          ${renderPaceSetup()}
          <label class="toggle">
            <input type="checkbox" data-action="teacher-controls" ${setup.teacherControls ? "checked" : ""} />
            <span>${t("Teacher controls")}</span>
          </label>
          <button class="primary wide" data-action="start-game">${t("Start Game")}</button>
        </section>
      </main>
    `;
  }
  function renderRules() {
    return html`
      <main class="setup-screen">
        <header class="screen-header">
          <button class="icon-button" data-action="home" aria-label="${t("Back")}">${t("Back")}</button>
          <div>
            <p class="eyebrow">${t("Quick rules")}</p>
            <h1>${t("How It Works")}</h1>
          </div>
        </header>
        <section class="panel rules-list">
          <p>${t("Hit to draw. Stay to bank your round score. Duplicate number = bust, unless Second Chance saves you.")}</p>
          <p>${t("Number cards score their value. x2 doubles number total first, then + cards add after.")}</p>
          <p>${t("Freeze banks a target's score and removes them from the round. Flip Three forces a target to take up to three cards.")}</p>
          <p>${t("Seven different numbers end the round immediately and give that player +15.")}</p>
          <h2>${t("With Vengeance")}</h2>
          <p>${t("Special numbers, negative modifiers, Steal, Swap and Discard replace the Classic extras. Even players who stayed can be targeted.")}</p>
          <button class="primary wide" data-action="go-setup">${t("Start Setup")}</button>
        </section>
      </main>
    `;
  }

  function renderGameView() {
    if (state.phase === "pass") return renderPassScreen();
    if (state.phase === "turn") return renderMainGame();
    if (state.phase === "reveal") return renderRevealScreen();
    if (state.phase === "selectTarget") return renderTargetPicker();
    if (state.phase === "selectCard") return renderCardPicker();
    if (state.phase === "roundSummary") return renderRoundSummary();
    if (state.phase === "tiebreak") return renderTiebreak();
    if (state.phase === "gameOver") return renderGameOver();
    return renderMainGame();
  }

  // The player acting on a card may differ from the owner of the normal turn.
  function actorId() {
    if (state.phase === "selectTarget") return state.pendingTarget.sourcePlayerId;
    if (state.phase === "selectCard") return state.pendingCardPick.sourcePlayerId;
    if (state.phase === "reveal") return state.pendingReveal.playerId;
    return state.currentPlayerId;
  }

  function renderTopBar() {
    const actor = Core.getPlayer(state, actorId());
    return html`
      <header class="game-topbar">
        <div>
          <p class="eyebrow">${prefs.chinese ? `第 ${state.round} 輪` : `Round ${state.round}`} · ${escapeText(t(modeLabel()))}</p>
          <h1><span class="player-avatar">${escapeText(playerAvatar(actor))}</span>${escapeText(actor?.name)}</h1>
        </div>
        <div class="game-stats">
          <span><b>${state.deck.length}</b> ${t("left")}</span>
          <span><b>${state.targetScore}</b> ${t("target")}</span>
        </div>
      </header>
    `;
  }

  function renderPassScreen() {
    const player = currentPlayer();
    return html`
      <main class="game-screen">
        ${renderTopBar()}
        <section class="pass-panel">
          <p class="eyebrow">${t("Pass device")}</p>
          <h2><span class="player-avatar big-avatar">${escapeText(playerAvatar(player))}</span>${escapeText(player?.name || "Next player")}</h2>
          <p>${t("Hand the device to the next player. Tap Ready only when they are looking at the screen.")}</p>
          <button class="primary huge ready-button" data-action="begin-turn">${t("Ready")}</button>
        </section>
        ${prefs.projector ? "" : renderScoreboard()}
        ${renderPublicHands()}
        ${renderUtilityBar()}
      </main>
    `;
  }

  function renderMainGame() {
    return html`
      <main class="game-screen">
        ${renderTopBar()}
        ${renderCurrentPlayerPanel()}
        <section class="action-dock">
          <button class="hit-button" data-action="hit">${t("Hit")}</button>
          <button class="stay-button" data-action="stay" ${Core.canStay(state, currentPlayer()) ? "" : "disabled"}>${t("Stay")}</button>
        </section>
        ${renderPublicHands()}
        ${renderUtilityBar()}
        ${renderTeacherPanel()}
      </main>
    `;
  }

  function renderScoreboard() {
    const rows = state.players
      .slice()
      .sort((a, b) => b.totalScore - a.totalScore)
      .map((player) => {
        const isCurrent = player.id === actorId();
        return html`
          <div class="score-chip ${isCurrent ? "current" : ""}">
            <span><b class="score-avatar">${escapeText(playerAvatar(player))}</b>${escapeText(player.name)}</span>
            <strong>${player.totalScore}</strong>
          </div>
        `;
      })
      .join("");
    return `<section class="scoreboard">${rows}</section>`;
  }

  function renderCurrentPlayerPanel() {
    const player = currentPlayer();
    const count = Core.uniqueNumberCount(player);
    const cards = [...player.numberCards, ...player.modifierCards];
    return html`
      <section class="player-stage" data-run="${count}">
        ${renderClock()}
        <div class="turn-score">
          <span>${t("Round")} <strong>${player.roundScore}</strong></span>
          <span>${t("Total")} <strong>${player.totalScore}</strong></span>
          ${player.hasSecondChance ? `<span class="mini-badge">${t("2nd chance")}</span>` : ""}
        </div>
        <div class="face-up">${renderInspectableCards(cards)}</div>
        <div class="progress-row">
          <div class="progress-track" aria-hidden="true">${Array.from({length: 7}, (_, i) =>
            `<i class="${i < count ? "filled" : ""}"></i>`).join("")}</div>
          <span>${count}/7 ${count === 6 ? (prefs.chinese ? "只差一張！" : "One away!") : (prefs.chinese ? "不同數字" : "unique")}</span>
        </div>
        ${!Core.canStay(state, player) ? `<p class="must-hit">${t("The Zero · You must hit until you lose it or reach Lucky 7.")}</p>` : ""}
      </section>
    `;
  }

  function renderInspectableCards(cards) {
    if (!cards.length) return renderCards([]);
    return cards.map(card => `<button class="inspect-card" data-inspect="${escapeText(card.id)}"
      aria-label="${prefs.chinese ? "放大" : "Enlarge"} ${escapeText(cardName(card))}">${renderCards([card])}</button>`).join("");
  }

  function renderProjectedTable() {
    const rows = state.players.map(player => {
      const cards = [...player.numberCards, ...player.modifierCards];
      const hand = cards.map(card => {
        const special = ["lucky13", "unlucky7", "zero"].includes(card.type);
        const value = (special ? "★" : "") + t(cardLabel(card));
        return `<button class="projected-card ${player.modifierCards.includes(card) ? "score" : ""}"
          data-inspect="${escapeText(card.id)}" aria-label="${escapeText(cardName(card))}">${escapeText(value)}</button>`;
      }).join("");
      return html`
        <tr ${player.id === actorId() ? 'aria-current="true"' : ""}>
          <th scope="row">${escapeText(playerAvatar(player))} ${escapeText(player.name)}
            <small>${t(player.status)}${player.hasSecondChance ? " · " + t("2nd chance") : ""}</small>
          </th>
          <td><div class="projected-hand">${hand || "—"}</div></td>
          <td>${player.roundScore}</td>
          <td>${player.totalScore}</td>
        </tr>
      `;
    }).join("");
    return html`
      <section class="projected-table">
        <table aria-label="${t("Open table")}">
          <thead><tr><th>${t("Players")}</th><th>${prefs.chinese ? "手牌" : "Cards"}</th>
            <th>${t("Round")}</th><th>${t("Total")}</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        ${state.mode === "vengeance" ? `<p>★ ${prefs.chinese ? "特殊數字" : "Special number"}</p>` : ""}
      </section>
    `;
  }

  function renderPublicHands() {
    if (prefs.projector) return renderProjectedTable();
    const others = state.phase === "turn";
    const rows = state.players.filter(p => !others || p.id !== actorId()).map(player => {
      const cards = [...player.numberCards, ...player.modifierCards];
      return html`
        <article class="table-player ${player.id === actorId() ? "acting" : ""}">
          <div class="table-stats">
            <strong>${escapeText(playerAvatar(player))} ${escapeText(player.name)}</strong>
            <span>${t(player.status)}${player.hasSecondChance ? (prefs.chinese ? " · 保護" : " · 2nd") : ""}</span>
            <b>${t("Round")} ${player.roundScore} · ${t("Total")} ${player.totalScore}</b>
          </div>
          <div class="face-up compact">${renderInspectableCards(cards)}</div>
        </article>
      `;
    }).join("");
    return html`
      <section class="hands-board">
        <div class="board-title">
          <h2>${t(others ? "Other hands" : "Open table")}</h2>
          <span>${t("Tap cards to enlarge")}</span>
        </div>
        <div class="hands-grid">${rows}</div>
      </section>
    `;
  }

  function renderRevealScreen() {
    const reveal = state.pendingReveal;
    const player = reveal ? Core.getPlayer(state, reveal.playerId) : currentPlayer();
    const card = reveal?.card;
    const isBustReveal = player?.status === Core.PLAYER_STATUS.BUSTED;
    const flipText = state.flipThree ? `${player.name} · ${t(state.flipThree.kind === "flipFour" ? "Flip Four" : "Flip Three")} ${state.flipThree.drawn}/${state.flipThree.total || 3}` : `${player?.name || t("Player")} ${prefs.chinese ? "抽到" : "drew"}`;
    const cardFace = renderDrawnCard(card);
    return html`
      <main class="game-screen ${isBustReveal ? "bust-screen" : ""}">
        ${renderTopBar()}
        <section class="reveal-panel ${isBustReveal ? "bust-reveal" : ""}">
          <p class="eyebrow">${escapeText(flipText)}</p>
          ${isBustReveal ? `<div class="bust-stamp" role="status">${t("BUST")}</div>` : ""}
          ${cardFace}
          <p class="reveal-message">${escapeText(displayText(reveal?.message || state.lastEvent))}</p>
          <button class="primary huge" data-action="continue-reveal">${t("Continue")}</button>
        </section>
        ${renderPublicHands()}
        ${renderUtilityBar()}
      </main>
    `;
  }

  function renderDrawnCard(card) {
    const type = card?.type || "";
    const label = t(cardLabel(card));
    const isAction = ["freeze", "secondChance", "flipThree", "justOneMore", "swap", "steal", "discard", "flipFour"].includes(type);
    const isVengeanceModifier = ["minus2", "minus4", "minus6", "minus8", "minus10", "divide2"].includes(type);
    if (!isAction && !isVengeanceModifier) {
      return html`
        <div class="drawn-card ${cardClass(card)}">
          <span class="card-corner">${escapeText(t(cardCorner(card)))}</span>
          <strong class="card-value">${escapeText(label)}</strong>
          <span class="card-name">${escapeText(cardName(card))}</span>
        </div>
      `;
    }
    const code = actionCode(card);
    return html`
      <div class="drawn-card action-card ${cardClass(card)}">
        <span class="action-code">${escapeText(t(code))}</span>
        <strong class="card-value">${escapeText(label)}</strong>
        <span class="card-name">${escapeText(cardName(card))}</span>
      </div>
    `;
  }
  function modeLabel() {
    return state?.mode === "vengeance" ? "With Vengeance" : "Classic";
  }

  function actionCode(card) {
    const type = card?.type || "";
    if (type === "freeze") return "STOP";
    if (type === "secondChance") return "SAVE";
    if (type === "flipThree") return "THREE";
    if (type === "justOneMore") return "+1";
    if (type === "swap") return "SWAP";
    if (type === "steal") return "TAKE";
    if (type === "discard") return "DROP";
    if (type === "flipFour") return "FOUR";
    if (type === "divide2") return "÷2";
    if (type && type.startsWith("minus")) return "MOD";
    return "CARD";
  }
  function playerAvatar(player) {
    if (!player) return "7";
    const index = state?.players ? state.players.indexOf(player) : -1;
    return player.avatar || avatarChoices[index >= 0 ? index % avatarChoices.length : 0] || "7";
  }

  function applyAvatars(gameState, avatars) {
    gameState.players.forEach((player, index) => {
      player.avatar = avatars[index] || avatarChoices[index % avatarChoices.length];
    });
  }

  function displayText(text) {
    return prefs.chinese ? window.Lucky7Chinese.message(text) : text;
  }

  function cardLabel(card) {
    if (!card) return "Card";
    if (card.type === "divide2") return "÷2";
    return card.label || "Card";
  }

  function renderCards(cards) {
    if (!cards.length) return `<span class="empty-cards">${t("No cards yet")}</span>`;
    return cards
      .map(
        (card) => html`
          <span class="card ${cardClass(card)}">
            <span class="card-corner">${escapeText(t(cardCorner(card)))}</span>
            <strong class="card-value">${escapeText(t(cardLabel(card)))}</strong>
            <span class="card-name">${escapeText(cardName(card))}</span>
          </span>
        `
      )
      .join("");
  }

  function cardClass(card) {
    if (!card) return "";
    const accent = ["number", "zero", "unlucky7", "lucky13"].includes(card.type) ? `accent-${Number(card.value || 0) % 6}` : "";
    return `${card.type || ""} ${accent}`;
  }

  function cardCorner(card) {
    if (!card) return "";
    if (card.type === "number") return `${prefs.chinese ? "數字" : "No."} ${card.value}`;
    if (card.type === "zero") return "Special";
    if (card.type === "unlucky7") return "Special";
    if (card.type === "lucky13") return "Special";
    if (card.type === "plus") return "Bonus";
    if (card.type === "double") return "Double";
    if (card.type === "freeze") return "Action";
    if (card.type === "flipThree") return "Action";
    if (card.type === "secondChance") return "Action";
    if (["justOneMore", "swap", "steal", "discard", "flipFour"].includes(card.type)) return "Action";
    if (["minus2", "minus4", "minus6", "minus8", "minus10", "divide2"].includes(card.type)) return "Modifier";
    return "";
  }

  function cardName(card) {
    if (prefs.chinese) {
      if (card.type === "number") return ["零","一","二","三","四","五","六","七","八","九","十","十一","十二","十三"][card.value];
      if (card.type === "plus") return `加 ${card.value} 分`;
      if (card.type.startsWith("minus")) return `減 ${card.value} 分`;
      if (["freeze","flipThree","secondChance","justOneMore","flipFour","swap","steal","discard"].includes(card.type)) return t(card.label);
    }
    return t(englishCardName(card));
  }

  function englishCardName(card) {
    if (!card) return "";
    if (card.type === "number") {
      const names = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen"];
      return names[Number(card.value)] || "Number";
    }
    if (card.type === "zero") return "The Zero";
    if (card.type === "unlucky7") return "Unlucky 7";
    if (card.type === "lucky13") return "Lucky 13";
    if (card.type === "plus") return `Bonus ${card.value}`;
    if (card.type === "double") return "Double score";
    if (card.type === "freeze") return "Freeze";
    if (card.type === "flipThree") return "Flip three";
    if (card.type === "secondChance") return "Second chance";
    if (card.type === "justOneMore") return "Just one more";
    if (card.type === "swap") return "Swap";
    if (card.type === "steal") return "Steal";
    if (card.type === "discard") return "Discard";
    if (card.type === "flipFour") return "Flip four";
    if (card.type === "divide2") return "Divide by 2";
    if (card.type && card.type.startsWith("minus")) return `Minus ${card.value}`;
    return card.label || "";
  }
  function renderTargetPicker() {
    const targets = Core.legalTargets(state);
    const pending = state.pendingTarget;
    const buttons = targets
      .map((player) => {
        return html`
          <button class="target-button" data-target-player="${player.id}">
            <strong><span class="score-avatar">${escapeText(playerAvatar(player))}</span>${escapeText(player.name)}</strong>
            <span>${t("Round")} ${player.roundScore} · ${t("Total")} ${player.totalScore} · ${t(player.status)}</span>
          </button>
        `;
      })
      .join("");
    return html`
      <main class="game-screen">
        ${renderTopBar()}
        <section class="target-panel">
          <p class="eyebrow">${escapeText(Core.getPlayer(state, actorId()).name)} · ${t("Choose target")}</p>
          <h2>${escapeText(displayText(pending?.message || "Select a player"))}</h2>
          <div class="target-grid">${buttons}</div>
        </section>
        ${renderPublicHands()}
        ${renderUtilityBar()}
      </main>
    `;
  }

  function renderCardPicker() {
    const pending = state.pendingCardPick;
    return html`
      <main class="game-screen">
        ${renderTopBar()}
        <section class="target-panel card-picker-panel">
          <p class="eyebrow">${escapeText(Core.getPlayer(state, actorId()).name)} · ${t("Choose card")}</p>
          <h2>${escapeText(displayText(pending?.message || "Select a card"))}</h2>
        </section>
        ${renderSelectableHands()}
        ${renderUtilityBar()}
      </main>
    `;
  }

  function renderSelectableHands() {
    const legal = Core.legalCardTargets(state);
    const legalKeys = new Set(legal.map((item) => `${item.playerId}:${item.zone}:${item.cardId}`));
    const rows = state.players
      .slice()
      .sort((a, b) => {
        if (a.id === actorId()) return -1;
        if (b.id === actorId()) return 1;
        return state.players.indexOf(a) - state.players.indexOf(b);
      })
      .map((player) => html`
        <article class="public-hand selectable ${player.status.toLowerCase()}">
          <header>
            <div>
              <strong><span class="score-avatar">${escapeText(playerAvatar(player))}</span>${escapeText(player.name)}</strong>
              <span>${t(player.status)} · ${t("Round")} ${player.roundScore} · ${t("Total")} ${player.totalScore}</span>
            </div>
          </header>
          <div class="cards-section number-section">
            <p class="section-label">${t("Unique numbers")} ${Core.uniqueNumberCount(player)}/7</p>
            <div class="card-row compact">${renderSelectableCards(player, "numberCards", legalKeys)}</div>
          </div>
          <div class="cards-section score-section">
            <p class="section-label">${t("Score cards")}</p>
            <div class="card-row compact">${renderSelectableCards(player, "modifierCards", legalKeys)}</div>
          </div>
        </article>
      `)
      .join("");
    return html`
      <section class="hands-board">
        <div class="board-title">
          <p class="eyebrow">${t("Open table")}</p>
          <h2>${t("Pick A Face-Up Card")}</h2>
        </div>
        <div class="hands-grid">${rows}</div>
      </section>
    `;
  }

  function renderSelectableCards(player, zone, legalKeys) {
    const cards = player[zone] || [];
    if (!cards.length) return `<span class="empty-cards">${t("No cards yet")}</span>`;
    return cards
      .map((card) => {
        const key = `${player.id}:${zone}:${card.id}`;
        const enabled = legalKeys.has(key);
        return html`
          <button class="card-pick ${enabled ? "legal" : ""}" data-card-player="${player.id}" data-card-zone="${zone}" data-card-id="${card.id}" ${enabled ? "" : "disabled"}>
            ${renderCards([card])}
          </button>
        `;
      })
      .join("");
  }
  function renderRoundSummary() {
    const rows = state.players.map((player) => renderSummaryRow(player)).join("");
    return html`
      <main class="game-screen">
        <header class="screen-header">
          <div>
            <p class="eyebrow">${prefs.chinese ? `第 ${state.round} 輪結束` : `Round ${state.round} complete`}</p>
            <h1>${t("Round Summary")}</h1>
          </div>
        </header>
        <section class="summary-panel">
          <p>${escapeText(displayText(state.roundEndedBy || "Round ended."))}</p>
          <div class="summary-list">${rows}</div>
          <button class="primary wide" data-action="next-round">${t("Next Round")}</button>
        </section>
        ${renderUtilityBar()}
      </main>
    `;
  }

  function renderSummaryRow(player) {
    const note = player.roundNote || player.status;
    return html`
      <div class="summary-row">
        <div>
          <strong><span class="score-avatar">${escapeText(playerAvatar(player))}</span>${escapeText(player.name)}</strong>
          <span>${escapeText(displayText(note))}</span>
        </div>
        <div class="summary-score">
          <span>+${player.lastRoundScore}</span>
          <strong>${player.totalScore}</strong>
        </div>
      </div>
    `;
  }

  function renderTiebreak() {
    const names = state.tiebreakCandidates.map((id) => Core.getPlayer(state, id)?.name).filter(Boolean).join(", ");
    return html`
      <main class="game-screen">
        <section class="pass-panel">
          <p class="eyebrow">${t("Tiebreak needed")}</p>
          <h2>${escapeText(names)}</h2>
          <p>${t("The leaders are tied. Play one sudden-death round with only these players.")}</p>
          <button class="primary huge" data-action="start-tiebreak">${t("Start Tiebreak")}</button>
        </section>
        ${renderUtilityBar()}
      </main>
    `;
  }

  function renderResults() {
    const awards = {
      hits: ["🃏", "Just One More… Again", "講好最後一張㗎喎", "Voluntary hits"],
      longest: ["🛍️", "Bag It Like a Pro", "袋袋都平安", "Consecutive scoring rounds"],
      sevens: ["🏪", "Seventh Heaven Regular", "七仔常客", "Lucky 7 bonuses"],
      best: ["🍱", "One-Round Buffet", "一鋪食到飽", "Best round"],
      saves: ["🎬", "Plot Armour Activated", "命仔有 Take 2", "Second Chance saves"],
      busts: ["🎆", "Fireworks Director", "煙花匯演總監", "Rounds busted"],
    };
    const medals = Core.gameAwards(state).map(({key, value, winners}) => {
      const [icon, en, zh, metric] = awards[key];
      const names = winners.map(p => escapeText(p.name)).join(" · ");
      return html`<li><span aria-hidden="true">${icon}</span>
        <div><b>${prefs.chinese ? zh : en}</b>
          <strong>${names}</strong><small>${t(metric)} · ${value}</small>
        </div></li>`;
    }).join("");
    const players = state.players.slice().sort((a,b) => b.totalScore - a.totalScore);
    const rows = players.map(p => html`
      <tr><th scope="row">${escapeText(playerAvatar(p))} ${escapeText(p.name)}</th>
        <td>${p.totalScore}</td><td>${p.stats.draws}</td><td>${p.stats.busts}</td>
        <td>${p.stats.sevens}</td><td>${p.stats.best}</td>
      </tr>`).join("");
    return html`<div class="match-results">
      ${state.partialStats ? `<p class="storage-notice">${t("Older save: only totals include play before the update.")}</p>` : ""}
      <table><thead><tr>
        ${["Player","Total","Draws","Busts","Lucky 7s","Best round"].map(label => `<th scope="col">${t(label)}</th>`).join("")}
      </tr></thead><tbody>${rows}</tbody></table>
      <p>${t("Draws include forced cards but exclude the opening deal.")}</p>
      ${medals ? `<h3>${t("Table awards")}</h3><ul>${medals}</ul>` : ""}
    </div>`;
  }

  function renderGameOver() {
    const winners = state.winnerIds.map((id) => Core.getPlayer(state, id)).filter(Boolean);
    const winnerText = winners.map((player) => player.name).join(", ");
    return html`
      <main class="home-screen">
        <section class="hero end-hero">
          <p class="eyebrow">${t("Game over")}</p>
          <h1>${escapeText(winnerText)} ${prefs.chinese ? "勝出" : "wins"}</h1>
          <p>${escapeText(displayText(state.gameOverReason))}</p>
          ${renderScoreboard()}
          <button class="primary big results-button" data-action="results">${t("Stats & awards")}</button>
          <div class="hero-actions">
            <button class="primary big" data-action="same-players">${t("Same Players Again")}</button>
            <button class="secondary big" data-action="new-game">${t("New Game")}</button>
          </div>
          <button class="text-button" data-action="show-log">${t("View Game Log")}</button>
        </section>
      </main>
    `;
  }

  function renderUtilityBar() {
    return html`
      <nav class="utility-bar">
        <button data-action="undo" ${state?.undoState ? "" : "disabled"}>${t("Undo")}</button>
        <button data-action="show-log">${t("Log")}</button>
        <button data-action="show-rules">${t("Rules")}</button>
        <button data-action="new-game">${t("New Game")}</button>
      </nav>
    `;
  }

  function renderTeacherPanel() {
    if (!state.teacherControls) return "";
    return html`
      <details class="teacher-panel">
        <summary>${t("Teacher controls")}</summary>
        <div class="teacher-actions">
          <button class="secondary" data-action="toggle-score-editor">${t("Edit Scores")}</button>
          <button class="secondary" data-action="teacher-end-round">${t("End Round")}</button>
        </div>
      </details>
    `;
  }

  function showModal(title, body) {
    stopPulse();
    const dialog = document.createElement("dialog");
    dialog.className = "modal";
    dialog.setAttribute("aria-labelledby", "modal-title");
    dialog.innerHTML = html`
      <h2 id="modal-title">${escapeText(t(title))}</h2>
      <div>${body}</div>
      <button class="secondary wide" data-action="close-modal">${t("Close")}</button>
    `;
    app.append(dialog);
    dialog.querySelector('[data-action="close-modal"]').onclick = () => dialog.close();
    dialog.addEventListener("click", event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
    dialog.addEventListener("close", () => dialog.remove(), {once: true});
    pauseClock();
    clearTimeout(revealTimer);
    app.querySelector(".auto-next")?.classList.remove("auto-next");
    dialog.addEventListener("close", resumePlay, {once: true});
    if (title === "Game Log" || title === "Rules Summary" || title === "Stats & awards") {
      const heading = dialog.querySelector("h2");
      heading.setAttribute("tabindex", "-1");
      heading.setAttribute("autofocus", "");
    }
    dialog.showModal();
    return dialog;
  }

  function chooseAvatar(button) {
    const index = Number(button.dataset.chooseAvatar);
    const choices = [...new Set([...avatarChoices, setup.avatars[index]])].map(avatar =>
      `<button class="avatar-choice" aria-pressed="${avatar === setup.avatars[index]}">${avatar}</button>`).join("");
    const dialog = showModal(`${playerLabel(index)} ${prefs.chinese ? "頭像" : "avatar"}`, `<div class="avatar-picker">${choices}</div>`);
    dialog.querySelectorAll(".avatar-choice").forEach(choice => {
      choice.onclick = () => {
        setup.avatars[index] = choice.textContent;
        button.textContent = choice.textContent;
        dialog.close();
      };
    });
  }

  function editScores() {
    const fields = state.players.map(player => html`
      <label>${escapeText(player.name)}
        <input type="number" required min="0" max="99999" value="${player.totalScore}" />
      </label>`).join("");
    const dialog = showModal("Edit total scores", `<form class="score-editor">${fields}<button class="primary">${t("Save scores")}</button></form>`);
    dialog.querySelector("form").onsubmit = event => {
      event.preventDefault();
      Core.setScores(state, Array.from(dialog.querySelectorAll("input"), input => input.valueAsNumber));
      dialog.close();
      render();
    };
  }

  function currentPlayer() {
    if (!state) return null;
    return Core.getPlayer(state, state.currentPlayerId);
  }

  function bindEvents() {
    app.querySelectorAll("[data-action]").forEach((element) => {
      element.addEventListener("click", handleAction);
      element.addEventListener("change", handleAction);
      element.addEventListener("input", handleAction);
    });
    app.querySelectorAll("[data-name-index]").forEach((input) => {
      input.addEventListener("input", (event) => {
        setup.names[Number(event.target.dataset.nameIndex)] = event.target.value;
      });
    });
    app.querySelectorAll("[data-choose-avatar]").forEach(button => {
      button.onclick = () => chooseAvatar(button);
    });
    app.querySelectorAll("[data-inspect]").forEach(button => {
      button.onclick = () => {
        const card = state.players.flatMap(p => [...p.numberCards, ...p.modifierCards])
          .find(card => card.id === button.dataset.inspect);
        if (card) showModal(cardName(card), renderDrawnCard(card));
      };
    });
    app.querySelectorAll("[data-target]").forEach((button) => {
      button.addEventListener("click", () => {
        setup.target = button.dataset.target === "custom" ? "custom" : Number(button.dataset.target);
        render();
      });
    });
    app.querySelectorAll("[data-mode]").forEach((button) => {
      button.addEventListener("click", () => {
        setup.mode = button.dataset.mode === "vengeance" ? "vengeance" : "classic";
        render();
      });
    });
    app.querySelectorAll("[data-target-player]").forEach((button) => {
      button.addEventListener("click", () => {
        Core.chooseTarget(state, button.dataset.targetPlayer);
        render();
      });
    });
    app.querySelectorAll("[data-card-id]").forEach((button) => {
      button.addEventListener("click", () => {
        Core.chooseCard(state, button.dataset.cardPlayer, button.dataset.cardZone, button.dataset.cardId);
        render();
      });
    });
  }

  function handleAction(event) {
    const action = event.currentTarget.dataset.action;
    if (event.type === "input" && action !== "custom-target") return;
    if (event.type === "change" && !["player-count", "teacher-controls"].includes(action)) return;
    if (event.type === "click" && ["player-count", "teacher-controls", "custom-target"].includes(action)) return;

    if (action === "home") {
      view = "home";
      state = null;
      render();
    }
    if (action === "go-setup") {
      view = "setup";
      state = null;
      render();
    }
    if (action === "go-mode") {
      view = "mode";
      render();
    }
    if (action === "go-target") {
      view = "target";
      render();
    }
    if (action === "rules" || action === "show-rules") {
      if (state) {
        showModal("Rules Summary", renderRulesBody());
      } else {
        view = "rules";
        render();
      }
    }
    if (action === "continue") {
      state = loadState();
      render();
    }
    if (action === "player-count") {
      setup.count = Number(event.currentTarget.value);
      render();
    }
    if (action === "random-names") {
      setup.names = Core.shuffle(["Newton", "Gauss", "Ada", "Hypatia", "Noether", "Euler", "Turing", "Emmy"]);
      setup.avatars = ["\u{1F9E0}", "\u{1F4D0}", "\u{1F916}", "\u{2B50}", "\u{1F525}", "\u{1F3B2}", "\u{1F4A1}", "\u{1F0CF}"];
      render();
    }
    if (action === "reset-names") {
      setup.names = Array(8).fill(null);
      setup.avatars = avatarChoices.slice();
      render();
    }
    if (action === "custom-target") {
      setup.customTarget = Number(event.currentTarget.value);
    }
    if (action === "teacher-controls") {
      setup.teacherControls = event.currentTarget.checked;
    }
    if (action === "start-game") {
      const target = setup.target === "custom" ? setup.customTarget : setup.target;
      if (setup.target === "custom" && !app.querySelector('[data-action="custom-target"]').reportValidity()) return;
      if (!Core.isValidTarget(target)) return;
      const names = setup.names.slice(0, setup.count).map((name, index) => name?.trim() || playerLabel(index));
      state = Core.createGame(names, target, { teacherControls: setup.teacherControls, mode: setup.mode, turnSeconds: setup.turnSeconds, autoStay: setup.autoStay });
      applyAvatars(state, setup.avatars);
      render();
    }
    if (action === "begin-turn") {
      Core.beginTurn(state);
      render();
    }
    if (action === "hit") {
      Core.hit(state);
      render();
    }
    if (action === "continue-reveal") {
      Core.continueAfterReveal(state);
      render();
    }
    if (action === "stay") {
      Core.stay(state);
      render();
    }
    if (action === "undo") {
      state = Core.undo(state);
      render();
    }
    if (action === "next-round") {
      Core.startNextRound(state);
      render();
    }
    if (action === "start-tiebreak") {
      Core.startTiebreak(state);
      render();
    }
    if (action === "teacher-end-round") {
      pauseClock();
      if (!confirm(t("End this round and bank all current scores?"))) {
        startClock();
        return;
      }
      Core.teacherEndRound(state);
      render();
    }
    if (action === "toggle-score-editor") {
      editScores();
    }
    if (action === "results") {
      showModal("Stats & awards", renderResults());
    }
    if (action === "show-log") {
      showModal("Game Log", renderLogBody());
    }
    if (action === "new-game") {
      pauseClock();
      if (confirm(t("Start a new game? Current progress will be cleared."))) {
        clearSavedState();
        state = null;
        view = "setup";
        render();
      } else startClock();
    }
    if (action === "same-players") {
      const avatars = state.players.map((player) => player.avatar);
      state = Core.samePlayersNewGame(state);
      applyAvatars(state, avatars);
      render();
    }

  }

  function renderRulesBody() {
    return html`
      <div class="rules-list">
        ${state?.mode === "vengeance" ? html`
          <p>${t("With Vengeance adds Special Numbers, negative Modifiers, and take-that Actions.")}</p>
          <p>${t("Actions and Modifiers can target any player who has not busted, including players who stayed.")}</p>
          <p>${t("The Zero prevents Stay and scores 0 unless you reach Lucky 7. Unlucky 7 clears your other cards. Lucky 13 lets you hold one extra 13.")}</p>
          <p>${t("Steal takes a face-up card from another player. Swap exchanges two cards. Discard removes one. You need seven different numbers for +15.")}</p>
          <p>${t("Just One More forces one card and a Stay. Flip Four draws up to four cards, then resolves queued Actions and Modifiers.")}</p>
        ` : html`
          <p>${t("Hit draws one card. Stay banks your current round score.")}</p>
          <p>${t("Duplicate number means bust unless Second Chance removes that duplicate.")}</p>
          <p>${t("Freeze banks a target. Flip Three forces up to three cards. Seven unique number cards gives +15 and ends the round.")}</p>
        `}
      </div>
    `;
  }
  function renderLogBody() {
    const entries = (state?.log || [])
      .map((entry) => `<li><span>${prefs.chinese ? "輪次 " : "R"}${entry.round}</span> ${escapeText(displayText(entry.message))}</li>`)
      .join("");
    return `<ol class="log-list">${entries || `<li>${t("No events yet.")}</li>`}</ol>`;
  }

  render();
})();
