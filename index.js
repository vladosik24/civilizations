const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { initializeApp } = require("firebase-admin/app");
const { getDatabase } = require("firebase-admin/database");

initializeApp();
const db = getDatabase();

const REGIONS = [
  {id:"r01",name:"Північні рівнини",terrain:"Рівнини",resource:"Зерно",neighbors:["r02","r04"]},
  {id:"r02",name:"Смарагдовий ліс",terrain:"Ліс",resource:"Деревина",neighbors:["r01","r03","r05"]},
  {id:"r03",name:"Східні пагорби",terrain:"Пагорби",resource:"Залізо",neighbors:["r02","r06"]},
  {id:"r04",name:"Західна долина",terrain:"Долина",resource:"Їжа",neighbors:["r01","r05","r07"]},
  {id:"r05",name:"Центральні землі",terrain:"Рівнини",resource:"Зерно",neighbors:["r02","r04","r06","r08"]},
  {id:"r06",name:"Залізні гори",terrain:"Гори",resource:"Залізо",neighbors:["r03","r05","r09"]},
  {id:"r07",name:"Південний берег",terrain:"Узбережжя",resource:"Риба",neighbors:["r04","r08","r10"]},
  {id:"r08",name:"Велика рівнина",terrain:"Рівнини",resource:"Зерно",neighbors:["r05","r07","r09","r11"]},
  {id:"r09",name:"Кам'яне нагір'я",terrain:"Гори",resource:"Камінь",neighbors:["r06","r08","r12"]},
  {id:"r10",name:"Тепле узбережжя",terrain:"Узбережжя",resource:"Риба",neighbors:["r07","r11"]},
  {id:"r11",name:"Південні ліси",terrain:"Ліс",resource:"Деревина",neighbors:["r08","r10","r12"]},
  {id:"r12",name:"Східний край",terrain:"Рівнини",resource:"Зерно",neighbors:["r09","r11"]}
];

function requireUid(request) {
  if (!request.auth || !request.auth.uid) throw new HttpsError("unauthenticated", "Потрібна авторизація.");
  return request.auth.uid;
}
function cleanName(value) {
  if (typeof value !== "string") throw new HttpsError("invalid-argument", "Некоректна назва держави.");
  const name = value.trim().replace(/[<>]/g, "").slice(0, 24);
  if (name.length < 3) throw new HttpsError("invalid-argument", "Назва має містити від 3 до 24 символів.");
  return name;
}
function seedGame() {
  const regions = {};
  REGIONS.forEach(r => regions[r.id] = {...r, ownerUid:null});
  return {version:1, tick:0, updatedAt:Date.now(), regions, players:{}};
}
async function ensureGame() {
  const ref = db.ref("game");
  const snap = await ref.get();
  if (!snap.exists()) await ref.set(seedGame());
  return ref;
}

exports.getGameState = onCall(async request => {
  const uid = requireUid(request);
  const ref = await ensureGame();
  const snap = await ref.get();
  const game = snap.val() || seedGame();
  return {player:game.players?.[uid] || null, regions:Object.values(game.regions || {}), tick:game.tick || 0};
});

exports.createCivilization = onCall(async request => {
  const uid = requireUid(request);
  const name = cleanName(request.data?.name);
  const regionId = String(request.data?.regionId || "");
  const ref = await ensureGame();
  let outcome = null;
  const result = await ref.transaction(game => {
    if (!game) game = seedGame();
    game.players = game.players || {};
    game.regions = game.regions || {};
    if (game.players[uid]) { outcome = "exists"; return; }
    const region = game.regions[regionId];
    if (!region || region.ownerUid) { outcome = "unavailable"; return; }
    region.ownerUid = uid;
    game.players[uid] = {
      uid, name, capitalId:regionId, capitalName:region.name,
      gold:2500, food:1800, population:500, era:"Первісна доба",
      createdAt:Date.now(), score:0
    };
    game.updatedAt = Date.now();
    outcome = "created";
    return game;
  }, undefined, false);
  if (!result.committed) {
    if (outcome === "exists") throw new HttpsError("already-exists", "Ви вже заснували державу.");
    throw new HttpsError("aborted", "Цей регіон уже зайнятий. Оновіть карту.");
  }
  return {ok:true};
});

exports.claimRegion = onCall(async request => {
  const uid = requireUid(request);
  const regionId = String(request.data?.regionId || "");
  const ref = await ensureGame();
  let error = null;
  const result = await ref.transaction(game => {
    if (!game) { error = "Світ ще не створений."; return; }
    const player = game.players?.[uid];
    const region = game.regions?.[regionId];
    if (!player) { error = "Спочатку заснуйте державу."; return; }
    if (!region || region.ownerUid) { error = "Регіон уже зайнятий або не існує."; return; }
    const owned = Object.values(game.regions).filter(r => r.ownerUid === uid);
    if (!owned.some(r => (r.neighbors || []).includes(regionId))) { error = "Можна приєднувати лише сусідні регіони."; return; }
    if (player.gold < 1000 || player.food < 500) { error = "Недостатньо ресурсів."; return; }
    player.gold -= 1000;
    player.food -= 500;
    player.score = (player.score || 0) + 100;
    region.ownerUid = uid;
    game.updatedAt = Date.now();
    return game;
  }, undefined, false);
  if (!result.committed) throw new HttpsError("failed-precondition", error || "Не вдалося приєднати регіон.");
  return {ok:true};
});

exports.economyTick = onSchedule("every 5 minutes", async () => {
  const ref = await ensureGame();
  await ref.transaction(game => {
    if (!game) return game;
    game.players = game.players || {};
    game.regions = game.regions || {};
    const counts = {};
    Object.values(game.regions).forEach(r => {
      if (r.ownerUid) counts[r.ownerUid] = (counts[r.ownerUid] || 0) + 1;
    });
    Object.entries(game.players).forEach(([uid,p]) => {
      const n = counts[uid] || 0;
      p.gold = Math.min(999999999, (p.gold || 0) + n * 120);
      p.food = Math.min(999999999, Math.max(0, (p.food || 0) + n * 60 - Math.ceil((p.population || 0) / 100) * 15));
      if (p.food >= 5000 && p.population < 100000) p.population += Math.max(1, Math.floor(p.population * 0.005));
    });
    game.tick = (game.tick || 0) + 1;
    game.updatedAt = Date.now();
    return game;
  });
});
