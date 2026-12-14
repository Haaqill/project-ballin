import { FX } from "./fxConfig.js";
// TLDR DOM controls: touch/mouse buttons that emit the same key events as a keyboard.
const STORE = "unitb.controls.v2";

export function mountOverlay(game) {
  const $ = (s) => document.querySelector(s);
  const body = document.body;
  const dialog = $("#settings");
  const musicBtn = $("#music");
  const volOut = $("#vol");
  const touch = matchMedia("(pointer: coarse)").matches;
  const defaults = { opacity: touch ? 75 : 60, size: 100, bright: 100, fill: true, swap: false, haptics: true, fx: true, shake: true, ripple: true, autoFs: false, dyncam: true, mblur: true, chroma: true, dirt: true };
  let prefs = { ...defaults };
  try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem(STORE)) }; } catch {}

  const send = (type, code) => document.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
  const tap = (code) => { send("keydown", code); send("keyup", code); };
  const buzz = (ms) => prefs.haptics && navigator.userActivation?.hasBeenActive && navigator.vibrate?.(ms);

  const apply = () => {
    document.documentElement.style.setProperty("--op", prefs.opacity / 100);
    document.documentElement.style.setProperty("--scale", prefs.size / 100);
    body.classList.toggle("swap", prefs.swap);
    body.classList.toggle("nopad", prefs.opacity === 0);
    body.classList.toggle("fill", prefs.fill);
    FX.motionBlur.enabled = prefs.mblur;
    FX.chromatic.enabled = prefs.chroma;
    FX.dirt.enabled = prefs.dirt;
    if (game.camera) game.camera.dynamic = prefs.dyncam;
    $("#game").style.filter = `brightness(${prefs.bright}%)`;
    sync();
    try { localStorage.setItem(STORE, JSON.stringify(prefs)); } catch {}
  };
  // Show every control's current value.
  const sync = () => {
    const audio = game.audio;
    for (const input of dialog.querySelectorAll("input")) {
      const channel = input.dataset.audio;
      let value = prefs[input.name];
      if (channel) value = Math.round((channel === "master" ? audio.volume : audio.mix[channel].volume) * 100);
      if (input.name === "mute") value = audio.muted;
      if (input.type === "checkbox") input.checked = value;
      else {
        input.value = value;
        input.parentElement.querySelector("output").textContent = `${value}%`;
      }
    }
  };
  dialog.addEventListener("input", ({ target }) => {
    const channel = target.dataset.audio;
    const value = target.type === "checkbox" ? target.checked : Number(target.value);
    if (channel === "master") {
      game.audio.setVolume(value / 100);
      game.audio.persist(game.config.audio.volumeKey, String(game.audio.volume));
    } else if (channel) game.audio.setChannelVolume(channel, value / 100);
    else if (target.name === "mute") game.audio.setMuted(value);
    else prefs[target.name] = value;
    apply();
  });

  const showTab = (name) => {
    for (const tab of dialog.querySelectorAll("[data-tab]")) tab.setAttribute("aria-selected", tab.dataset.tab === name);
    for (const panel of dialog.querySelectorAll("[data-panel]")) panel.hidden = panel.dataset.panel !== name;
  };
  for (const tab of dialog.querySelectorAll("[data-tab]")) tab.addEventListener("click", () => showTab(tab.dataset.tab));
  showTab("Audio");

  // Erasing needs a second press.
  const erase = $("#erase");
  erase.addEventListener("click", () => {
    const armed = erase.dataset.armed;
    erase.dataset.armed = armed ? "" : "1";
    erase.textContent = armed ? "Progress erased" : "Press again to erase";
    if (armed) game.save?.reset();
  });
  dialog.addEventListener("close", () => { erase.dataset.armed = ""; erase.textContent = "Erase progress"; });
  $("#defaults").addEventListener("click", () => { prefs = { ...defaults }; apply(); });

  // Browsers only allow fullscreen after a press, so the first one triggers it.
  let askedFs = false;
  const autoFullscreen = (e) => {
    if (askedFs || e.code === "Escape" || !e.isTrusted || e.target.closest?.("#fs")) return;
    askedFs = true;
    if (prefs.autoFs && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  };
  addEventListener("pointerup", autoFullscreen, true);
  addEventListener("keydown", autoFullscreen, true);

  // Held pad buttons. A finger can slide from one button to the next.
  const held = new Map();
  // Controls only work while the player can act: not loading, not in the stage intro, not dead.
  const isLive = () => {
    const sc = game.currentScene;
    return sc?.sceneId === "play" && Boolean(sc.level && sc.player) && sc.intro >= 4 && !(sc.deathTimer > 0) && !sc.player.dead;
  };
  const release = (id) => {
    const button = held.get(id);
    if (button === undefined) return;
    held.delete(id);
    if (button && ![...held.values()].includes(button)) {
      send("keyup", button.dataset.key);
      button.classList.remove("on");
    }
  };
  const press = (id, button) => {
    if (held.get(id) === button) return;
    release(id);
    if (button && !isLive()) return;
    held.set(id, button);
    if (button) {
      button.classList.add("on");
      send("keydown", button.dataset.key);
      buzz(12);
    }
  };
  const keyAt = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-key]") ?? null;

  // Inside an iframe (itch.io), preventDefault on a press stops the frame taking
  // keyboard focus, so take it explicitly. Capture phase runs before any handler.
  addEventListener("pointerdown", () => window.focus(), true);
  addEventListener("touchend", () => window.focus(), true);
  window.focus();

  document.addEventListener("pointerdown", (e) => {
    game.audio?.unlock();
    const button = e.target.closest("[data-key]");
    if (button) {
      e.preventDefault();
      button.releasePointerCapture?.(e.pointerId);
      press(e.pointerId, button);
    }
    if (prefs.ripple && e.target.closest("button, canvas")) {
      const dot = document.createElement("i");
      dot.className = "ripple";
      dot.style.left = `${e.clientX}px`;
      dot.style.top = `${e.clientY}px`;
      body.append(dot);
      setTimeout(() => dot.remove(), 450);
    }
  });
  document.addEventListener("pointermove", (e) => held.has(e.pointerId) && press(e.pointerId, keyAt(e)));
  for (const type of ["pointerup", "pointercancel"]) {
    document.addEventListener(type, (e) => { release(e.pointerId); game.audio?.unlock(); });
  }
  addEventListener("blur", () => [...held.keys()].forEach(release));
  document.addEventListener("contextmenu", (e) => e.preventDefault());

  // Keyboard lights up the matching button.
  const ALIAS = { ArrowLeft: "KeyA", ArrowRight: "KeyD", KeyW: "Space", ArrowDown: "KeyS", ShiftRight: "ShiftLeft", Enter: "Space" };
  const light = (e, on) => {
    if (!e.isTrusted) return;
    let code = ALIAS[e.code] ?? e.code;
    if (e.code === "KeyW" && ["menu", "levels"].includes(body.dataset.scene)) code = "ArrowUp";
    document.querySelector(`[data-key="${code}"]`)?.classList.toggle("on", on);
  };
  document.addEventListener("keydown", (e) => light(e, true));
  document.addEventListener("keyup", (e) => light(e, false));

  // Toolbar and pause menu. Click also covers keyboard activation.
  for (const button of document.querySelectorAll("[data-tap]")) {
    button.addEventListener("click", () => {
      button.blur();
      if (body.dataset.scene === "play" && !isLive()) return;
      buzz(15);
      tap(button.dataset.tap);
    });
  }

  musicBtn.addEventListener("click", () => setTimeout(syncSound, 0));
  const openSettings = () => {
    if (dialog.open) return;
    [...held.keys()].forEach(release);
    if (body.dataset.scene === "play") tap("KeyP");
    sync();
    dialog.showModal();
  };
  $("#gear").addEventListener("click", openSettings);
  $("#done").addEventListener("click", () => dialog.close());
  // While the panel is open, keys stay in the panel and never reach the game.
  addEventListener("keydown", (e) => {
    if (dialog.open) {
      e.stopPropagation();
      if (e.code === "KeyO") dialog.close();
    } else if (e.code === "KeyO" && !e.repeat) openSettings();
  }, true);

  const root = document.documentElement;
  if (!root.requestFullscreen) $("#fs").hidden = true;
  $("#fs").addEventListener("click", (e) => {
    e.currentTarget.blur();
    if (document.fullscreenElement) document.exitFullscreen();
    else root.requestFullscreen?.().then(() => screen.orientation?.lock?.("landscape")).catch(() => {});
  });

  game.bus.on("scene:changed", ({ scene }) => {
    body.dataset.scene = scene;
    $("#result").classList.remove("ready");
    queueMicrotask(() => buildResultCard(game.currentScene));
    for (const el of document.querySelectorAll("[data-on]")) {
      el.classList.toggle("show", el.dataset.on.split(" ").includes(scene));
    }
  });

  // Juice: screen flash, shake and vibration on game events.
  const juice = (event, color, shake, ms) => game.bus.on(event, () => {
    buzz(ms);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (prefs.fx) {
      const flash = $("#flash");
      flash.style.background = `radial-gradient(circle, transparent 35%, ${color})`;
      flash.animate([{ opacity: 0.8 }, { opacity: 0 }], 350);
    }
    if (shake && prefs.shake) $("#game").animate([0, -shake, shake, -shake / 2, 0].map((x) => ({ translate: `${x}px 0` })), 250);
  });
  juice("player:died:accepted", "#ff2040", 10, 80);
  juice("collectible:collected", "#ffd23f", 0, 20);
  juice("checkpoint:activated", "#7dffb0", 0, 30);
  juice("goal:reached", "#ffd23f", 4, 60);
  juice("enemy:defeated", "#ff8a30", 5, 35);
  juice("orb:launched", "#35d0ff", 3, 15);
  juice("pad:bounced", "#c850ff", 3, 15);

  // DOM main menu and level select. The canvas scenes still handle keyboard input.
  const menu = $("#menu");
  const list = menu.querySelector("div");
  let drawn = "";
  const PAGE = 10;
  const pager = document.createElement("nav");
  pager.className = "pager";
  const prevBtn = document.createElement("button");
  const nextBtn = document.createElement("button");
  const pageLabel = document.createElement("span");
  prevBtn.textContent = "< Prev";
  nextBtn.textContent = "Next >";
  prevBtn.tabIndex = nextBtn.tabIndex = -1;
  pager.append(prevBtn, pageLabel, nextBtn);
  list.after(pager);
  const turnPage = (dir) => {
    const scene = game.currentScene;
    if (scene?.sceneId !== "levels") return;
    const pages = Math.ceil(game.config.levels.length / PAGE);
    const page = (Math.floor(scene.selected / PAGE) + dir + pages) % pages;
    scene.selected = Math.min(game.config.levels.length - 1, page * PAGE);
    buzz(15);
  };
  prevBtn.addEventListener("click", () => turnPage(-1));
  nextBtn.addEventListener("click", () => turnPage(1));
  const syncSound = () => {
    const audio = game.audio;
    if (!audio) return;
    const off = audio.muted || Boolean(audio.mix?.music?.muted);
    musicBtn.classList.toggle("off", off);
    musicBtn.setAttribute("aria-pressed", String(!off));
    musicBtn.querySelector("span").textContent = `Music: ${off ? "Off" : "On"}`;
    volOut.textContent = `${Math.round(audio.volume * 100)}%`;
  };
  // Fill the result card the moment the scene changes, so stale numbers never flash for one frame.
  const buildResultCard = (scene) => {
    if (!(scene?.sceneId === "win" || scene?.sceneId === "lose") || scene.domCard) return;
    scene.domCard = true;
    const card = $("#result");
    card.classList.toggle("fail", scene.won === false);
    card.dataset.rank = scene.rank ?? "";
    card.querySelector("h2").textContent = scene.won === false ? "Level failed" : "Level complete";
    card.querySelector("b").textContent = scene.rank ?? "";
    card.querySelector(".big").textContent = scene.won === false ? "Try again" : "Continue";
    card.querySelector("dl").replaceChildren(...(scene.stats ? scene.rows() : []).flatMap((row) => {
      const term = document.createElement("dt");
      const value = document.createElement("dd");
      term.textContent = row.label;
      value.textContent = row.value;
      if (row.note) {
        const note = document.createElement("small");
        note.textContent = row.note;
        value.append(note);
      }
      return [term, value];
    }));
    $("#result").classList.add("ready");
  };
  const refresh = () => {
    syncSound();
    const live = isLive();
    body.classList.toggle("live", live);
    if (!live && held.size) [...held.keys()].forEach(release);
    const scene = game.currentScene;
    const abilities = scene?.player?.abilities;
    const orbBtn = $(".orb");
    const asBiped = scene?.player?.mode === "orb";
    if (orbBtn.dataset.mode !== (asBiped ? "orb" : "biped")) {
      orbBtn.dataset.mode = asBiped ? "orb" : "biped";
      orbBtn.textContent = asBiped ? "Biped" : "Orb";
      orbBtn.classList.toggle("is-biped", asBiped);
    }
    for (const [selector, ability] of [[".dash", "dash"], [".slow", "focus"], [".down", "slam"]]) {
      $(selector).classList.toggle("off", !abilities?.includes(ability));
    }
    buildResultCard(scene);
    const levels = scene?.sceneId === "levels";
    if (!levels && scene?.sceneId !== "menu") { drawn = ""; return; }
    const pages = Math.ceil(game.config.levels.length / PAGE);
    const page = levels ? Math.floor(scene.selected / PAGE) : 0;
    pager.style.display = levels && pages > 1 ? "" : "none";
    pageLabel.textContent = `Page ${page + 1} / ${pages}`;
    const items = levels
      ? game.config.levels.map((_, i) => ({
          label: scene.isUnlocked(i) ? scene.levelInfo[i]?.name ?? "..." : "Locked",
          note: game.save?.isCompleted(i) ? game.save.bestFor?.(i)?.rank ?? "✓" : "",
          locked: !scene.isUnlocked(i),
        }))
      : scene.items.map((item) => ({ label: item.label.toLowerCase() }));
    const signature = JSON.stringify([scene.sceneId, page, items]);
    if (signature !== drawn) {
      drawn = signature;
      menu.className = `show ${scene.sceneId}`;
      menu.querySelector("p").textContent = levels ? "Choose a level" : "Run as a biped. Sling as an orb.";
      const base = levels ? page * PAGE : 0;
      list.replaceChildren(...items.slice(base, levels ? base + PAGE : undefined).map((item, slot) => {
        const i = base + slot;
        const button = document.createElement("button");
        button.tabIndex = -1;
        button.classList.toggle("locked", Boolean(item.locked));
        const name = document.createElement("span");
        name.textContent = item.label;
        if (levels) {
          const number = document.createElement("b");
          number.textContent = i + 1;
          const note = document.createElement("em");
          note.textContent = item.note;
          button.append(number, name, note);
        } else button.append(name);
        button.addEventListener("pointerenter", (e) => {
          if (e.pointerType === "mouse") game.currentScene.selected = i;
        });
        button.addEventListener("click", () => {
          const current = game.currentScene;
          current.selected = i;
          buzz(15);
          if (levels) current.startSelected();
          else current.activate(current.items[i]);
        });
        return button;
      }));
    }
    const levelIds = game.config.levels.map((_, i) => i);
    const stats = [
      [`${levelIds.filter((i) => game.save?.isCompleted(i)).length}/${levelIds.length}`, "levels"],
      [levelIds.reduce((sum, i) => sum + (game.save?.chipsFor(i) ?? 0), 0), "chips"],
      [levelIds.filter((i) => game.save?.bestFor?.(i)?.rank === "S").length, "S ranks"],
      [levelIds.reduce((sum, i) => sum + (game.save?.bestFor?.(i)?.score ?? 0), 0).toLocaleString(), "score"],
    ];
    const footer = menu.querySelector("footer");
    if (footer.dataset.sig !== String(stats)) {
      footer.dataset.sig = String(stats);
      footer.replaceChildren(...stats.map(([value, label]) => {
        const cell = document.createElement("span");
        const number = document.createElement("b");
        number.textContent = value;
        cell.append(number, label);
        return cell;
      }));
    }
    [...list.children].forEach((button, i) => button.classList.toggle("sel", i === scene.selected));
  };
  setInterval(refresh, 80);

  apply();
}

// No text or canvas highlight on drag or double-click.
for (const type of ["selectstart", "dragstart"]) document.addEventListener(type, (e) => e.preventDefault());
