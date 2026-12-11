import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-functions.js";
import { getDatabase, ref, onValue } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";
import { firebaseConfig } from "./firebase-config.js";

const tg = window.Telegram?.WebApp;
tg?.ready();
tg?.expand();
tg?.setHeaderColor?.("#101820");
tg?.setBackgroundColor?.("#101820");

const $ = (id) => document.getElementById(id);
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const functions = getFunctions(app);
const db = getDatabase(app);
const call = (name) => httpsCallable(functions, name);
let uid = null;
let gameState = null;
let unsubscribe = null;

function show(id) {
  ["loading", "create-view", "game-view"].forEach(x => $(x).classList.toggle("hidden", x !== id));
}
function setStatus(message) { $("status").textContent = message || ""; }
function format(n) { return Math.floor(Number(n || 0)).toLocaleString("uk-UA"); }

async function start() {
  try {
    const credential = await signInAnonymously(auth);
    uid = credential.user.uid;
    const result = await call("getGameState")();
    gameState = result.data;
    if (!gameState.player) {
      await renderCreate(gameState.regions || []);
      show("create-view");
    } else {
      show("game-view");
      subscribe();
      render();
    }
  } catch (err) {
    show("loading");
    $("loading").innerHTML = `<h2>Не вдалося підключитися</h2><p>${escapeHtml(err.message || "Перевір Firebase налаштування.")}</p>`;
  }
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
async function renderCreate(regions) {
  const select = $("start-region");
  select.innerHTML = "";
  regions.filter(r => !r.ownerUid).forEach(r => {
    const option = document.createElement("option");
    option.value = r.id;
    option.textContent = `${r.name} · ${r.terrain}`;
    select.appendChild(option);
  });
  $("create-btn").onclick = async () => {
    $("create-error").textContent = "";
    const name = $("civ-name").value.trim();
    if (name.length < 3) { $("create-error").textContent = "Назва має містити щонайменше 3 символи."; return; }
    $("create-btn").disabled = true;
    try {
      await call("createCivilization")({ name, regionId: select.value });
      show("game-view");
      subscribe();
    } catch (e) {
      $("create-error").textContent = e.message || "Не вдалося заснувати державу.";
      $("create-btn").disabled = false;
    }
  };
}
function subscribe() {
  if (unsubscribe) unsubscribe();
  unsubscribe = onValue(ref(db, "game"), snap => {
    gameState = snap.val() || {};
    render();
  }, err => setStatus(err.message));
}
function render() {
  if (!gameState?.players || !gameState.players[uid]) return;
  const player = gameState.players[uid];
  $("civ-title").textContent = player.name;
  $("civ-subtitle").textContent = `${player.capitalName} · ${player.era || "Первісна доба"}`;
  $("gold").textContent = format(player.gold);
  $("food").textContent = format(player.food);
  $("population").textContent = format(player.population);
  const regions = Object.values(gameState.regions || {});
  const owned = regions.filter(r => r.ownerUid === uid);
  $("regions-count").textContent = owned.length;
  const map = $("map");
  map.innerHTML = "";
  regions.forEach(r => {
    const tile = document.createElement("div");
    const cls = r.ownerUid === uid ? "owned" : r.ownerUid ? "other" : "free";
    tile.className = `region-tile ${cls}`;
    tile.innerHTML = `<b>${escapeHtml(r.name)}</b><small>${r.ownerUid === uid ? "ВАША ЗЕМЛЯ" : r.ownerUid ? "ЗАЙНЯТО" : "ВІЛЬНО"}</small>`;
    map.appendChild(tile);
  });
  const list = $("region-list");
  list.innerHTML = "";
  const adjacent = new Set(owned.flatMap(r => r.neighbors || []));
  regions.filter(r => !r.ownerUid && adjacent.has(r.id)).forEach(r => {
    const row = document.createElement("div");
    row.className = "region-row";
    const info = document.createElement("div");
    info.innerHTML = `<b>${escapeHtml(r.name)}</b><small>${escapeHtml(r.terrain)} · ${escapeHtml(r.resource)} · Вартість: 1 000 🪙 + 500 🌾</small>`;
    const btn = document.createElement("button");
    btn.textContent = "ЗАХОПИТИ";
    btn.disabled = Number(player.gold) < 1000 || Number(player.food) < 500;
    btn.onclick = async () => {
      btn.disabled = true;
      try { await call("claimRegion")({ regionId: r.id }); setStatus(`Регіон ${r.name} приєднано до вашої держави.`); }
      catch (e) { setStatus(e.message || "Не вдалося захопити регіон."); btn.disabled = false; }
    };
    row.append(info, btn);
    list.appendChild(row);
  });
  if (!list.children.length) list.innerHTML = '<p class="muted">Поки немає доступних сусідніх регіонів.</p>';
}
start();
