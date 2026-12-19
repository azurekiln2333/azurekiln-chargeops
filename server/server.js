const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const PORT = Number(process.env.PORT || 3001);
const DB_PATH = path.join(__dirname, "data.json");

const nowIso = () => new Date().toISOString();
const id = (prefix) => `${prefix}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
const hashPassword = (password) => crypto.createHash("sha256").update(String(password)).digest("hex");

function normalizePileCode(input = "") {
  const raw = String(input || "").trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    const code = parsed.searchParams.get("pileId") ||
      parsed.searchParams.get("pile") ||
      parsed.searchParams.get("id") ||
      parsed.pathname.split("/").filter(Boolean).pop() ||
      raw;
    return String(code).trim().toUpperCase();
  } catch {
    const match = raw.match(/(?:pileId|pile|id)=([^&\s]+)/i);
    if (match) {
      try {
        return decodeURIComponent(match[1]).trim().toUpperCase();
      } catch {
        return match[1].trim().toUpperCase();
      }
    }
    const codeMatch = raw.match(/[A-Z]{2,}-[A-Z0-9-]+-\d{3,}|HS-[A-Z0-9-]+/i);
    return String(codeMatch ? codeMatch[0] : raw).trim().toUpperCase();
  }
}

function resolveChargingPile(db, body = {}) {
  const submittedCode = body.scanCode || body.qrCode || body.deviceCode;
  const pileCode = normalizePileCode(submittedCode || body.pileId);
  return {
    submittedCode,
    pileCode,
    pile: db.piles.find((item) => item.pileId === pileCode) || null
  };
}

const seed = {
  users: [
    {
      userId: "U-1001",
      username: "student",
      passwordHash: hashPassword("123456"),
      phone: "13800138001",
      nickname: "韩园学生",
      description: "默认学生账号",
      role: "user",
      status: "active",
      creditScore: 96,
      walletBalance: 86.5,
      favoritePileIds: ["HS-NE-001"],
      vehicles: [
        {
          vehicleId: "V-1001",
          name: "默认电动车",
          plateNo: "韩园-001",
          batteryKwh: 1.2,
          isDefault: true,
          createdAt: nowIso()
        }
      ],
      chargingPresets: [
        {
          presetId: "CP-1001",
          name: "晚间充满",
          mode: "full",
          targetMinutes: null,
          targetKwh: null,
          targetPercent: 100,
          preauthAmount: null,
          isDefault: true,
          createdAt: nowIso()
        }
      ],
      createdAt: nowIso()
    },
    {
      userId: "A-9001",
      username: "admin",
      passwordHash: hashPassword("admin123"),
      phone: "13900139001",
      nickname: "运维管理员",
      description: "后台管理员",
      role: "admin",
      status: "active",
      creditScore: 100,
      walletBalance: 0,
      favoritePileIds: [],
      chargingPresets: [],
      createdAt: nowIso()
    }
  ],
  piles: [
    {
      pileId: "HS-NE-001",
      name: "东丽A栋停车棚 1号桩",
      area: "东丽A栋",
      location: "东丽A栋北侧停车棚",
      lat: 23.6653,
      lng: 116.6372,
      status: "available",
      queueLength: 0,
      powerKw: 3.5,
      pricePerKwh: 1.2,
      connectors: 2,
      availableConnectors: 2,
      lastHeartbeat: nowIso()
    },
    {
      pileId: "HS-LIB-002",
      name: "图书馆西侧 2号桩",
      area: "图书馆",
      location: "图书馆西侧非机动车区",
      lat: 23.6644,
      lng: 116.6386,
      status: "occupied",
      queueLength: 2,
      powerKw: 4.0,
      pricePerKwh: 1.25,
      connectors: 4,
      availableConnectors: 1,
      lastHeartbeat: nowIso()
    },
    {
      pileId: "HS-DORM-003",
      name: "学生宿舍南区 3号桩",
      area: "宿舍南区",
      location: "学生宿舍南区入口",
      lat: 23.6637,
      lng: 116.6364,
      status: "fault",
      queueLength: 0,
      powerKw: 3.0,
      pricePerKwh: 1.1,
      connectors: 2,
      availableConnectors: 0,
      lastHeartbeat: nowIso()
    },
    {
      pileId: "HS-GYM-004",
      name: "体育馆东门 4号桩",
      area: "体育馆",
      location: "体育馆东门停车区",
      lat: 23.6629,
      lng: 116.6394,
      status: "reserved",
      queueLength: 1,
      powerKw: 3.5,
      pricePerKwh: 1.2,
      connectors: 2,
      availableConnectors: 1,
      lastHeartbeat: nowIso()
    }
  ],
  reservations: [
    {
      reservationId: "R-1001",
      userId: "U-1001",
      pileId: "HS-GYM-004",
      reservationTime: nowIso(),
      status: "active"
    }
  ],
  telemetry: [
    {
      telemetryId: "TM-1001",
      pileId: "HS-LIB-002",
      status: "occupied",
      powerKw: 3.6,
      voltage: 220,
      current: 16.4,
      temperature: 35.2,
      networkLatencyMs: 28,
      energyKwh: 2.4,
      createdAt: nowIso()
    }
  ],
  reviews: [
    {
      reviewId: "RV-1001",
      orderId: "O-1001",
      userId: "U-1001",
      pileId: "HS-LIB-002",
      rating: 5,
      content: "充电稳定，位置好找。",
      tags: ["稳定", "位置清晰"],
      createdAt: "2026-05-26T13:10:00.000Z"
    }
  ],
  orders: [
    {
      orderId: "O-1001",
      userId: "U-1001",
      pileId: "HS-LIB-002",
      mode: "time",
      status: "completed",
      startTime: "2026-05-26T11:20:00.000Z",
      endTime: "2026-05-26T13:05:00.000Z",
      durationMinutes: 105,
      energyKwh: 5.6,
      amount: 7.0,
      paymentStatus: "paid",
      paymentMethod: "wallet",
      pricingSnapshot: { pricePerKwh: 1.25, serviceFee: 0.0, minCharge: 0.5 },
      createdAt: "2026-05-26T11:20:00.000Z"
    }
  ],
  transactions: [
    {
      transactionId: "TX-1001",
      userId: "U-1001",
      orderId: "O-1001",
      type: "charge",
      amount: -7.0,
      balanceAfter: 86.5,
      status: "success",
      createdAt: "2026-05-26T13:05:00.000Z",
      note: "图书馆西侧 2号桩充电扣费"
    },
    {
      transactionId: "TX-1002",
      userId: "U-1001",
      orderId: null,
      type: "topup",
      amount: 50,
      balanceAfter: 93.5,
      status: "success",
      createdAt: "2026-05-25T09:30:00.000Z",
      note: "校园钱包充值"
    }
  ],
  tickets: [
    {
      ticketId: "T-1001",
      userId: "U-1001",
      pileId: "HS-DORM-003",
      type: "fault",
      content: "屏幕无法点亮，疑似断网。",
      evidenceUrl: "",
      status: "pending",
      result: "",
      reviewStatus: "pending",
      reviewNote: "",
      createdAt: nowIso()
    }
  ],
  notifications: [
    {
      notificationId: "N-1001",
      userId: "U-1001",
      type: "ticket",
      title: "工单已创建",
      content: "学生宿舍南区 3号桩故障工单已进入待处理队列。",
      read: false,
      createdAt: nowIso()
    }
  ],
  creditRecords: [
    {
      recordId: "CR-1001",
      userId: "U-1001",
      delta: -4,
      scoreAfter: 96,
      reason: "演示：违规占位提醒",
      operatorId: "A-9001",
      ticketId: null,
      createdAt: nowIso()
    }
  ],
  auditLogs: [
    {
      auditId: "AU-1001",
      actorId: "A-9001",
      action: "seed.init",
      targetType: "system",
      targetId: "demo",
      detail: "初始化演示数据",
      createdAt: nowIso()
    }
  ],
  alerts: [
    { alertId: "AL-1", level: "critical", title: "南区3号桩离线", content: "超过20分钟无心跳", createdAt: nowIso() },
    { alertId: "AL-2", level: "warning", title: "图书馆队列较长", content: "当前排队2人", createdAt: nowIso() }
  ],
  maintenanceLogs: [
    {
      maintenanceId: "M-1001",
      pileId: "HS-DORM-003",
      type: "fault-check",
      content: "管理员已派单检查屏幕与联网模块。",
      operatorId: "A-9001",
      createdAt: nowIso()
    }
  ],
  availabilitySubscriptions: [],
  settings: {
    pricePerKwh: 1.2,
    serviceFee: 0.2,
    minCharge: 0.5,
    defaultPreauthAmount: 5,
    reservationCreditThreshold: 70,
    reservationHoldMinutes: 30,
    reservationNoShowCreditDelta: -2,
    postChargeMoveGraceMinutes: 10,
    postChargeOverstayCreditDelta: -5,
    maxCampusLoadKw: 12,
    maxActiveReservationsPerUser: 2,
    maxQueueLengthPerPile: 5,
    offlineThresholdMinutes: 20,
    campusName: "韩山师范学院"
  }
};

function loadDb() {
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2));
  }
  return JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
}

function saveDb(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

function ensureDbShape(db) {
  db.transactions ||= [];
  db.telemetry ||= [];
  db.reviews ||= [];
  db.smsCodes ||= [];
  db.notifications ||= [];
  db.creditRecords ||= [];
  db.auditLogs ||= [];
  db.maintenanceLogs ||= [];
  db.alerts ||= [];
  db.availabilitySubscriptions ||= [];
  db.settings ||= {
    pricePerKwh: 1.2,
    serviceFee: 0.2,
    minCharge: 0.5,
    defaultPreauthAmount: 5,
    reservationCreditThreshold: 70,
    reservationHoldMinutes: 30,
    reservationNoShowCreditDelta: -2,
    postChargeMoveGraceMinutes: 10,
    postChargeOverstayCreditDelta: -5,
    maxCampusLoadKw: 12,
    maxActiveReservationsPerUser: 2,
    maxQueueLengthPerPile: 5,
    offlineThresholdMinutes: 20,
    campusName: "韩山师范学院"
  };
  if (db.settings.reservationHoldMinutes === undefined) db.settings.reservationHoldMinutes = 30;
  if (db.settings.reservationNoShowCreditDelta === undefined) db.settings.reservationNoShowCreditDelta = -2;
  if (db.settings.postChargeMoveGraceMinutes === undefined) db.settings.postChargeMoveGraceMinutes = 10;
  if (db.settings.postChargeOverstayCreditDelta === undefined) db.settings.postChargeOverstayCreditDelta = -5;
  if (db.settings.maxCampusLoadKw === undefined) db.settings.maxCampusLoadKw = 12;
  if (db.settings.maxActiveReservationsPerUser === undefined) db.settings.maxActiveReservationsPerUser = 2;
  if (db.settings.maxQueueLengthPerPile === undefined) db.settings.maxQueueLengthPerPile = 5;
  if (db.settings.offlineThresholdMinutes === undefined) db.settings.offlineThresholdMinutes = 20;
  for (const user of db.users) {
    if (typeof user.walletBalance !== "number") user.walletBalance = user.role === "admin" ? 0 : 20;
    if (!Array.isArray(user.favoritePileIds)) user.favoritePileIds = [];
    if (!Array.isArray(user.vehicles)) user.vehicles = [];
    if (!Array.isArray(user.chargingPresets)) user.chargingPresets = [];
  }
  return db;
}

function uniqueUsername(db, base) {
  const safeBase = String(base || "user").replace(/[^\w-]/g, "").slice(0, 24) || "user";
  let username = safeBase;
  let index = 1;
  while (db.users.some((user) => user.username === username)) {
    username = `${safeBase}${index}`;
    index += 1;
  }
  return username;
}

function createCampusUser(db, payload = {}) {
  const phone = String(payload.phone || "").trim();
  if (!/^1\d{10}$/.test(phone)) return { error: "手机号格式不正确", status: 400 };
  let user = db.users.find((item) => item.phone === phone);
  const provider = payload.provider || "phone";

  if (!user) {
    user = {
      userId: id("U"),
      username: uniqueUsername(db, payload.username || `${provider}_${phone.slice(-4)}`),
      passwordHash: hashPassword(id("PWD")),
      phone,
      nickname: payload.nickname || `韩园用户${phone.slice(-4)}`,
      description: payload.description || "",
      role: "user",
      status: "active",
      creditScore: 100,
      walletBalance: 0,
      favoritePileIds: [],
      vehicles: [],
      chargingPresets: [],
      authProvider: provider,
      campusId: payload.campusId || "",
      createdAt: nowIso()
    };
    db.users.push(user);
    addNotification(db, { userId: user.userId, type: "account", title: "账号已自动创建", content: "已通过校园认证方式创建充电管理系统账号。" });
  } else {
    user.authProvider = user.authProvider || provider;
    if (payload.campusId) user.campusId = payload.campusId;
    if (payload.nickname && (!user.nickname || user.nickname.startsWith("韩园用户"))) user.nickname = payload.nickname;
  }
  return { user };
}

function normalizeVehicle(body = {}, existing = {}) {
  const name = String(body.name ?? existing.name ?? "").trim();
  const plateNo = String(body.plateNo ?? existing.plateNo ?? "").trim();
  const batteryKwh = Number(body.batteryKwh ?? existing.batteryKwh ?? 0);
  const isDefault = body.isDefault === true || body.isDefault === "true" || body.isDefault === "on" || (body.isDefault === undefined && Boolean(existing.isDefault));
  if (!name) return { error: "车辆名称必填", status: 400 };
  if (!Number.isFinite(batteryKwh) || batteryKwh <= 0) return { error: "车辆电池容量必须大于0", status: 400 };
  return {
    ...existing,
    name: name.slice(0, 40),
    plateNo: plateNo.slice(0, 30),
    batteryKwh: Number(batteryKwh.toFixed(2)),
    isDefault
  };
}

function setDefaultVehicle(user, vehicleId) {
  user.vehicles = Array.isArray(user.vehicles) ? user.vehicles : [];
  for (const vehicle of user.vehicles) vehicle.isDefault = vehicle.vehicleId === vehicleId;
}

function normalizeChargingPreset(body = {}, existing = {}) {
  const name = String(body.name ?? existing.name ?? "").trim();
  const mode = ["time", "energy", "full"].includes(body.mode) ? body.mode : existing.mode || "time";
  const targetMinutes = Number(body.targetMinutes ?? existing.targetMinutes ?? 0);
  const targetKwh = Number(body.targetKwh ?? existing.targetKwh ?? 0);
  const targetPercent = Number(body.targetPercent ?? existing.targetPercent ?? (mode === "full" ? 100 : 0));
  const preauthAmountRaw = body.preauthAmount ?? existing.preauthAmount ?? null;
  const preauthAmount = preauthAmountRaw === "" || preauthAmountRaw === null || preauthAmountRaw === undefined ? null : Number(preauthAmountRaw);
  const isDefault = body.isDefault === true || body.isDefault === "true" || body.isDefault === "on" || (body.isDefault === undefined && Boolean(existing.isDefault));
  if (!name) return { error: "方案名称必填", status: 400 };
  if (mode === "time" && (!Number.isFinite(targetMinutes) || targetMinutes <= 0)) return { error: "按时长方案需要填写目标分钟数", status: 400 };
  if (mode === "energy" && (!Number.isFinite(targetKwh) || targetKwh <= 0)) return { error: "按电量方案需要填写目标电量", status: 400 };
  if (mode === "full" && (!Number.isFinite(targetPercent) || targetPercent <= 0 || targetPercent > 100)) return { error: "充满即停方案的目标百分比需在 1-100 之间", status: 400 };
  if (preauthAmount !== null && (!Number.isFinite(preauthAmount) || preauthAmount < 0.5)) return { error: "预授权金额不能小于0.5元", status: 400 };
  return {
    ...existing,
    name: name.slice(0, 40),
    mode,
    targetMinutes: mode === "time" ? Math.round(targetMinutes) : null,
    targetKwh: mode === "energy" ? Number(targetKwh.toFixed(2)) : null,
    targetPercent: mode === "full" ? Math.round(targetPercent) : null,
    preauthAmount: preauthAmount === null ? null : Number(preauthAmount.toFixed(2)),
    isDefault
  };
}

function setDefaultChargingPreset(user, presetId) {
  user.chargingPresets = Array.isArray(user.chargingPresets) ? user.chargingPresets : [];
  for (const preset of user.chargingPresets) preset.isDefault = preset.presetId === presetId;
}

function resolveChargeVehicle(user, body = {}) {
  const vehicles = Array.isArray(user?.vehicles) ? user.vehicles : [];
  const vehicle = vehicles.find((item) => item.vehicleId === body.vehicleId) || vehicles.find((item) => item.isDefault) || null;
  const bodyBattery = Number(body.batteryKwh || 0);
  return {
    vehicle,
    body: {
      ...body,
      batteryKwh: bodyBattery > 0 ? bodyBattery : vehicle?.batteryKwh
    }
  };
}

function send(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization"
  });
  res.end(JSON.stringify(data));
}

function sendText(res, status, text, contentType = "text/plain; charset=utf-8") {
  res.writeHead(status, {
    "Content-Type": contentType,
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization"
  });
  res.end(text);
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) req.destroy();
    });
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (error) {
        reject(error);
      }
    });
  });
}

function publicUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}

function haversineMeters(a, b) {
  const rad = (value) => (Number(value) * Math.PI) / 180;
  const earthRadius = 6371000;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const lat1 = rad(a.lat);
  const lat2 = rad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * earthRadius * Math.asin(Math.sqrt(h)));
}

function campusRouteToPile(pile, from = {}) {
  const origin = {
    name: from.name || "当前位置",
    lat: Number(from.lat || 23.6648),
    lng: Number(from.lng || 116.6376)
  };
  const distanceMeters = haversineMeters(origin, pile);
  const walkingMinutes = Math.max(1, Math.ceil(distanceMeters / 75));
  const direction = [
    pile.lat >= origin.lat ? "向北" : "向南",
    pile.lng >= origin.lng ? "向东" : "向西"
  ].join("");
  return {
    origin,
    destination: {
      pileId: pile.pileId,
      name: pile.name,
      area: pile.area,
      location: pile.location,
      lat: pile.lat,
      lng: pile.lng
    },
    distanceMeters,
    walkingMinutes,
    routeType: "campus_walk",
    steps: [
      `从${origin.name}出发，沿校园主路${direction}步行约 ${Math.max(60, Math.round(distanceMeters * 0.45))} 米。`,
      `到达${pile.area}后，前往${pile.location}。`,
      `核对设备编号 ${pile.pileId}，连接车辆后扫码启动充电。`
    ]
  };
}

function addTransaction(db, transaction) {
  const record = {
    transactionId: id("TX"),
    status: "success",
    createdAt: nowIso(),
    ...transaction
  };
  db.transactions.push(record);
  return record;
}

function addNotification(db, notification) {
  const record = {
    notificationId: id("N"),
    type: "info",
    read: false,
    createdAt: nowIso(),
    ...notification
  };
  db.notifications.unshift(record);
  db.notifications = db.notifications.slice(0, 200);
  return record;
}

function addAudit(db, actorId, action, targetType, targetId, detail = "") {
  const record = {
    auditId: id("AU"),
    actorId: actorId || "system",
    action,
    targetType,
    targetId,
    detail,
    createdAt: nowIso()
  };
  db.auditLogs.unshift(record);
  db.auditLogs = db.auditLogs.slice(0, 300);
  return record;
}

function isPileAvailableForNotify(pile) {
  return Boolean(pile && pile.status === "available" && Number(pile.availableConnectors || 0) > 0);
}

function notifyAvailabilitySubscribers(db, pile, actorId = "system", reason = "设备已有可用接口") {
  if (!isPileAvailableForNotify(pile)) return 0;
  let notified = 0;
  for (const subscription of db.availabilitySubscriptions || []) {
    if (subscription.pileId !== pile.pileId || subscription.status !== "active") continue;
    subscription.status = "notified";
    subscription.notifiedAt = nowIso();
    subscription.notifyReason = reason;
    notified += 1;
    addNotification(db, {
      userId: subscription.userId,
      type: "availability",
      title: "关注设备已有可用接口",
      content: `${pile.name} 当前可用接口 ${pile.availableConnectors}/${pile.connectors}，可前往预约或扫码使用。`
    });
    addAudit(db, actorId, "availability.notify", "availabilitySubscription", subscription.subscriptionId, `pile=${pile.pileId},reason=${reason}`);
  }
  return notified;
}

const pileNumericFields = new Set(["lat", "lng", "queueLength", "powerKw", "pricePerKwh", "connectors", "availableConnectors"]);
const pileEditableFields = new Set(["name", "area", "location", "lat", "lng", "status", "queueLength", "powerKw", "pricePerKwh", "connectors", "availableConnectors", "lastHeartbeat"]);
const pileStatuses = new Set(["available", "occupied", "reserved", "fault", "offline"]);

function pickPileFields(body, base = {}) {
  const pile = { ...base };
  for (const field of pileEditableFields) {
    if (body[field] === undefined) continue;
    if (body[field] === "") continue;
    pile[field] = pileNumericFields.has(field) ? Number(body[field]) : body[field];
  }
  if (pile.connectors === undefined) pile.connectors = 2;
  if (pile.availableConnectors === undefined) pile.availableConnectors = pile.connectors;
  if (!Number.isFinite(Number(pile.connectors)) || Number(pile.connectors) < 1) {
    throw new Error("接口数量必须大于0");
  }
  if (!Number.isFinite(Number(pile.availableConnectors)) || Number(pile.availableConnectors) < 0) {
    throw new Error("可用接口数量不能小于0");
  }
  if (Number(pile.availableConnectors) > Number(pile.connectors)) {
    throw new Error("可用接口数量不能大于接口总数");
  }
  if (Number(pile.queueLength || 0) < 0) {
    throw new Error("排队人数不能小于0");
  }
  if (Number(pile.powerKw || 0) <= 0) {
    throw new Error("设备功率必须大于0");
  }
  if (Number(pile.pricePerKwh || 0) <= 0) {
    throw new Error("充电单价必须大于0");
  }
  pile.connectors = Number(pile.connectors);
  pile.availableConnectors = Number(pile.availableConnectors);
  for (const field of ["lat", "lng", "queueLength", "powerKw", "pricePerKwh"]) {
    if (pile[field] !== undefined) pile[field] = Number(pile[field]);
  }
  return pile;
}

function notifyReadyReservation(db, pile, actorId = "system") {
  if (!pile || Number(pile.availableConnectors || 0) <= 0 || pile.status === "fault" || pile.status === "offline") return null;
  const nextReservation = db.reservations
    .filter((item) => item.pileId === pile.pileId && item.status === "active")
    .sort((a, b) => new Date(a.reservationTime) - new Date(b.reservationTime))[0];
  if (!nextReservation || nextReservation.readyNotifiedAt) return null;
  nextReservation.readyNotifiedAt = nowIso();
  nextReservation.readyPileStatus = pile.status;
  addNotification(db, {
    userId: nextReservation.userId,
    type: "reservation_ready",
    title: "预约设备已可用",
    content: `${pile.name} 当前已有可用接口，请在保留时间内到场扫码使用。`
  });
  addAudit(db, actorId, "reservation.readyNotify", "reservation", nextReservation.reservationId, `pile=${pile.pileId},available=${pile.availableConnectors}`);
  return nextReservation;
}

function applyMaintenanceStatus(db, pile, nextStatus, admin, record) {
  if (!nextStatus) return null;
  if (!pileStatuses.has(nextStatus)) return { error: "设备状态不合法", status: 400 };
  const activeOrder = db.orders.find((order) => order.pileId === pile.pileId && order.status === "charging");
  if (activeOrder && nextStatus !== "occupied") return { error: "设备存在充电中订单，不能通过维护记录改为空闲或故障", status: 409 };

  const previousStatus = pile.status;
  const previousAvailableConnectors = Number(pile.availableConnectors || 0);
  pile.status = nextStatus;
  pile.lastMaintenanceAt = record.createdAt;
  pile.lastMaintenanceId = record.maintenanceId;

  if (nextStatus === "available") {
    pile.offlineSince = null;
    pile.previousStatus = null;
    if (!activeOrder) pile.availableConnectors = Math.max(1, Number(pile.connectors || 1));
  }
  if (nextStatus === "fault" || nextStatus === "offline") {
    pile.availableConnectors = 0;
    if (nextStatus === "offline") pile.offlineSince = pile.offlineSince || nowIso();
  }
  if (nextStatus === "occupied" && Number(pile.availableConnectors || 0) > Number(pile.connectors || 0)) {
    pile.availableConnectors = Math.max(0, Number(pile.connectors || 0) - 1);
  }

  record.previousStatus = previousStatus;
  record.nextStatus = pile.status;
  record.previousAvailableConnectors = previousAvailableConnectors;
  record.availableConnectorsAfter = Number(pile.availableConnectors || 0);

  if (previousStatus !== pile.status || previousAvailableConnectors !== Number(pile.availableConnectors || 0)) {
    addNotification(db, {
      userId: "*",
      type: "maintenance",
      title: `${pile.name} 维护状态已更新`,
      content: `维护单 ${record.maintenanceId} 已将设备从 ${previousStatus} 调整为 ${pile.status}，可用接口 ${record.availableConnectorsAfter}/${pile.connectors}。`
    });
    if (pile.status === "available") {
      db.alerts.unshift({
        alertId: id("AL"),
        level: "info",
        title: `${pile.name} 维修完成`,
        content: `维护单 ${record.maintenanceId} 已恢复设备可用。`,
        pileId: pile.pileId,
        maintenanceId: record.maintenanceId,
        createdAt: nowIso()
      });
      db.alerts = db.alerts.slice(0, 100);
    }
    addAudit(db, admin.userId, "maintenance.statusSync", "pile", pile.pileId, `${previousStatus}->${pile.status},maintenance=${record.maintenanceId}`);
  }
  notifyReadyReservation(db, pile, admin.userId);
  notifyAvailabilitySubscribers(db, pile, admin.userId, "维护恢复可用");
  return null;
}

function applyCreditChange(db, userId, delta, reason, operatorId, ticketId = null) {
  const user = db.users.find((item) => item.userId === userId);
  if (!user) return null;
  user.creditScore = Math.max(0, Math.min(100, Number(user.creditScore || 0) + Number(delta || 0)));
  const record = {
    recordId: id("CR"),
    userId,
    delta: Number(delta || 0),
    scoreAfter: user.creditScore,
    reason,
    operatorId: operatorId || "system",
    ticketId,
    createdAt: nowIso()
  };
  db.creditRecords.unshift(record);
  db.creditRecords = db.creditRecords.slice(0, 200);
  return record;
}

function toCsv(rows) {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  const escape = (value) => {
    const text = value === null || value === undefined ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return [headers.join(","), ...rows.map((row) => headers.map((key) => escape(row[key])).join(","))].join("\n");
}

function recordTelemetry(db, pile, body = {}) {
  const fallbackPower = pile.status === "occupied" ? pile.powerKw * (0.76 + Math.random() * 0.18) : 0;
  const powerKw = Number(body.powerKw ?? fallbackPower);
  const wasOffline = pile.status === "offline";
  const telemetry = {
    telemetryId: id("TM"),
    pileId: pile.pileId,
    status: body.status || pile.previousStatus || pile.status,
    powerKw: Number(powerKw.toFixed(2)),
    voltage: Number(body.voltage ?? 220),
    current: Number(body.current ?? (powerKw > 0 ? (powerKw * 1000) / 220 : 0).toFixed(2)),
    temperature: Number(body.temperature ?? (30 + Math.random() * 8).toFixed(1)),
    networkLatencyMs: Number(body.networkLatencyMs ?? Math.round(18 + Math.random() * 30)),
    energyKwh: Number(body.energyKwh ?? 0),
    createdAt: nowIso()
  };
  pile.lastHeartbeat = telemetry.createdAt;
  pile.status = telemetry.status;
  if (wasOffline) {
    pile.offlineSince = null;
    pile.previousStatus = null;
    addNotification(db, { userId: "*", type: "alert", title: `${pile.name} 已恢复在线`, content: `设备已于 ${telemetry.createdAt} 恢复心跳。` });
    addAudit(db, "system", "pile.online", "pile", pile.pileId, "设备心跳恢复");
    notifyReadyReservation(db, pile, "system");
    notifyAvailabilitySubscribers(db, pile, "system", "设备恢复在线");
  }
  db.telemetry.unshift(telemetry);
  db.telemetry = db.telemetry.slice(0, 200);
  return telemetry;
}

function requireUser(req, db) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  return db.users.find((user) => user.userId === token && user.status === "active") || null;
}

function requireAdmin(req, db) {
  const user = requireUser(req, db);
  return user?.role === "admin" ? user : null;
}

function cancelActiveReservationsForUser(db, userId, actorId, reason = "账号已销号") {
  let cancelled = 0;
  for (const reservation of db.reservations) {
    if (reservation.userId !== userId || reservation.status !== "active") continue;
    reservation.status = "cancelled";
    reservation.cancelledAt = nowIso();
    reservation.cancelReason = reason;
    const pile = db.piles.find((item) => item.pileId === reservation.pileId);
    if (pile) {
      pile.queueLength = Math.max(0, Number(pile.queueLength || 0) - 1);
      if (pile.queueLength === 0 && pile.status === "reserved") pile.status = "available";
      notifyReadyReservation(db, pile, actorId);
    }
    addAudit(db, actorId, "reservation.cancel", "reservation", reservation.reservationId, reason);
    cancelled += 1;
  }
  return cancelled;
}

function calculateFee(order, pile, settings) {
  const end = order.endTime ? new Date(order.endTime) : new Date();
  const start = new Date(order.startTime);
  const durationMinutes = Math.max(1, Math.round((end - start) / 60000));
  const energyKwh = order.energyKwh || Number(((durationMinutes / 60) * Number(pile?.powerKw || 3.5) * 0.82).toFixed(2));
  const pricePerKwh = Number(pile?.pricePerKwh || settings.pricePerKwh || 1.2);
  const serviceFee = Number(settings.serviceFee || 0);
  const minCharge = Number(settings.minCharge || 0);
  const amount = Number(Math.max(minCharge, energyKwh * pricePerKwh + serviceFee).toFixed(2));
  return { durationMinutes, energyKwh, amount, pricingSnapshot: { pricePerKwh, serviceFee, minCharge } };
}

function estimateChargingPlan(mode, body, pile, settings) {
  const targetMinutes = Number(body.targetMinutes || 0);
  const targetKwh = Number(body.targetKwh || 0);
  const targetPercent = mode === "full" ? Number(body.targetPercent || 100) : Number(body.targetPercent || 0);
  const batteryKwh = Number(body.batteryKwh || 1.2);
  const powerKw = Number(pile.powerKw || 3.5);
  let estimatedMinutes = 60;
  let estimatedEnergyKwh = Number((powerKw * 0.82).toFixed(2));

  if (mode === "time" && targetMinutes > 0) {
    estimatedMinutes = targetMinutes;
    estimatedEnergyKwh = Number(((targetMinutes / 60) * powerKw * 0.82).toFixed(2));
  } else if (mode === "energy" && targetKwh > 0) {
    estimatedEnergyKwh = targetKwh;
    estimatedMinutes = Math.max(1, Math.ceil((targetKwh / (powerKw * 0.82)) * 60));
  } else if (mode === "full" && targetPercent > 0) {
    estimatedEnergyKwh = Number((batteryKwh * Math.min(100, targetPercent) / 100).toFixed(2));
    estimatedMinutes = Math.max(1, Math.ceil((estimatedEnergyKwh / (powerKw * 0.82)) * 60));
  }

  const pricePerKwh = Number(pile.pricePerKwh || settings.pricePerKwh || 1.2);
  const serviceFee = Number(settings.serviceFee || 0);
  const minCharge = Number(settings.minCharge || 0);
  const estimatedAmount = Number(Math.max(minCharge, estimatedEnergyKwh * pricePerKwh + serviceFee).toFixed(2));
  return {
    targetMinutes: mode === "time" ? estimatedMinutes : targetMinutes || null,
    targetKwh: mode === "energy" ? estimatedEnergyKwh : targetKwh || null,
    targetPercent: mode === "full" ? targetPercent || 100 : targetPercent || null,
    batteryKwh,
    estimatedMinutes,
    estimatedEnergyKwh,
    estimatedAmount,
    pricingSnapshot: { pricePerKwh, serviceFee, minCharge }
  };
}

function projectOrder(order, pile, settings) {
  if (!order || order.status !== "charging") return null;
  const elapsedMinutes = Math.max(1, Math.round((Date.now() - new Date(order.startTime).getTime()) / 60000));
  const currentEnergyKwh = Number(((elapsedMinutes / 60) * Number(pile?.powerKw || 3.5) * 0.82).toFixed(2));
  const plannedEnergy = Number(order.estimatedEnergyKwh || currentEnergyKwh || 1);
  const plannedMinutes = Number(order.estimatedMinutes || elapsedMinutes || 1);
  const progressByEnergy = plannedEnergy > 0 ? currentEnergyKwh / plannedEnergy : 0;
  const progressByTime = plannedMinutes > 0 ? elapsedMinutes / plannedMinutes : 0;
  const progress = Math.max(0, Math.min(1, order.mode === "time" ? progressByTime : progressByEnergy));
  const pricePerKwh = Number(pile?.pricePerKwh || settings.pricePerKwh || 1.2);
  const serviceFee = Number(settings.serviceFee || 0);
  const minCharge = Number(settings.minCharge || 0);
  const currentAmount = Number(Math.max(minCharge, currentEnergyKwh * pricePerKwh + serviceFee).toFixed(2));
  return {
    elapsedMinutes,
    currentEnergyKwh,
    currentAmount,
    progressPercent: Math.round(progress * 100),
    shouldAutoStop: progress >= 1
  };
}

function enrichOrder(order, db) {
  const pile = db.piles.find((item) => item.pileId === order.pileId) || null;
  return {
    ...order,
    pile,
    review: db.reviews.find((item) => item.orderId === order.orderId) || null,
    projection: projectOrder(order, pile, db.settings)
  };
}

function buildOrderReceipt(order, db) {
  const pile = db.piles.find((item) => item.pileId === order.pileId) || null;
  const user = db.users.find((item) => item.userId === order.userId) || null;
  const transactions = db.transactions.filter((item) => item.orderId === order.orderId);
  const paidAmount = transactions
    .filter((item) => item.type === "charge")
    .reduce((sum, item) => sum + Math.abs(Number(item.amount || 0)), 0);
  const refundAmount = transactions
    .filter((item) => item.type === "refund")
    .reduce((sum, item) => sum + Math.abs(Number(item.amount || 0)), 0);
  return {
    receiptId: `RC-${order.orderId}`,
    generatedAt: nowIso(),
    campusName: db.settings.campusName || "韩山师范学院",
    title: "校园电动车充电电子凭证",
    user: publicUser(user),
    pile,
    order: enrichOrder(order, db),
    pricingSnapshot: order.pricingSnapshot || null,
    transactions,
    totals: {
      amount: Number(order.amount || 0),
      paidAmount: Number(paidAmount.toFixed(2)),
      refundAmount: Number(refundAmount.toFixed(2)),
      netAmount: Number(Math.max(0, Number(order.amount || 0) - Number(order.refundAmount || refundAmount || 0)).toFixed(2)),
      durationMinutes: Number(order.durationMinutes || 0),
      energyKwh: Number(order.energyKwh || 0)
    },
    safety: {
      alertId: order.safetyAlertId || null,
      telemetryId: order.safetyTelemetryId || null,
      maintenanceId: order.safetyMaintenanceId || null
    },
    verification: {
      orderId: order.orderId,
      userId: order.userId,
      paymentStatus: order.paymentStatus,
      stopReason: order.stopReason || "",
      issuedBy: "ChargeOps API"
    }
  };
}

function reservationMeta(reservation, db) {
  const samePileActive = db.reservations
    .filter((item) => item.pileId === reservation.pileId && item.status === "active")
    .sort((a, b) => new Date(a.reservationTime) - new Date(b.reservationTime));
  const queueIndex = samePileActive.findIndex((item) => item.reservationId === reservation.reservationId);
  const holdMinutes = Number(db.settings.reservationHoldMinutes || 30);
  const reservedAt = new Date(reservation.reservationTime).getTime();
  const expiresAtMs = reservedAt + Math.max(1, holdMinutes) * 60000;
  const remainingHoldMinutes = reservation.status === "active"
    ? Math.max(0, Math.ceil((expiresAtMs - Date.now()) / 60000))
    : 0;
  return {
    queuePosition: queueIndex >= 0 ? queueIndex + 1 : null,
    estimatedWaitMinutes: queueIndex >= 0 ? queueIndex * holdMinutes : null,
    holdMinutes,
    expiresAt: reservation.status === "active" ? new Date(expiresAtMs).toISOString() : null,
    remainingHoldMinutes
  };
}

function enrichReservation(reservation, db) {
  return {
    ...reservation,
    ...reservationMeta(reservation, db),
    pile: db.piles.find((pile) => pile.pileId === reservation.pileId) || null,
    user: publicUser(db.users.find((candidate) => candidate.userId === reservation.userId))
  };
}

function reviewSummaryForPile(db, pileId) {
  const reviews = db.reviews.filter((item) => item.pileId === pileId);
  const count = reviews.length;
  const avgRating = count ? Number((reviews.reduce((sum, item) => sum + Number(item.rating || 0), 0) / count).toFixed(1)) : null;
  return {
    count,
    avgRating,
    lowRatingCount: reviews.filter((item) => Number(item.rating || 0) <= 2).length,
    latest: reviews.slice(-3).reverse()
  };
}

function enrichPile(pile, db, user = null) {
  const favoriteCount = db.users.filter((item) => Array.isArray(item.favoritePileIds) && item.favoritePileIds.includes(pile.pileId)).length;
  const availabilitySubscription = user
    ? db.availabilitySubscriptions.find((item) => item.userId === user.userId && item.pileId === pile.pileId && item.status === "active") || null
    : null;
  return {
    ...pile,
    connectorStates: connectorStatesForPile(db, pile),
    isFavorite: Boolean(user?.favoritePileIds?.includes(pile.pileId)),
    availabilitySubscription,
    isAvailabilitySubscribed: Boolean(availabilitySubscription),
    favoriteCount,
    reviewSummary: reviewSummaryForPile(db, pile.pileId)
  };
}

function recommendPiles(db, user = null, from = {}) {
  const origin = {
    name: from.name || "当前位置",
    lat: Number(from.lat || 23.6648),
    lng: Number(from.lng || 116.6376)
  };
  const maxPrice = Math.max(...db.piles.map((pile) => Number(pile.pricePerKwh || 0)), 1);
  return db.piles
    .map((pile) => {
      const enriched = enrichPile(pile, db, user);
      const distanceMeters = haversineMeters(origin, pile);
      const walkingMinutes = Math.max(1, Math.ceil(distanceMeters / 75));
      const availableConnectors = Number(pile.availableConnectors || 0);
      const queueLength = Number(pile.queueLength || 0);
      const rating = Number(enriched.reviewSummary.avgRating || 4);
      const isFavorite = Boolean(enriched.isFavorite);
      const isBlocked = pile.status === "fault" || pile.status === "offline";
      const statusScore = isBlocked ? -80 : pile.status === "available" ? 35 : pile.status === "reserved" ? 18 : 8;
      const connectorScore = Math.min(24, availableConnectors * 8);
      const queueScore = Math.max(-24, 12 - queueLength * 6);
      const distanceScore = Math.max(0, 25 - distanceMeters / 25);
      const priceScore = Math.max(0, 12 * (1 - Number(pile.pricePerKwh || maxPrice) / (maxPrice + 0.01)));
      const ratingScore = Math.max(0, rating * 4);
      const favoriteScore = isFavorite ? 10 : 0;
      const score = Number((statusScore + connectorScore + queueScore + distanceScore + priceScore + ratingScore + favoriteScore).toFixed(1));
      const reasons = [];
      if (isFavorite) reasons.push("常用设备");
      if (pile.status === "available") reasons.push("当前空闲");
      if (availableConnectors > 0) reasons.push(`${availableConnectors} 个接口可用`);
      if (queueLength === 0) reasons.push("无需排队");
      if (distanceMeters < 180) reasons.push("距离较近");
      if (rating >= 4.5) reasons.push("评分较高");
      if (isBlocked) reasons.push(statusTextForAudit(pile.status));
      return {
        ...enriched,
        recommendation: {
          score,
          rank: 0,
          distanceMeters,
          walkingMinutes,
          reasons: reasons.slice(0, 4),
          origin
        }
      };
    })
    .sort((a, b) => b.recommendation.score - a.recommendation.score)
    .map((pile, index) => ({
      ...pile,
      recommendation: { ...pile.recommendation, rank: index + 1 }
    }));
}

function statusTextForAudit(status) {
  return ({ fault: "设备故障", offline: "设备离线", occupied: "设备占用", reserved: "已有预约", available: "当前空闲" }[status] || status);
}

function connectorStatesForPile(db, pile) {
  const total = Math.max(1, Number(pile.connectors || 1));
  const activeOrders = db.orders.filter((order) => order.pileId === pile.pileId && order.status === "charging");
  return Array.from({ length: total }, (_, index) => {
    const connectorNo = index + 1;
    const order = activeOrders.find((item) => Number(item.connectorNo) === connectorNo);
    return {
      connectorNo,
      status: order ? "occupied" : pile.status === "fault" || pile.status === "offline" ? pile.status : "available",
      orderId: order?.orderId || null,
      userId: order?.userId || null,
      startedAt: order?.startTime || null
    };
  });
}

function nextAvailableConnectorNo(db, pile) {
  const occupied = new Set(db.orders
    .filter((order) => order.pileId === pile.pileId && order.status === "charging")
    .map((order) => Number(order.connectorNo || 0)));
  for (let connectorNo = 1; connectorNo <= Number(pile.connectors || 1); connectorNo += 1) {
    if (!occupied.has(connectorNo)) return connectorNo;
  }
  return null;
}

function campusLoadSnapshot(db, pendingPile = null) {
  const activeLoadKw = db.orders
    .filter((order) => order.status === "charging")
    .reduce((sum, order) => {
      const pile = db.piles.find((item) => item.pileId === order.pileId);
      return sum + Number(pile?.powerKw || 0);
    }, 0);
  const pendingLoadKw = Number(pendingPile?.powerKw || 0);
  const projectedLoadKw = activeLoadKw + pendingLoadKw;
  const maxCampusLoadKw = Number(db.settings.maxCampusLoadKw || 0);
  const utilizationPercent = maxCampusLoadKw > 0 ? Number(((activeLoadKw / maxCampusLoadKw) * 100).toFixed(1)) : 0;
  return {
    activeLoadKw: Number(activeLoadKw.toFixed(2)),
    pendingLoadKw: Number(pendingLoadKw.toFixed(2)),
    projectedLoadKw: Number(projectedLoadKw.toFixed(2)),
    maxCampusLoadKw: Number(maxCampusLoadKw.toFixed(2)),
    utilizationPercent,
    canStart: maxCampusLoadKw <= 0 || projectedLoadKw <= maxCampusLoadKw
  };
}

function netOrderAmount(order) {
  return Number(Math.max(0, Number(order.amount || 0) - Number(order.refundAmount || 0)).toFixed(2));
}

function settleChargingOrder(db, order, actor, reason = "user_stop", options = {}) {
  const pile = db.piles.find((item) => item.pileId === order.pileId);
  const owner = db.users.find((item) => item.userId === order.userId);
  const endTime = nowIso();
  const fee = calculateFee({ ...order, endTime }, pile, db.settings);
  const chargeAmount = Number(fee.amount || 0);
  const hasBalance = owner && owner.walletBalance >= chargeAmount;

  if (!hasBalance && !options.allowPendingPayment) {
    return { error: "钱包余额不足，无法完成扣费", status: 402 };
  }

  order.endTime = endTime;
  Object.assign(order, fee);
  order.status = "completed";
  order.paymentStatus = hasBalance ? "paid" : "pending";
  order.stopReason = reason;
  order.stoppedBy = actor?.userId || "system";
  const moveGraceMinutes = Math.max(0.01, Number(db.settings.postChargeMoveGraceMinutes || 10));
  order.moveDeadlineAt = new Date(Date.now() + moveGraceMinutes * 60000).toISOString();
  order.moveStatus = "pending";
  order.moveReminderSentAt = null;
  order.overstayPenaltyAppliedAt = null;

  if (owner && hasBalance) {
    owner.walletBalance = Number((owner.walletBalance - chargeAmount).toFixed(2));
    addTransaction(db, {
      userId: owner.userId,
      orderId: order.orderId,
      type: "charge",
      amount: -chargeAmount,
      balanceAfter: owner.walletBalance,
      note: `${pile?.name || order.pileId} 充电扣费`
    });
  }

  if (pile) {
    pile.availableConnectors = Math.min(pile.connectors, pile.availableConnectors + 1);
    pile.status = pile.queueLength > 0 ? "reserved" : "available";
    notifyReadyReservation(db, pile, actor?.userId || "system");
    notifyAvailabilitySubscribers(db, pile, actor?.userId || "system", "充电接口已释放");
  }

  const payText = hasBalance ? `已扣费 ${chargeAmount.toFixed(2)} 元` : `生成待支付账单 ${chargeAmount.toFixed(2)} 元`;
  addNotification(db, { userId: order.userId, type: "billing", title: "充电已结算", content: `订单 ${order.orderId} ${payText}。请在 ${moveGraceMinutes} 分钟内确认已挪车，避免影响他人使用。` });
  const auditAction = reason === "emergency_stop" ? "charging.emergencyStop" : reason === "safety_temperature" ? "charging.safetyStop" : "charging.stop";
  addAudit(db, actor?.userId, auditAction, "order", order.orderId, `${payText}，原因=${reason}`);
  return { order };
}

function payPendingOrder(db, order, user) {
  if (order.userId !== user.userId) return { error: "无权支付该订单", status: 403 };
  if (order.status !== "completed" || order.paymentStatus !== "pending") return { error: "该订单无需补缴", status: 409 };
  const amount = Number(order.amount || 0);
  if (user.walletBalance < amount) return { error: `钱包余额不足，还需 ${amount.toFixed(2)} 元`, status: 402 };
  user.walletBalance = Number((user.walletBalance - amount).toFixed(2));
  order.paymentStatus = "paid";
  order.paidAt = nowIso();
  addTransaction(db, {
    userId: user.userId,
    orderId: order.orderId,
    type: "charge",
    amount: -amount,
    balanceAfter: user.walletBalance,
    note: `补缴订单 ${order.orderId}`
  });
  addNotification(db, { userId: user.userId, type: "billing", title: "待支付账单已补缴", content: `订单 ${order.orderId} 已补缴 ${amount.toFixed(2)} 元。` });
  addAudit(db, user.userId, "order.payPending", "order", order.orderId, `补缴 ${amount.toFixed(2)} 元`);
  return { order };
}

function confirmOrderMoved(db, order, user) {
  if (!order) return { error: "订单不存在", status: 404 };
  if (order.userId !== user.userId && user.role !== "admin") return { error: "无权确认该订单挪车状态", status: 403 };
  if (order.status !== "completed") return { error: "订单完成后才能确认挪车", status: 409 };
  if (order.moveStatus === "confirmed") return { order };

  order.moveStatus = "confirmed";
  order.movedAt = nowIso();
  order.movedBy = user.userId;
  addNotification(db, { userId: order.userId, type: "parking", title: "已确认挪车", content: `订单 ${order.orderId} 已确认挪车，感谢释放充电接口。` });
  addAudit(db, user.userId, "order.moveConfirm", "order", order.orderId, "用户确认充电完成后已挪车");
  return { order };
}

function handleOrderIssue(db, order, admin, body = {}) {
  if (!order) return { error: "订单不存在", status: 404 };
  if (order.status !== "completed") return { error: "只能处理已完成订单", status: 409 };
  const owner = db.users.find((item) => item.userId === order.userId);
  if (!owner) return { error: "订单用户不存在", status: 404 };

  const requestedRefund = Number(body.refundAmount || 0);
  if (!Number.isFinite(requestedRefund) || requestedRefund < 0) return { error: "退款金额不能为负数", status: 400 };
  if (requestedRefund > 0 && order.paymentStatus !== "paid" && order.paymentStatus !== "refunded") return { error: "订单未支付，不能退款", status: 409 };
  const alreadyRefunded = Number(order.refundAmount || 0);
  const refundable = Number(Math.max(0, Number(order.amount || 0) - alreadyRefunded).toFixed(2));
  if (requestedRefund > refundable) return { error: `退款金额不能超过可退金额 ${refundable.toFixed(2)} 元`, status: 400 };

  const issueStatus = body.issueStatus || (requestedRefund > 0 ? "refunded" : "flagged");
  order.issueStatus = issueStatus;
  order.issueReason = body.reason || order.issueReason || "管理员异常处理";
  order.issueHandledBy = admin.userId;
  order.issueHandledAt = nowIso();
  if (order.appealStatus === "pending" || order.appealStatus === "reviewing") {
    order.appealStatus = issueStatus === "refunded" || issueStatus === "resolved" ? "resolved" : "reviewing";
    order.appealResult = body.reason || order.appealResult || order.issueReason;
    order.appealHandledBy = admin.userId;
    order.appealHandledAt = order.issueHandledAt;
  }

  if (requestedRefund > 0) {
    owner.walletBalance = Number((owner.walletBalance + requestedRefund).toFixed(2));
    order.refundAmount = Number((alreadyRefunded + requestedRefund).toFixed(2));
    order.refundReason = body.reason || "管理员退款";
    order.refundedAt = nowIso();
    order.paymentStatus = order.refundAmount >= Number(order.amount || 0) ? "refunded" : "paid";
    addTransaction(db, {
      userId: owner.userId,
      orderId: order.orderId,
      type: "refund",
      amount: requestedRefund,
      balanceAfter: owner.walletBalance,
      note: body.reason || `订单 ${order.orderId} 异常退款`
    });
  }

  addNotification(db, {
    userId: owner.userId,
    type: "billing",
    title: requestedRefund > 0 ? "订单退款已处理" : "订单异常已标记",
    content: `订单 ${order.orderId} 已处理：${order.issueReason}${requestedRefund > 0 ? `，退款 ${requestedRefund.toFixed(2)} 元` : ""}。`
  });
  addAudit(db, admin.userId, requestedRefund > 0 ? "order.refund" : "order.flagIssue", "order", order.orderId, `${order.issueReason}; refund=${requestedRefund.toFixed(2)}`);
  return { order };
}

function enforcePostChargeMoveTimeouts(db) {
  const creditDelta = Number(db.settings.postChargeOverstayCreditDelta || 0);
  let changed = false;

  for (const order of db.orders.filter((item) => item.status === "completed" && item.moveStatus === "pending" && item.moveDeadlineAt)) {
    if (new Date(order.moveDeadlineAt).getTime() > Date.now()) continue;
    order.moveStatus = "overdue";
    order.moveOverdueAt = nowIso();
    order.moveReminderSentAt = order.moveReminderSentAt || order.moveOverdueAt;
    addNotification(db, {
      userId: order.userId,
      type: "parking",
      title: "充电完成后未及时挪车",
      content: `订单 ${order.orderId} 已超过挪车确认时间，请尽快释放充电位置。`
    });
    if (creditDelta !== 0 && !order.overstayPenaltyAppliedAt) {
      const record = applyCreditChange(db, order.userId, creditDelta, "充电完成后未及时挪车", "system", null);
      order.overstayPenaltyAppliedAt = nowIso();
      order.overstayCreditRecordId = record?.recordId || null;
      if (record) {
        addNotification(db, {
          userId: order.userId,
          type: "credit",
          title: "占位超时扣分",
          content: `订单 ${order.orderId} 充电完成后未及时挪车，信用分变化 ${record.delta}，当前 ${record.scoreAfter} 分。`
        });
      }
    }
    addAudit(db, "system", "order.moveOverdue", "order", order.orderId, `deadline=${order.moveDeadlineAt},delta=${creditDelta}`);
    changed = true;
  }

  return changed;
}

function submitOrderAppeal(db, order, user, body = {}) {
  if (!order) return { error: "订单不存在", status: 404 };
  if (order.userId !== user.userId) return { error: "无权申诉该订单", status: 403 };
  if (order.status !== "completed") return { error: "订单完成后才能申诉", status: 409 };
  if (order.appealStatus === "pending" || order.appealStatus === "reviewing") return { error: "该订单已有待处理申诉", status: 409 };
  const reason = String(body.reason || "").trim();
  if (reason.length < 4) return { error: "请填写至少4个字的申诉原因", status: 400 };

  order.appealId = id("AP");
  order.appealStatus = "pending";
  order.appealType = body.type || "billing";
  order.appealReason = reason.slice(0, 500);
  order.appealEvidenceUrl = String(body.evidenceUrl || "").trim();
  order.appealCreatedAt = nowIso();
  order.issueStatus = order.issueStatus || "flagged";
  order.issueReason = order.issueReason || `用户申诉：${order.appealReason}`;

  addNotification(db, { userId: user.userId, type: "billing", title: "订单申诉已提交", content: `订单 ${order.orderId} 的申诉已提交，管理员将进行复核。` });
  addNotification(db, { userId: "*", type: "billing", title: "收到新的订单申诉", content: `订单 ${order.orderId} 用户申诉：${order.appealReason}` });
  addAudit(db, user.userId, "order.appeal", "order", order.orderId, order.appealReason);
  return { order };
}

function completeReservationForCharging(db, user, pile, order) {
  const reservation = db.reservations.find((item) => item.userId === user.userId && item.pileId === pile.pileId && item.status === "active");
  if (!reservation) return null;
  reservation.status = "used";
  reservation.usedAt = nowIso();
  reservation.orderId = order.orderId;
  pile.queueLength = Math.max(0, Number(pile.queueLength || 0) - 1);
  notifyReadyReservation(db, pile, user.userId);
  addNotification(db, { userId: user.userId, type: "reservation", title: "预约已核销", content: `${pile.name} 的预约已关联订单 ${order.orderId}。` });
  addAudit(db, user.userId, "reservation.use", "reservation", reservation.reservationId, `核销预约并启动 ${order.orderId}`);
  return reservation;
}

function autoSettleDueSessions(db) {
  let changed = false;
  for (const order of db.orders.filter((item) => item.status === "charging")) {
    const pile = db.piles.find((item) => item.pileId === order.pileId);
    const projection = projectOrder(order, pile, db.settings);
    if (!projection?.shouldAutoStop) continue;
    const settled = settleChargingOrder(db, order, { userId: "system" }, "auto_target_reached", { allowPendingPayment: true });
    if (!settled.error) {
      addNotification(db, {
        userId: order.userId,
        type: "charging",
        title: "充电已自动停止",
        content: `订单 ${order.orderId} 已达到预设目标，系统已自动断电并结算。`
      });
      changed = true;
    }
  }
  return changed;
}

function expireOverdueReservations(db) {
  const holdMinutes = Number(db.settings.reservationHoldMinutes || 30);
  const creditDelta = Number(db.settings.reservationNoShowCreditDelta || 0);
  const cutoff = Date.now() - Math.max(1, holdMinutes) * 60000;
  let changed = false;

  for (const reservation of db.reservations.filter((item) => item.status === "active")) {
    if (new Date(reservation.reservationTime).getTime() > cutoff) continue;
    const pile = db.piles.find((item) => item.pileId === reservation.pileId);
    reservation.status = "expired";
    reservation.expiredAt = nowIso();
    if (pile) {
      pile.queueLength = Math.max(0, Number(pile.queueLength || 0) - 1);
      if (pile.queueLength === 0 && pile.status === "reserved") pile.status = "available";
      notifyReadyReservation(db, pile, "system");
    }
    if (creditDelta !== 0) {
      const record = applyCreditChange(db, reservation.userId, creditDelta, "预约超时未到场", "system", null);
      if (record) {
        addNotification(db, {
          userId: reservation.userId,
          type: "credit",
          title: "预约超时扣分",
          content: `预约 ${reservation.reservationId} 超时未到场，信用分变化 ${record.delta}，当前 ${record.scoreAfter} 分。`
        });
      }
    }
    addNotification(db, { userId: reservation.userId, type: "reservation", title: "预约已过期", content: `${pile?.name || reservation.pileId} 的预约超时未使用，队列位置已释放。` });
    addAudit(db, "system", "reservation.expire", "reservation", reservation.reservationId, `超时 ${holdMinutes} 分钟未到场`);
    changed = true;
  }

  return changed;
}

function detectOfflinePiles(db) {
  const thresholdMinutes = Number(db.settings.offlineThresholdMinutes || 20);
  const cutoff = Date.now() - Math.max(1, thresholdMinutes) * 60000;
  let changed = false;

  for (const pile of db.piles) {
    const lastHeartbeat = new Date(pile.lastHeartbeat || 0).getTime();
    if (!lastHeartbeat || lastHeartbeat > cutoff || pile.status === "offline" || pile.status === "fault") continue;
    pile.previousStatus = pile.status;
    pile.status = "offline";
    pile.offlineSince = nowIso();
    db.alerts.unshift({
      alertId: id("AL"),
      level: "critical",
      title: `${pile.name} 离线`,
      content: `超过 ${thresholdMinutes} 分钟未收到心跳，请联系运维巡检。`,
      createdAt: nowIso()
    });
    db.alerts = db.alerts.slice(0, 100);
    addNotification(db, { userId: "*", type: "alert", title: `${pile.name} 离线`, content: `设备 ${pile.pileId} 心跳超时，已标记离线。` });
    addAudit(db, "system", "pile.offline", "pile", pile.pileId, `超过 ${thresholdMinutes} 分钟无心跳`);
    changed = true;
  }

  return changed;
}

function summary(db) {
  const activeOrders = db.orders.filter((order) => order.status === "charging");
  const completedOrders = db.orders.filter((order) => order.status === "completed");
  const paidOrders = completedOrders.filter((order) => order.paymentStatus === "paid");
  const pendingOrders = completedOrders.filter((order) => order.paymentStatus === "pending");
  const paidTransactions = db.transactions.filter((item) => ["charge", "refund"].includes(item.type) && item.status === "success");
  const load = campusLoadSnapshot(db);
  return {
    pileTotal: db.piles.length,
    available: db.piles.filter((pile) => pile.status === "available").length,
    occupied: db.piles.filter((pile) => pile.status === "occupied").length,
    fault: db.piles.filter((pile) => pile.status === "fault").length,
    offline: db.piles.filter((pile) => pile.status === "offline").length,
    activeSessions: activeOrders.length,
    reservations: db.reservations.filter((item) => item.status === "active").length,
    pendingTickets: db.tickets.filter((ticket) => ticket.status === "pending").length,
    revenueToday: paidOrders.reduce((sum, order) => sum + netOrderAmount(order), 0),
    energyToday: completedOrders.reduce((sum, order) => sum + Number(order.energyKwh || 0), 0),
    walletRevenue: Math.abs(paidTransactions.reduce((sum, item) => sum + Number(item.amount || 0), 0)),
    pendingPayments: pendingOrders.length,
    pendingAmount: pendingOrders.reduce((sum, order) => sum + Number(order.amount || 0), 0),
    postChargeOverstays: completedOrders.filter((order) => order.moveStatus === "overdue").length,
    activeLoadKw: load.activeLoadKw,
    maxCampusLoadKw: load.maxCampusLoadKw,
    loadUtilizationPercent: load.utilizationPercent,
    alertCount: db.alerts.length,
    maintenanceCount: db.maintenanceLogs.length,
    unreadNotifications: db.notifications.filter((item) => !item.read).length,
    auditCount: db.auditLogs.length
  };
}

function startOfRange(range) {
  const end = Date.now();
  const days = range === "month" ? 30 : range === "week" ? 7 : 1;
  return { range, days, startMs: end - days * 24 * 60 * 60 * 1000, endMs: end };
}

function inWindow(value, startMs, endMs) {
  const time = new Date(value || 0).getTime();
  return Number.isFinite(time) && time >= startMs && time <= endMs;
}

function buildAdminReport(db, range = "week") {
  const window = startOfRange(["day", "week", "month"].includes(range) ? range : "week");
  const completedOrders = db.orders.filter((order) => order.status === "completed" && inWindow(order.endTime || order.createdAt, window.startMs, window.endMs));
  const paidOrders = completedOrders.filter((order) => order.paymentStatus === "paid" || order.paymentStatus === "refunded");
  const refunds = db.transactions.filter((item) => item.type === "refund" && inWindow(item.createdAt, window.startMs, window.endMs));
  const reservations = db.reservations.filter((item) => inWindow(item.reservationTime, window.startMs, window.endMs));
  const tickets = db.tickets.filter((item) => inWindow(item.createdAt, window.startMs, window.endMs));
  const appeals = db.orders.filter((order) => inWindow(order.appealCreatedAt, window.startMs, window.endMs));
  const moveOverdues = completedOrders.filter((order) => order.moveStatus === "overdue" && inWindow(order.moveOverdueAt || order.moveDeadlineAt, window.startMs, window.endMs));
  const activeConnectorTotal = db.piles.reduce((sum, pile) => sum + Number(pile.connectors || 0), 0);
  const chargedMinutes = completedOrders.reduce((sum, order) => sum + Number(order.durationMinutes || 0), 0);
  const denominator = Math.max(1, activeConnectorTotal * window.days * 24 * 60);

  const byPile = paidOrders.reduce((map, order) => {
    const pile = db.piles.find((item) => item.pileId === order.pileId);
    map[order.pileId] ||= {
      pileId: order.pileId,
      name: pile?.name || order.pileId,
      area: pile?.area || "",
      sessions: 0,
      energyKwh: 0,
      revenue: 0,
      refundAmount: 0
    };
    map[order.pileId].sessions += 1;
    map[order.pileId].energyKwh += Number(order.energyKwh || 0);
    map[order.pileId].revenue += netOrderAmount(order);
    map[order.pileId].refundAmount += Number(order.refundAmount || 0);
    return map;
  }, {});

  const byArea = Object.values(byPile).reduce((map, row) => {
    const area = row.area || "未分区";
    map[area] ||= { area, sessions: 0, energyKwh: 0, revenue: 0 };
    map[area].sessions += row.sessions;
    map[area].energyKwh += row.energyKwh;
    map[area].revenue += row.revenue;
    return map;
  }, {});

  const roundMoney = (value) => Number(Number(value || 0).toFixed(2));
  const roundKwh = (value) => Number(Number(value || 0).toFixed(2));
  return {
    ...window,
    startAt: new Date(window.startMs).toISOString(),
    endAt: new Date(window.endMs).toISOString(),
    totals: {
      orders: completedOrders.length,
      paidOrders: paidOrders.length,
      revenue: roundMoney(paidOrders.reduce((sum, order) => sum + netOrderAmount(order), 0)),
      refundAmount: roundMoney(refunds.reduce((sum, item) => sum + Math.abs(Number(item.amount || 0)), 0)),
      energyKwh: roundKwh(completedOrders.reduce((sum, order) => sum + Number(order.energyKwh || 0), 0)),
      durationMinutes: Math.round(chargedMinutes),
      reservations: reservations.length,
      noShows: reservations.filter((item) => item.status === "expired").length,
      tickets: tickets.length,
      appeals: appeals.length,
      pendingAppeals: appeals.filter((order) => order.appealStatus === "pending" || order.appealStatus === "reviewing").length,
      postChargeOverstays: moveOverdues.length,
      utilizationPercent: Number(((chargedMinutes / denominator) * 100).toFixed(1))
    },
    byPile: Object.values(byPile)
      .map((row) => ({ ...row, energyKwh: roundKwh(row.energyKwh), revenue: roundMoney(row.revenue), refundAmount: roundMoney(row.refundAmount) }))
      .sort((a, b) => b.revenue - a.revenue),
    byArea: Object.values(byArea)
      .map((row) => ({ ...row, energyKwh: roundKwh(row.energyKwh), revenue: roundMoney(row.revenue) }))
      .sort((a, b) => b.revenue - a.revenue)
  };
}

function routeMatch(pathname, pattern) {
  const pathParts = pathname.split("/").filter(Boolean);
  const patternParts = pattern.split("/").filter(Boolean);
  if (pathParts.length !== patternParts.length) return null;
  const params = {};
  for (let i = 0; i < patternParts.length; i += 1) {
    if (patternParts[i].startsWith(":")) {
      params[patternParts[i].slice(1)] = decodeURIComponent(pathParts[i]);
    } else if (patternParts[i] !== pathParts[i]) {
      return null;
    }
  }
  return params;
}

async function handle(req, res) {
  if (req.method === "OPTIONS") return send(res, 204, {});
  const db = ensureDbShape(loadDb());
  const autoChanged = autoSettleDueSessions(db);
  const reservationChanged = expireOverdueReservations(db);
  const moveTimeoutChanged = enforcePostChargeMoveTimeouts(db);
  const offlineChanged = detectOfflinePiles(db);
  if (autoChanged || reservationChanged || moveTimeoutChanged || offlineChanged) saveDb(db);
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  try {
    if (req.method === "GET" && pathname === "/health") return send(res, 200, { ok: true, time: nowIso() });
    if (req.method === "GET" && pathname === "/api/summary") return send(res, 200, summary(db));
    if (req.method === "GET" && pathname === "/api/settings") return send(res, 200, db.settings);
    if (req.method === "GET" && pathname === "/api/alerts") return send(res, 200, db.alerts);
    if (req.method === "GET" && pathname === "/api/telemetry") {
      const pileId = url.searchParams.get("pileId");
      let telemetry = db.telemetry;
      if (pileId) telemetry = telemetry.filter((item) => item.pileId === pileId);
      return send(res, 200, telemetry.slice(0, 50));
    }
    if (req.method === "GET" && pathname === "/api/recommendations") {
      const user = requireUser(req, db);
      const from = {
        name: url.searchParams.get("fromName") || "校园当前位置",
        lat: Number(url.searchParams.get("lat") || 23.6648),
        lng: Number(url.searchParams.get("lng") || 116.6376)
      };
      const limit = Math.max(1, Math.min(10, Number(url.searchParams.get("limit") || 3)));
      return send(res, 200, recommendPiles(db, user, from).slice(0, limit));
    }
    if (req.method === "GET" && pathname === "/api/piles") {
      const status = url.searchParams.get("status");
      const area = url.searchParams.get("area");
      const user = requireUser(req, db);
      let piles = db.piles;
      if (status) piles = piles.filter((pile) => pile.status === status);
      if (area) piles = piles.filter((pile) => pile.area === area);
      return send(res, 200, piles.map((pile) => enrichPile(pile, db, user)));
    }
    if (req.method === "GET") {
      const params = routeMatch(pathname, "/api/piles/:pileId");
      if (params) {
        const user = requireUser(req, db);
        const pile = db.piles.find((item) => item.pileId === params.pileId);
        if (!pile) return send(res, 404, { error: "充电桩不存在" });
        return send(res, 200, {
          ...enrichPile(pile, db, user),
          reservations: db.reservations
            .filter((item) => item.pileId === pile.pileId && item.status === "active")
            .map((item) => enrichReservation(item, db)),
          telemetry: db.telemetry.filter((item) => item.pileId === pile.pileId).slice(0, 10),
          activeOrder: db.orders.find((order) => order.pileId === pile.pileId && order.status === "charging") || null
        });
      }
    }
    if (req.method === "GET") {
      const params = routeMatch(pathname, "/api/navigation/:pileId");
      if (params) {
        const pile = db.piles.find((item) => item.pileId === params.pileId);
        if (!pile) return send(res, 404, { error: "充电桩不存在" });
        const from = {
          name: url.searchParams.get("fromName") || "校园当前位置",
          lat: Number(url.searchParams.get("lat") || 23.6648),
          lng: Number(url.searchParams.get("lng") || 116.6376)
        };
        const route = campusRouteToPile(pile, from);
        addAudit(db, "system", "navigation.route", "pile", pile.pileId, `distance=${route.distanceMeters}m`);
        saveDb(db);
        return send(res, 200, route);
      }
    }
    if (req.method === "POST") {
      const params = routeMatch(pathname, "/api/piles/:pileId/favorite");
      if (params) {
        const user = requireUser(req, db);
        if (!user) return send(res, 401, { error: "请先登录后收藏设备" });
        const pile = db.piles.find((item) => item.pileId === params.pileId);
        if (!pile) return send(res, 404, { error: "充电桩不存在" });
        user.favoritePileIds = Array.isArray(user.favoritePileIds) ? user.favoritePileIds : [];
        const exists = user.favoritePileIds.includes(pile.pileId);
        user.favoritePileIds = exists
          ? user.favoritePileIds.filter((pileId) => pileId !== pile.pileId)
          : [...user.favoritePileIds, pile.pileId];
        const action = exists ? "取消收藏" : "收藏设备";
        addNotification(db, { userId: user.userId, type: "favorite", title: action, content: `${pile.name} 已${exists ? "从常用设备中移除" : "加入常用设备"}。` });
        addAudit(db, user.userId, exists ? "pile.unfavorite" : "pile.favorite", "pile", pile.pileId, action);
        saveDb(db);
        return send(res, 200, {
          isFavorite: !exists,
          favoritePileIds: user.favoritePileIds,
          user: publicUser(user),
          pile: enrichPile(pile, db, user)
        });
      }
    }
    if (req.method === "POST") {
      const params = routeMatch(pathname, "/api/piles/:pileId/availability-subscription");
      if (params) {
        const user = requireUser(req, db);
        if (!user) return send(res, 401, { error: "请先登录后订阅可用提醒" });
        const pile = db.piles.find((item) => item.pileId === params.pileId);
        if (!pile) return send(res, 404, { error: "充电桩不存在" });
        if (isPileAvailableForNotify(pile)) return send(res, 409, { error: "该设备当前已有可用接口，可直接预约或扫码使用" });
        db.availabilitySubscriptions = Array.isArray(db.availabilitySubscriptions) ? db.availabilitySubscriptions : [];
        let subscription = db.availabilitySubscriptions.find((item) => item.userId === user.userId && item.pileId === pile.pileId && item.status === "active");
        if (!subscription) {
          subscription = {
            subscriptionId: id("AS"),
            userId: user.userId,
            pileId: pile.pileId,
            status: "active",
            createdAt: nowIso(),
            notifiedAt: null,
            cancelledAt: null
          };
          db.availabilitySubscriptions.unshift(subscription);
          addNotification(db, { userId: user.userId, type: "availability", title: "可用提醒已订阅", content: `${pile.name} 有可用接口时将通知你。` });
          addAudit(db, user.userId, "availability.subscribe", "pile", pile.pileId, subscription.subscriptionId);
        }
        saveDb(db);
        return send(res, 201, { subscription, pile: enrichPile(pile, db, user) });
      }
    }
    if (req.method === "DELETE") {
      const params = routeMatch(pathname, "/api/piles/:pileId/availability-subscription");
      if (params) {
        const user = requireUser(req, db);
        if (!user) return send(res, 401, { error: "请先登录" });
        const pile = db.piles.find((item) => item.pileId === params.pileId);
        if (!pile) return send(res, 404, { error: "充电桩不存在" });
        const subscription = db.availabilitySubscriptions.find((item) => item.userId === user.userId && item.pileId === pile.pileId && item.status === "active");
        if (!subscription) return send(res, 404, { error: "没有有效的可用提醒订阅" });
        subscription.status = "cancelled";
        subscription.cancelledAt = nowIso();
        addAudit(db, user.userId, "availability.cancel", "pile", pile.pileId, subscription.subscriptionId);
        saveDb(db);
        return send(res, 200, { subscription, pile: enrichPile(pile, db, user) });
      }
    }
    if (req.method === "POST" && pathname === "/api/auth/register") {
      const body = await parseBody(req);
      if (!body.username || !body.password || !body.phone) return send(res, 400, { error: "用户名、密码、手机号必填" });
      if (db.users.some((user) => user.username === body.username || user.phone === body.phone)) {
        return send(res, 409, { error: "用户名或手机号已存在" });
      }
      const user = {
        userId: id("U"),
        username: body.username,
        passwordHash: hashPassword(body.password),
        phone: body.phone,
        nickname: body.nickname || body.username,
        description: body.description || "",
        role: "user",
        status: "active",
        creditScore: 100,
        walletBalance: 0,
        favoritePileIds: [],
        vehicles: [],
        chargingPresets: [],
        createdAt: nowIso()
      };
      db.users.push(user);
      addNotification(db, { userId: user.userId, type: "account", title: "欢迎使用韩师充电管理系统", content: "账号已创建，可开始预约和扫码充电。" });
      addAudit(db, user.userId, "auth.register", "user", user.userId, "用户注册");
      saveDb(db);
      return send(res, 201, { token: user.userId, user: publicUser(user) });
    }
    if (req.method === "POST" && pathname === "/api/auth/sms-code") {
      const body = await parseBody(req);
      const phone = String(body.phone || "").trim();
      if (!/^1\d{10}$/.test(phone)) return send(res, 400, { error: "手机号格式不正确" });
      const code = String(Math.floor(100000 + Math.random() * 900000));
      const record = {
        codeId: id("SMS"),
        phone,
        code,
        used: false,
        expiresAt: new Date(Date.now() + 5 * 60000).toISOString(),
        createdAt: nowIso()
      };
      db.smsCodes.unshift(record);
      db.smsCodes = db.smsCodes.slice(0, 100);
      addAudit(db, "system", "auth.smsCode", "phone", phone, "发送演示短信验证码");
      saveDb(db);
      return send(res, 201, { phone, expiresAt: record.expiresAt, demoCode: code });
    }
    if (req.method === "POST" && pathname === "/api/auth/phone-login") {
      const body = await parseBody(req);
      const phone = String(body.phone || "").trim();
      const code = String(body.code || "").trim();
      const record = db.smsCodes.find((item) => item.phone === phone && item.code === code && !item.used);
      if (!record || new Date(record.expiresAt).getTime() < Date.now()) return send(res, 401, { error: "验证码无效或已过期" });
      record.used = true;
      record.usedAt = nowIso();
      const created = createCampusUser(db, { phone, nickname: body.nickname, provider: "phone" });
      if (created.error) return send(res, created.status || 400, { error: created.error });
      if (created.user.status !== "active") return send(res, 403, { error: "账号已被限制" });
      addAudit(db, created.user.userId, "auth.phoneLogin", "user", created.user.userId, "手机号验证码登录");
      saveDb(db);
      return send(res, 200, { token: created.user.userId, user: publicUser(created.user) });
    }
    if (req.method === "POST" && pathname === "/api/auth/campus-sso") {
      const body = await parseBody(req);
      if (body.campusToken !== "HSTU-DEMO") return send(res, 401, { error: "智慧韩园认证票据无效，演示票据为 HSTU-DEMO" });
      const created = createCampusUser(db, {
        phone: body.phone,
        nickname: body.nickname || body.realName,
        username: body.campusId ? `hstu_${body.campusId}` : undefined,
        campusId: body.campusId || "",
        provider: "campus_sso",
        description: body.campusId ? `智慧韩园统一认证：${body.campusId}` : "智慧韩园统一认证用户"
      });
      if (created.error) return send(res, created.status || 400, { error: created.error });
      if (created.user.status !== "active") return send(res, 403, { error: "账号已被限制" });
      addAudit(db, created.user.userId, "auth.campusSso", "user", created.user.userId, "智慧韩园统一认证登录");
      saveDb(db);
      return send(res, 200, { token: created.user.userId, user: publicUser(created.user) });
    }
    if (req.method === "POST" && pathname === "/api/auth/login") {
      const body = await parseBody(req);
      const account = body.account || body.username || body.phone;
      const user = db.users.find((item) => item.username === account || item.phone === account);
      if (!user || user.passwordHash !== hashPassword(body.password || "")) return send(res, 401, { error: "账号或密码错误" });
      if (user.status !== "active") return send(res, 403, { error: "账号已被限制" });
      addAudit(db, user.userId, "auth.login", "user", user.userId, "登录系统");
      saveDb(db);
      return send(res, 200, { token: user.userId, user: publicUser(user) });
    }
    if (req.method === "GET" && pathname === "/api/me") {
      const user = requireUser(req, db);
      if (!user) return send(res, 401, { error: "请先登录" });
      return send(res, 200, publicUser(user));
    }
    if (req.method === "PATCH" && pathname === "/api/me") {
      const user = requireUser(req, db);
      if (!user) return send(res, 401, { error: "请先登录" });
      const body = await parseBody(req);
      Object.assign(user, {
        nickname: body.nickname ?? user.nickname,
        phone: body.phone ?? user.phone,
        description: body.description ?? user.description
      });
      const newPassword = body.newPassword || body.password || "";
      if (newPassword) {
        if (!body.oldPassword || user.passwordHash !== hashPassword(body.oldPassword)) {
          return send(res, 403, { error: "原密码不正确" });
        }
        if (String(newPassword).length < 6) return send(res, 400, { error: "新密码至少需要6位" });
        if (body.confirmPassword !== undefined && body.confirmPassword !== newPassword) {
          return send(res, 400, { error: "两次输入的新密码不一致" });
        }
        user.passwordHash = hashPassword(newPassword);
        addAudit(db, user.userId, "user.changePassword", "user", user.userId, "用户修改登录密码");
      }
      addAudit(db, user.userId, "user.updateProfile", "user", user.userId, "修改个人信息");
      saveDb(db);
      return send(res, 200, publicUser(user));
    }
    if (req.method === "GET" && pathname === "/api/me/vehicles") {
      const user = requireUser(req, db);
      if (!user) return send(res, 401, { error: "请先登录" });
      return send(res, 200, user.vehicles || []);
    }
    if (req.method === "POST" && pathname === "/api/me/vehicles") {
      const user = requireUser(req, db);
      if (!user) return send(res, 401, { error: "请先登录" });
      const body = await parseBody(req);
      const vehicle = normalizeVehicle(body, { vehicleId: id("V"), createdAt: nowIso() });
      if (vehicle.error) return send(res, vehicle.status || 400, { error: vehicle.error });
      user.vehicles = Array.isArray(user.vehicles) ? user.vehicles : [];
      if (vehicle.isDefault || user.vehicles.length === 0) {
        setDefaultVehicle(user, vehicle.vehicleId);
        vehicle.isDefault = true;
      }
      user.vehicles.push(vehicle);
      addNotification(db, { userId: user.userId, type: "vehicle", title: "车辆档案已添加", content: `${vehicle.name} 已保存，电池容量 ${vehicle.batteryKwh} kWh。` });
      addAudit(db, user.userId, "vehicle.create", "vehicle", vehicle.vehicleId, vehicle.name);
      saveDb(db);
      return send(res, 201, publicUser(user));
    }
    if (req.method === "PATCH") {
      const params = routeMatch(pathname, "/api/me/vehicles/:vehicleId");
      if (params) {
        const user = requireUser(req, db);
        if (!user) return send(res, 401, { error: "请先登录" });
        user.vehicles = Array.isArray(user.vehicles) ? user.vehicles : [];
        const index = user.vehicles.findIndex((item) => item.vehicleId === params.vehicleId);
        if (index < 0) return send(res, 404, { error: "车辆档案不存在" });
        const body = await parseBody(req);
        const vehicle = normalizeVehicle(body, user.vehicles[index]);
        if (vehicle.error) return send(res, vehicle.status || 400, { error: vehicle.error });
        if (vehicle.isDefault) setDefaultVehicle(user, vehicle.vehicleId);
        user.vehicles[index] = vehicle;
        addAudit(db, user.userId, "vehicle.update", "vehicle", vehicle.vehicleId, vehicle.name);
        saveDb(db);
        return send(res, 200, publicUser(user));
      }
    }
    if (req.method === "DELETE") {
      const params = routeMatch(pathname, "/api/me/vehicles/:vehicleId");
      if (params) {
        const user = requireUser(req, db);
        if (!user) return send(res, 401, { error: "请先登录" });
        user.vehicles = Array.isArray(user.vehicles) ? user.vehicles : [];
        const removed = user.vehicles.find((item) => item.vehicleId === params.vehicleId);
        if (!removed) return send(res, 404, { error: "车辆档案不存在" });
        const wasDefault = removed.isDefault;
        user.vehicles = user.vehicles.filter((item) => item.vehicleId !== params.vehicleId);
        if (wasDefault && user.vehicles[0]) user.vehicles[0].isDefault = true;
        addAudit(db, user.userId, "vehicle.delete", "vehicle", params.vehicleId, removed.name);
        saveDb(db);
        return send(res, 200, publicUser(user));
      }
    }
    if (req.method === "GET" && pathname === "/api/me/charging-presets") {
      const user = requireUser(req, db);
      if (!user) return send(res, 401, { error: "请先登录" });
      return send(res, 200, user.chargingPresets || []);
    }
    if (req.method === "POST" && pathname === "/api/me/charging-presets") {
      const user = requireUser(req, db);
      if (!user) return send(res, 401, { error: "请先登录" });
      const body = await parseBody(req);
      const preset = normalizeChargingPreset(body, { presetId: id("CP"), createdAt: nowIso() });
      if (preset.error) return send(res, preset.status || 400, { error: preset.error });
      user.chargingPresets = Array.isArray(user.chargingPresets) ? user.chargingPresets : [];
      if (preset.isDefault || user.chargingPresets.length === 0) {
        setDefaultChargingPreset(user, preset.presetId);
        preset.isDefault = true;
      }
      user.chargingPresets.push(preset);
      addNotification(db, { userId: user.userId, type: "preset", title: "充电方案已保存", content: `${preset.name} 已加入常用充电方案。` });
      addAudit(db, user.userId, "preset.create", "chargingPreset", preset.presetId, preset.name);
      saveDb(db);
      return send(res, 201, publicUser(user));
    }
    if (req.method === "PATCH") {
      const params = routeMatch(pathname, "/api/me/charging-presets/:presetId");
      if (params) {
        const user = requireUser(req, db);
        if (!user) return send(res, 401, { error: "请先登录" });
        user.chargingPresets = Array.isArray(user.chargingPresets) ? user.chargingPresets : [];
        const index = user.chargingPresets.findIndex((item) => item.presetId === params.presetId);
        if (index < 0) return send(res, 404, { error: "充电方案不存在" });
        const body = await parseBody(req);
        const preset = normalizeChargingPreset(body, user.chargingPresets[index]);
        if (preset.error) return send(res, preset.status || 400, { error: preset.error });
        if (preset.isDefault) setDefaultChargingPreset(user, preset.presetId);
        user.chargingPresets[index] = preset;
        addAudit(db, user.userId, "preset.update", "chargingPreset", preset.presetId, preset.name);
        saveDb(db);
        return send(res, 200, publicUser(user));
      }
    }
    if (req.method === "DELETE") {
      const params = routeMatch(pathname, "/api/me/charging-presets/:presetId");
      if (params) {
        const user = requireUser(req, db);
        if (!user) return send(res, 401, { error: "请先登录" });
        user.chargingPresets = Array.isArray(user.chargingPresets) ? user.chargingPresets : [];
        const removed = user.chargingPresets.find((item) => item.presetId === params.presetId);
        if (!removed) return send(res, 404, { error: "充电方案不存在" });
        const wasDefault = removed.isDefault;
        user.chargingPresets = user.chargingPresets.filter((item) => item.presetId !== params.presetId);
        if (wasDefault && user.chargingPresets[0]) user.chargingPresets[0].isDefault = true;
        addAudit(db, user.userId, "preset.delete", "chargingPreset", params.presetId, removed.name);
        saveDb(db);
        return send(res, 200, publicUser(user));
      }
    }
    if (req.method === "GET" && pathname === "/api/notifications") {
      const user = requireUser(req, db);
      if (!user) return send(res, 401, { error: "请先登录" });
      return send(res, 200, db.notifications.filter((item) => item.userId === user.userId || item.userId === "*"));
    }
    if (req.method === "POST" && pathname === "/api/notifications/read") {
      const user = requireUser(req, db);
      if (!user) return send(res, 401, { error: "请先登录" });
      const body = await parseBody(req);
      for (const notification of db.notifications) {
        if ((notification.userId === user.userId || notification.userId === "*") && (!body.notificationId || notification.notificationId === body.notificationId)) {
          notification.read = true;
          notification.readAt = nowIso();
        }
      }
      saveDb(db);
      return send(res, 200, db.notifications.filter((item) => item.userId === user.userId || item.userId === "*"));
    }
    if (req.method === "GET" && pathname === "/api/credit-records") {
      const user = requireUser(req, db);
      if (!user) return send(res, 401, { error: "请先登录" });
      const records = user.role === "admin" ? db.creditRecords : db.creditRecords.filter((item) => item.userId === user.userId);
      return send(res, 200, records);
    }
    if (req.method === "GET" && pathname === "/api/wallet") {
      const user = requireUser(req, db);
      if (!user) return send(res, 401, { error: "请先登录" });
      const transactions = db.transactions.filter((item) => item.userId === user.userId);
      const pendingOrders = db.orders.filter((order) => order.userId === user.userId && order.status === "completed" && order.paymentStatus === "pending");
      return send(res, 200, {
        balance: user.walletBalance,
        pendingAmount: pendingOrders.reduce((sum, order) => sum + Number(order.amount || 0), 0),
        pendingOrders: pendingOrders.map((order) => enrichOrder(order, db)),
        transactions
      });
    }
    if (req.method === "POST" && pathname === "/api/wallet/topup") {
      const user = requireUser(req, db);
      if (!user) return send(res, 401, { error: "请先登录" });
      const body = await parseBody(req);
      const amount = Number(body.amount || 0);
      if (!Number.isFinite(amount) || amount <= 0) return send(res, 400, { error: "充值金额必须大于0" });
      user.walletBalance = Number((user.walletBalance + amount).toFixed(2));
      const transaction = addTransaction(db, {
        userId: user.userId,
        orderId: null,
        type: "topup",
        amount,
        balanceAfter: user.walletBalance,
        note: body.note || "校园钱包充值"
      });
      addNotification(db, { userId: user.userId, type: "wallet", title: "钱包充值成功", content: `本次充值 ${amount.toFixed(2)} 元，当前余额 ${user.walletBalance.toFixed(2)} 元。` });
      addAudit(db, user.userId, "wallet.topup", "transaction", transaction.transactionId, `充值 ${amount.toFixed(2)} 元`);
      saveDb(db);
      return send(res, 201, { balance: user.walletBalance, transaction });
    }
    if (req.method === "GET" && pathname === "/api/orders") {
      const user = requireUser(req, db);
      if (!user) return send(res, 401, { error: "请先登录" });
      const orders = user.role === "admin" ? db.orders : db.orders.filter((order) => order.userId === user.userId);
      return send(res, 200, orders.map((order) => enrichOrder(order, db)));
    }
    if (req.method === "GET") {
      const params = routeMatch(pathname, "/api/orders/:orderId/receipt");
      if (params) {
        const user = requireUser(req, db);
        if (!user) return send(res, 401, { error: "请先登录" });
        const order = db.orders.find((item) => item.orderId === params.orderId);
        if (!order) return send(res, 404, { error: "订单不存在" });
        if (order.userId !== user.userId && user.role !== "admin") return send(res, 403, { error: "无权查看该订单凭证" });
        if (order.status !== "completed") return send(res, 409, { error: "订单完成后才能生成凭证" });
        addAudit(db, user.userId, "order.receipt", "order", order.orderId, "查看电子凭证");
        saveDb(db);
        return send(res, 200, buildOrderReceipt(order, db));
      }
    }
    if (req.method === "POST") {
      const params = routeMatch(pathname, "/api/orders/:orderId/pay");
      if (params) {
        const user = requireUser(req, db);
        if (!user) return send(res, 401, { error: "请先登录" });
        const order = db.orders.find((item) => item.orderId === params.orderId);
        if (!order) return send(res, 404, { error: "订单不存在" });
        const paid = payPendingOrder(db, order, user);
        if (paid.error) return send(res, paid.status || 400, { error: paid.error });
        saveDb(db);
        return send(res, 200, enrichOrder(order, db));
      }
    }
    if (req.method === "POST") {
      const params = routeMatch(pathname, "/api/orders/:orderId/move-confirm");
      if (params) {
        const user = requireUser(req, db);
        if (!user) return send(res, 401, { error: "请先登录" });
        const order = db.orders.find((item) => item.orderId === params.orderId);
        const confirmed = confirmOrderMoved(db, order, user);
        if (confirmed.error) return send(res, confirmed.status || 400, { error: confirmed.error });
        saveDb(db);
        return send(res, 200, enrichOrder(order, db));
      }
    }
    if (req.method === "POST") {
      const params = routeMatch(pathname, "/api/orders/:orderId/appeal");
      if (params) {
        const user = requireUser(req, db);
        if (!user) return send(res, 401, { error: "请先登录" });
        const body = await parseBody(req);
        const order = db.orders.find((item) => item.orderId === params.orderId);
        const appealed = submitOrderAppeal(db, order, user, body);
        if (appealed.error) return send(res, appealed.status || 400, { error: appealed.error });
        saveDb(db);
        return send(res, 201, enrichOrder(order, db));
      }
    }
    if (req.method === "PATCH") {
      const params = routeMatch(pathname, "/api/admin/orders/:orderId");
      if (params) {
        const admin = requireAdmin(req, db);
        if (!admin) return send(res, 403, { error: "需要管理员权限" });
        const body = await parseBody(req);
        const order = db.orders.find((item) => item.orderId === params.orderId);
        const handled = handleOrderIssue(db, order, admin, body);
        if (handled.error) return send(res, handled.status || 400, { error: handled.error });
        saveDb(db);
        return send(res, 200, enrichOrder(order, db));
      }
    }
    if (req.method === "GET" && pathname === "/api/reviews") {
      const user = requireUser(req, db);
      if (!user) return send(res, 401, { error: "请先登录" });
      const reviews = user.role === "admin" ? db.reviews : db.reviews.filter((item) => item.userId === user.userId);
      return send(res, 200, reviews.map((review) => ({
        ...review,
        user: publicUser(db.users.find((item) => item.userId === review.userId)),
        pile: db.piles.find((item) => item.pileId === review.pileId) || null
      })));
    }
    if (req.method === "POST") {
      const params = routeMatch(pathname, "/api/orders/:orderId/review");
      if (params) {
        const user = requireUser(req, db);
        if (!user) return send(res, 401, { error: "请先登录" });
        const order = db.orders.find((item) => item.orderId === params.orderId);
        if (!order) return send(res, 404, { error: "订单不存在" });
        if (order.userId !== user.userId) return send(res, 403, { error: "无权评价该订单" });
        if (order.status !== "completed" || order.paymentStatus !== "paid") return send(res, 409, { error: "订单完成并支付后才能评价" });
        if (db.reviews.some((item) => item.orderId === order.orderId)) return send(res, 409, { error: "该订单已评价" });
        const body = await parseBody(req);
        const rating = Number(body.rating || 0);
        if (!Number.isFinite(rating) || rating < 1 || rating > 5) return send(res, 400, { error: "评分必须为1-5分" });
        const tags = Array.isArray(body.tags)
          ? body.tags
          : String(body.tags || "").split(/[,，\s]+/).map((item) => item.trim()).filter(Boolean);
        const review = {
          reviewId: id("RV"),
          orderId: order.orderId,
          userId: user.userId,
          pileId: order.pileId,
          rating,
          content: body.content || "",
          tags,
          createdAt: nowIso()
        };
        db.reviews.push(review);
        addNotification(db, { userId: user.userId, type: "review", title: "评价已提交", content: `订单 ${order.orderId} 已完成 ${rating} 星评价。` });
        addAudit(db, user.userId, "order.review", "review", review.reviewId, `订单 ${order.orderId} 评分 ${rating}`);
        saveDb(db);
        return send(res, 201, review);
      }
    }
    if (req.method === "GET" && pathname === "/api/charging/sessions") {
      const user = requireUser(req, db);
      if (!user) return send(res, 401, { error: "请先登录" });
      const sessions = db.orders.filter((order) => order.status === "charging" && (user.role === "admin" || order.userId === user.userId));
      return send(res, 200, sessions.map((order) => enrichOrder(order, db)));
    }
    if (req.method === "GET" && pathname === "/api/reservations") {
      const user = requireUser(req, db);
      if (!user) return send(res, 401, { error: "请先登录" });
      const reservations = user.role === "admin" ? db.reservations : db.reservations.filter((item) => item.userId === user.userId);
      return send(res, 200, reservations.map((item) => enrichReservation(item, db)));
    }
    if (req.method === "GET" && pathname === "/api/transactions") {
      const user = requireUser(req, db);
      if (!user) return send(res, 401, { error: "请先登录" });
      const transactions = user.role === "admin" ? db.transactions : db.transactions.filter((item) => item.userId === user.userId);
      return send(res, 200, transactions);
    }
    if (req.method === "POST" && pathname === "/api/iot/telemetry") {
      const body = await parseBody(req);
      const pile = db.piles.find((item) => item.pileId === body.pileId);
      if (!pile) return send(res, 404, { error: "充电桩不存在" });
      const telemetry = recordTelemetry(db, pile, body);
      if (telemetry.temperature >= 55) {
        const alert = {
          alertId: id("AL"),
          level: "critical",
          title: `${pile.name} 温度异常`,
          content: `设备温度 ${telemetry.temperature}°C，请立即巡检。`,
          pileId: pile.pileId,
          telemetryId: telemetry.telemetryId,
          createdAt: nowIso()
        };
        db.alerts.unshift(alert);
        db.alerts = db.alerts.slice(0, 100);
        const activeOrder = db.orders.find((order) => order.pileId === pile.pileId && order.status === "charging");
        if (activeOrder) {
          const settled = settleChargingOrder(db, activeOrder, { userId: "system" }, "safety_temperature", { allowPendingPayment: true });
          if (!settled.error) {
            pile.status = "fault";
            pile.availableConnectors = 0;
            const maintenance = {
              maintenanceId: id("M"),
              pileId: pile.pileId,
              type: "safety-stop",
              content: `温度 ${telemetry.temperature}°C 触发安全停机，订单 ${activeOrder.orderId} 已自动结算。`,
              operatorId: "system",
              orderId: activeOrder.orderId,
              telemetryId: telemetry.telemetryId,
              alertId: alert.alertId,
              createdAt: nowIso()
            };
            db.maintenanceLogs.push(maintenance);
            alert.orderId = activeOrder.orderId;
            alert.maintenanceId = maintenance.maintenanceId;
            activeOrder.safetyAlertId = alert.alertId;
            activeOrder.safetyTelemetryId = telemetry.telemetryId;
            activeOrder.safetyMaintenanceId = maintenance.maintenanceId;
            addNotification(db, { userId: activeOrder.userId, type: "charging", title: "充电已安全停机", content: `设备温度 ${telemetry.temperature}°C，系统已自动断电并结算订单 ${activeOrder.orderId}。` });
            addNotification(db, { userId: "*", type: "alert", title: `${pile.name} 已进入故障保护`, content: `高温遥测触发安全停机，维护单 ${maintenance.maintenanceId} 已生成。` });
            addAudit(db, "system", "pile.safetyFault", "pile", pile.pileId, `temperature=${telemetry.temperature},order=${activeOrder.orderId}`);
          }
        }
      }
      if (telemetry.temperature < 55) notifyAvailabilitySubscribers(db, pile, "system", "设备遥测恢复可用");
      saveDb(db);
      return send(res, 201, telemetry);
    }
    if (req.method === "POST" && pathname === "/api/reservations") {
      const user = requireUser(req, db);
      if (!user) return send(res, 401, { error: "请先登录后预约" });
      if (user.creditScore < Number(db.settings.reservationCreditThreshold || 70)) return send(res, 403, { error: "信用分过低，暂不能预约" });
      const body = await parseBody(req);
      const pile = db.piles.find((item) => item.pileId === body.pileId);
      if (!pile) return send(res, 404, { error: "充电桩不存在" });
      if (pile.status === "fault") return send(res, 409, { error: "故障设备不可预约" });
      const activeByUser = db.reservations.filter((item) => item.userId === user.userId && item.status === "active").length;
      const maxActive = Math.max(1, Number(db.settings.maxActiveReservationsPerUser || 2));
      if (activeByUser >= maxActive) return send(res, 409, { error: `当前最多保留 ${maxActive} 个有效预约` });
      const activeQueue = db.reservations.filter((item) => item.pileId === pile.pileId && item.status === "active").length;
      const maxQueue = Math.max(1, Number(db.settings.maxQueueLengthPerPile || 5));
      if (activeQueue >= maxQueue) return send(res, 409, { error: `该设备预约队列已满，最多 ${maxQueue} 人` });
      const reservation = {
        reservationId: id("R"),
        userId: user.userId,
        pileId: pile.pileId,
        reservationTime: body.reservationTime || nowIso(),
        status: "active"
      };
      pile.queueLength += 1;
      if (pile.status === "available") pile.status = "reserved";
      db.reservations.push(reservation);
      notifyReadyReservation(db, pile, user.userId);
      addNotification(db, { userId: user.userId, type: "reservation", title: "预约成功", content: `已预约 ${pile.name}，当前排队 ${pile.queueLength} 人。` });
      addAudit(db, user.userId, "reservation.create", "reservation", reservation.reservationId, `预约 ${pile.pileId}`);
      saveDb(db);
      return send(res, 201, reservation);
    }
    if (req.method === "DELETE") {
      const params = routeMatch(pathname, "/api/reservations/:reservationId");
      if (params) {
        const user = requireUser(req, db);
        if (!user) return send(res, 401, { error: "请先登录" });
        const reservation = db.reservations.find((item) => item.reservationId === params.reservationId);
        if (!reservation) return send(res, 404, { error: "预约不存在" });
        if (reservation.userId !== user.userId && user.role !== "admin") return send(res, 403, { error: "无权取消该预约" });
        reservation.status = "cancelled";
        const pile = db.piles.find((item) => item.pileId === reservation.pileId);
        if (pile) {
          pile.queueLength = Math.max(0, pile.queueLength - 1);
          if (pile.queueLength === 0 && pile.status === "reserved") pile.status = "available";
          notifyReadyReservation(db, pile, user.userId);
        }
        addNotification(db, { userId: reservation.userId, type: "reservation", title: "预约已取消", content: `${pile?.name || reservation.pileId} 的预约已取消。` });
        addAudit(db, user.userId, "reservation.cancel", "reservation", reservation.reservationId, `取消预约 ${reservation.pileId}`);
        saveDb(db);
        return send(res, 200, reservation);
      }
    }
    if (req.method === "POST" && pathname === "/api/charging/estimate") {
      const user = requireUser(req, db);
      if (!user) return send(res, 401, { error: "请先登录后预估费用" });
      const body = await parseBody(req);
      const { submittedCode, pileCode, pile } = resolveChargingPile(db, body);
      if (!pile) return send(res, 404, { error: "充电桩不存在" });
      if (pile.status === "fault") return send(res, 409, { error: "故障设备不可启用" });
      if (Number(pile.availableConnectors || 0) <= 0) return send(res, 409, { error: "该设备暂无可用接口" });
      const connectorNo = nextAvailableConnectorNo(db, pile);
      if (!connectorNo) return send(res, 409, { error: "该设备接口均被占用" });
      const mode = ["time", "energy", "full"].includes(body.mode) ? body.mode : "time";
      const vehicleContext = resolveChargeVehicle(user, body);
      const plan = estimateChargingPlan(mode, vehicleContext.body, pile, db.settings);
      const preauthAmount = Number(body.preauthAmount || Math.min(Math.max(plan.estimatedAmount, db.settings.minCharge || 0.5), db.settings.defaultPreauthAmount || 5));
      const load = campusLoadSnapshot(db, pile);
      return send(res, 200, {
        pileId: pile.pileId,
        pileName: pile.name,
        pileStatus: pile.status,
        resolvedCode: pileCode,
        scanSource: submittedCode ? "qr_or_manual" : "select",
        mode,
        vehicle: vehicleContext.vehicle || null,
        ...plan,
        preauthAmount,
        load,
        walletBalance: user.walletBalance,
        canStart: user.walletBalance >= preauthAmount && load.canStart
      });
    }
    if (req.method === "POST" && pathname === "/api/charging/start") {
      const user = requireUser(req, db);
      if (!user) return send(res, 401, { error: "请先登录后扫码启用" });
      const body = await parseBody(req);
      const { submittedCode, pile } = resolveChargingPile(db, body);
      if (!pile) return send(res, 404, { error: "充电桩不存在" });
      if (pile.status === "fault") return send(res, 409, { error: "故障设备不可启用" });
      if (Number(pile.availableConnectors || 0) <= 0) return send(res, 409, { error: "该设备暂无可用接口" });
      const connectorNo = nextAvailableConnectorNo(db, pile);
      if (!connectorNo) return send(res, 409, { error: "该设备接口均被占用" });
      const mode = ["time", "energy", "full"].includes(body.mode) ? body.mode : "time";
      const vehicleContext = resolveChargeVehicle(user, body);
      const plan = estimateChargingPlan(mode, vehicleContext.body, pile, db.settings);
      const preauthAmount = Number(body.preauthAmount || Math.min(Math.max(plan.estimatedAmount, db.settings.minCharge || 0.5), db.settings.defaultPreauthAmount || 5));
      const load = campusLoadSnapshot(db, pile);
      if (!load.canStart) return send(res, 409, { error: `校园当前负载 ${load.activeLoadKw.toFixed(2)} kW，启动后预计 ${load.projectedLoadKw.toFixed(2)} kW，超过上限 ${load.maxCampusLoadKw.toFixed(2)} kW` });
      if (user.walletBalance < preauthAmount) return send(res, 402, { error: `钱包余额不足，至少需要预授权 ${preauthAmount} 元` });
      if (db.orders.some((order) => order.userId === user.userId && order.status === "charging")) {
        return send(res, 409, { error: "已有进行中的充电订单" });
      }
      const order = {
        orderId: id("O"),
        userId: user.userId,
        pileId: pile.pileId,
        connectorNo,
        vehicleId: vehicleContext.vehicle?.vehicleId || null,
        vehicleName: vehicleContext.vehicle?.name || "",
        mode,
        status: "charging",
        startTime: nowIso(),
        endTime: null,
        durationMinutes: 0,
        energyKwh: 0,
        amount: 0,
        paymentStatus: "authorized",
        paymentMethod: "wallet",
        preauthAmount,
        targetMinutes: plan.targetMinutes,
        targetKwh: plan.targetKwh,
        targetPercent: plan.targetPercent,
        batteryKwh: plan.batteryKwh,
        estimatedMinutes: plan.estimatedMinutes,
        estimatedEnergyKwh: plan.estimatedEnergyKwh,
        estimatedAmount: plan.estimatedAmount,
        loadSnapshot: load,
        pricingSnapshot: plan.pricingSnapshot,
        scanSource: submittedCode ? "qr_or_manual" : "select",
        createdAt: nowIso()
      };
      addTransaction(db, {
        userId: user.userId,
        orderId: order.orderId,
        type: "preauth",
        amount: 0,
        balanceAfter: user.walletBalance,
        note: `预授权 ${preauthAmount} 元，等待最终结算`
      });
      pile.status = "occupied";
      pile.availableConnectors = Math.max(0, pile.availableConnectors - 1);
      db.orders.push(order);
      completeReservationForCharging(db, user, pile, order);
      addNotification(db, { userId: user.userId, type: "charging", title: "充电已启动", content: `${pile.name} ${connectorNo}号接口已开始供电，预计 ${order.estimatedMinutes} 分钟、${order.estimatedEnergyKwh.toFixed(2)} kWh。` });
      addAudit(db, user.userId, "charging.start", "order", order.orderId, `启动 ${pile.pileId}#${connectorNo}，模式=${mode}，预计=${order.estimatedAmount.toFixed(2)} 元，负载=${load.projectedLoadKw.toFixed(2)}/${load.maxCampusLoadKw.toFixed(2)} kW`);
      saveDb(db);
      return send(res, 201, enrichOrder(order, db));
    }
    if (req.method === "POST" && pathname === "/api/charging/stop") {
      const user = requireUser(req, db);
      if (!user) return send(res, 401, { error: "请先登录" });
      const body = await parseBody(req);
      const order = db.orders.find((item) => item.orderId === body.orderId);
      if (!order) return send(res, 404, { error: "订单不存在" });
      if (order.userId !== user.userId && user.role !== "admin") return send(res, 403, { error: "无权结束该订单" });
      if (order.status !== "charging") return send(res, 409, { error: "订单不是充电中状态" });
      const settled = settleChargingOrder(db, order, user, body.reason || "user_stop");
      if (settled.error) return send(res, settled.status || 400, { error: settled.error });
      saveDb(db);
      return send(res, 200, enrichOrder(order, db));
    }
    if (req.method === "POST") {
      const params = routeMatch(pathname, "/api/admin/charging/:orderId/emergency-stop");
      if (params) {
        const admin = requireAdmin(req, db);
        if (!admin) return send(res, 403, { error: "需要管理员权限" });
        const order = db.orders.find((item) => item.orderId === params.orderId);
        if (!order) return send(res, 404, { error: "订单不存在" });
        if (order.status !== "charging") return send(res, 409, { error: "订单不是充电中状态" });
        const settled = settleChargingOrder(db, order, admin, "emergency_stop", { allowPendingPayment: true });
        if (settled.error) return send(res, settled.status || 400, { error: settled.error });
        addNotification(db, { userId: order.userId, type: "charging", title: "管理员已紧急停止充电", content: `订单 ${order.orderId} 因安全或运维原因已停止。` });
        saveDb(db);
        return send(res, 200, enrichOrder(order, db));
      }
    }
    if (req.method === "GET" && pathname === "/api/tickets") {
      const user = requireUser(req, db);
      if (!user) return send(res, 401, { error: "请先登录" });
      const tickets = user.role === "admin" ? db.tickets : db.tickets.filter((ticket) => ticket.userId === user.userId);
      return send(res, 200, tickets);
    }
    if (req.method === "POST" && pathname === "/api/tickets") {
      const user = requireUser(req, db);
      if (!user) return send(res, 401, { error: "请先登录" });
      const body = await parseBody(req);
      const pile = db.piles.find((item) => item.pileId === body.pileId);
      if (!pile) return send(res, 404, { error: "充电桩不存在" });
      const ticket = {
        ticketId: id("T"),
        userId: user.userId,
        pileId: pile.pileId,
        type: body.type || "fault",
        content: body.content || "",
        evidenceUrl: body.evidenceUrl || "",
        status: "pending",
        result: "",
        reviewStatus: "pending",
        reviewNote: "",
        createdAt: nowIso()
      };
      db.tickets.push(ticket);
      addNotification(db, { userId: user.userId, type: "ticket", title: "工单已提交", content: `工单 ${ticket.ticketId} 已进入待处理队列。` });
      addAudit(db, user.userId, "ticket.create", "ticket", ticket.ticketId, `${ticket.type}:${ticket.pileId}`);
      saveDb(db);
      return send(res, 201, ticket);
    }
    if (req.method === "GET" && pathname === "/api/admin/users") {
      if (!requireAdmin(req, db)) return send(res, 403, { error: "需要管理员权限" });
      return send(res, 200, db.users.map(publicUser));
    }
    if (req.method === "GET" && pathname === "/api/admin/export.csv") {
      if (!requireAdmin(req, db)) return send(res, 403, { error: "需要管理员权限" });
      const type = url.searchParams.get("type") || "orders";
      const rowsByType = {
        orders: db.orders,
        users: db.users.map(publicUser),
        piles: db.piles,
        tickets: db.tickets,
        transactions: db.transactions,
        reservations: db.reservations.map((item) => enrichReservation(item, db)),
        telemetry: db.telemetry,
        maintenance: db.maintenanceLogs,
        reviews: db.reviews,
        notifications: db.notifications,
        creditRecords: db.creditRecords,
        auditLogs: db.auditLogs
      };
      const rows = rowsByType[type];
      if (!rows) return send(res, 400, { error: "不支持的导出类型" });
      return sendText(res, 200, toCsv(rows), "text/csv; charset=utf-8");
    }
    if (req.method === "GET" && pathname === "/api/admin/stats") {
      if (!requireAdmin(req, db)) return send(res, 403, { error: "需要管理员权限" });
      const byArea = db.piles.reduce((map, pile) => {
        map[pile.area] ||= { area: pile.area, total: 0, available: 0, occupied: 0, fault: 0, offline: 0 };
        map[pile.area].total += 1;
        if (map[pile.area][pile.status] !== undefined) map[pile.area][pile.status] += 1;
        return map;
      }, {});
      const revenueByPile = db.orders
        .filter((order) => order.status === "completed" && order.paymentStatus === "paid")
        .reduce((map, order) => {
          map[order.pileId] ||= { pileId: order.pileId, sessions: 0, energyKwh: 0, amount: 0 };
          map[order.pileId].sessions += 1;
          map[order.pileId].energyKwh += Number(order.energyKwh || 0);
          map[order.pileId].amount += Number(order.amount || 0);
          return map;
        }, {});
      const reviewByPile = db.piles
        .map((pile) => ({ pileId: pile.pileId, name: pile.name, area: pile.area, ...reviewSummaryForPile(db, pile.pileId) }))
        .filter((item) => item.count > 0)
        .sort((a, b) => Number(a.avgRating || 0) - Number(b.avgRating || 0));
      return send(res, 200, { summary: summary(db), byArea: Object.values(byArea), revenueByPile: Object.values(revenueByPile), reviewByPile });
    }
    if (req.method === "GET" && pathname === "/api/admin/reports") {
      if (!requireAdmin(req, db)) return send(res, 403, { error: "需要管理员权限" });
      return send(res, 200, buildAdminReport(db, url.searchParams.get("range") || "week"));
    }
    if (req.method === "POST" && pathname === "/api/admin/simulate-heartbeat") {
      if (!requireAdmin(req, db)) return send(res, 403, { error: "需要管理员权限" });
      const body = await parseBody(req);
      const targetPiles = body.pileId ? db.piles.filter((pile) => pile.pileId === body.pileId) : db.piles;
      const telemetry = targetPiles.map((pile) => recordTelemetry(db, pile, { status: body.status || pile.status }));
      saveDb(db);
      return send(res, 201, telemetry);
    }
    if (req.method === "GET" && pathname === "/api/admin/maintenance") {
      if (!requireAdmin(req, db)) return send(res, 403, { error: "需要管理员权限" });
      return send(res, 200, db.maintenanceLogs);
    }
    if (req.method === "POST" && pathname === "/api/admin/maintenance") {
      const admin = requireAdmin(req, db);
      if (!admin) return send(res, 403, { error: "需要管理员权限" });
      const body = await parseBody(req);
      const pile = db.piles.find((item) => item.pileId === body.pileId);
      if (!pile) return send(res, 404, { error: "充电桩不存在" });
      const record = {
        maintenanceId: id("M"),
        pileId: pile.pileId,
        type: body.type || "inspection",
        content: body.content || "例行巡检",
        operatorId: admin.userId,
        createdAt: nowIso()
      };
      const statusSync = applyMaintenanceStatus(db, pile, body.nextStatus, admin, record);
      if (statusSync?.error) return send(res, statusSync.status || 400, { error: statusSync.error });
      db.maintenanceLogs.push(record);
      addAudit(db, admin.userId, "maintenance.create", "maintenance", record.maintenanceId, `${pile.pileId}:${record.type}`);
      saveDb(db);
      return send(res, 201, record);
    }
    if (req.method === "POST" && pathname === "/api/admin/alerts") {
      if (!requireAdmin(req, db)) return send(res, 403, { error: "需要管理员权限" });
      const body = await parseBody(req);
      const alert = {
        alertId: id("AL"),
        level: body.level || "warning",
        title: body.title || "设备告警",
        content: body.content || "",
        createdAt: nowIso()
      };
      db.alerts.unshift(alert);
      addNotification(db, { userId: "*", type: "alert", title: alert.title, content: alert.content });
      addAudit(db, requireAdmin(req, db).userId, "alert.publish", "alert", alert.alertId, alert.title);
      saveDb(db);
      return send(res, 201, alert);
    }
    if (req.method === "PATCH" && pathname === "/api/admin/settings") {
      if (!requireAdmin(req, db)) return send(res, 403, { error: "需要管理员权限" });
      const body = await parseBody(req);
      for (const key of ["pricePerKwh", "serviceFee", "minCharge", "defaultPreauthAmount", "reservationCreditThreshold", "reservationHoldMinutes", "reservationNoShowCreditDelta", "postChargeMoveGraceMinutes", "postChargeOverstayCreditDelta", "maxCampusLoadKw", "maxActiveReservationsPerUser", "maxQueueLengthPerPile", "offlineThresholdMinutes"]) {
        if (body[key] !== undefined) db.settings[key] = Number(body[key]);
      }
      if (body.campusName) db.settings.campusName = body.campusName;
      addAudit(db, requireAdmin(req, db).userId, "settings.update", "settings", "pricing", "更新计费与预约规则");
      saveDb(db);
      return send(res, 200, db.settings);
    }
    if (req.method === "GET" && pathname === "/api/admin/audit-logs") {
      if (!requireAdmin(req, db)) return send(res, 403, { error: "需要管理员权限" });
      return send(res, 200, db.auditLogs);
    }
    if (req.method === "GET" && pathname === "/api/admin/credit-records") {
      if (!requireAdmin(req, db)) return send(res, 403, { error: "需要管理员权限" });
      return send(res, 200, db.creditRecords.map((record) => ({
        ...record,
        user: publicUser(db.users.find((user) => user.userId === record.userId))
      })));
    }
    if (req.method === "PATCH") {
      const params = routeMatch(pathname, "/api/admin/users/:userId");
      if (params) {
        const admin = requireAdmin(req, db);
        if (!admin) return send(res, 403, { error: "需要管理员权限" });
        const body = await parseBody(req);
        const target = db.users.find((user) => user.userId === params.userId);
        if (!target) return send(res, 404, { error: "用户不存在" });
        if (target.status === "deleted") return send(res, 409, { error: "账号已销号" });
        if (target.role === "admin" && body.status !== undefined && body.status !== "active") return send(res, 409, { error: "管理员账号不能封禁" });
        Object.assign(target, {
          status: body.status ?? target.status,
          creditScore: body.creditScore ?? target.creditScore
        });
        addNotification(db, { userId: target.userId, type: "account", title: "账号状态变更", content: `账号状态已更新为 ${target.status}。` });
        addAudit(db, admin.userId, "admin.user.update", "user", target.userId, `status=${target.status}, credit=${target.creditScore}`);
        saveDb(db);
        return send(res, 200, publicUser(target));
      }
    }
    if (req.method === "DELETE") {
      const params = routeMatch(pathname, "/api/admin/users/:userId");
      if (params) {
        const admin = requireAdmin(req, db);
        if (!admin) return send(res, 403, { error: "需要管理员权限" });
        if (admin.userId === params.userId) return send(res, 409, { error: "不能销号当前管理员账号" });
        const target = db.users.find((user) => user.userId === params.userId);
        if (!target) return send(res, 404, { error: "用户不存在" });
        if (target.role === "admin") return send(res, 409, { error: "管理员账号不能销号" });
        if (target.status === "deleted") return send(res, 409, { error: "账号已销号" });
        const hasChargingOrder = db.orders.some((order) => order.userId === target.userId && order.status === "charging");
        if (hasChargingOrder) return send(res, 409, { error: "用户存在进行中的充电订单，不能销号" });
        const cancelledReservations = cancelActiveReservationsForUser(db, target.userId, admin.userId, "管理员销号自动取消预约");
        target.status = "deleted";
        target.deletedAt = nowIso();
        target.deletedBy = admin.userId;
        addNotification(db, { userId: target.userId, type: "account", title: "账号已销号", content: "管理员已销号该账号，历史订单和流水仅保留用于审计追溯。" });
        addAudit(db, admin.userId, "admin.user.delete", "user", target.userId, `soft delete, cancelledReservations=${cancelledReservations}`);
        saveDb(db);
        return send(res, 200, { ...publicUser(target), cancelledReservations });
      }
    }
    if (req.method === "POST" && pathname === "/api/admin/piles") {
      const admin = requireAdmin(req, db);
      if (!admin) return send(res, 403, { error: "需要管理员权限" });
      const body = await parseBody(req);
      const pileId = body.pileId || id("HS");
      if (db.piles.some((item) => item.pileId === pileId)) return send(res, 409, { error: "充电桩编号已存在" });
      let pile;
      try {
        pile = pickPileFields(body, {
          pileId,
          name: body.name || "新充电桩",
          area: body.area || "未分区",
          location: body.location || "",
          lat: 0,
          lng: 0,
          status: body.status || "available",
          queueLength: 0,
          powerKw: 3.5,
          pricePerKwh: 1.2,
          connectors: Number(body.connectors || 2),
          availableConnectors: body.availableConnectors === undefined ? Number(body.connectors || 2) : Number(body.availableConnectors),
          lastHeartbeat: body.lastHeartbeat || nowIso()
        });
      } catch (error) {
        return send(res, 400, { error: error.message });
      }
      db.piles.push(pile);
      addAudit(db, admin.userId, "admin.pile.create", "pile", pile.pileId, pile.name);
      saveDb(db);
      return send(res, 201, pile);
    }
    if (req.method === "PATCH") {
      const params = routeMatch(pathname, "/api/admin/piles/:pileId");
      if (params) {
        const admin = requireAdmin(req, db);
        if (!admin) return send(res, 403, { error: "需要管理员权限" });
        const body = await parseBody(req);
        const pile = db.piles.find((item) => item.pileId === params.pileId);
        if (!pile) return send(res, 404, { error: "充电桩不存在" });
        const before = { ...pile };
        let next;
        try {
          next = pickPileFields(body, pile);
        } catch (error) {
          return send(res, 400, { error: error.message });
        }
        Object.assign(pile, next, { lastHeartbeat: body.lastHeartbeat || nowIso() });
        notifyReadyReservation(db, pile, admin.userId);
        notifyAvailabilitySubscribers(db, pile, admin.userId, "管理员更新设备可用状态");
        const changedFields = [...pileEditableFields].filter((field) => body[field] !== undefined && before[field] !== pile[field]);
        addAudit(db, admin.userId, "admin.pile.update", "pile", pile.pileId, changedFields.length ? `fields=${changedFields.join(",")}` : `status=${pile.status}`);
        saveDb(db);
        return send(res, 200, pile);
      }
    }
    if (req.method === "DELETE") {
      const params = routeMatch(pathname, "/api/admin/piles/:pileId");
      if (params) {
        const admin = requireAdmin(req, db);
        if (!admin) return send(res, 403, { error: "需要管理员权限" });
        const index = db.piles.findIndex((item) => item.pileId === params.pileId);
        if (index === -1) return send(res, 404, { error: "充电桩不存在" });
        const pile = db.piles[index];
        const hasChargingOrder = db.orders.some((order) => order.pileId === pile.pileId && order.status === "charging");
        if (hasChargingOrder) return send(res, 409, { error: "设备正在充电中，不能删除" });
        const hasActiveReservation = db.reservations.some((reservation) => reservation.pileId === pile.pileId && reservation.status === "active");
        if (hasActiveReservation) return send(res, 409, { error: "设备存在有效预约，不能删除" });
        db.piles.splice(index, 1);
        addNotification(db, { userId: "*", type: "maintenance", title: `${pile.name} 已下架`, content: `设备 ${pile.pileId} 已从校园充电地图中移除。` });
        addAudit(db, admin.userId, "admin.pile.delete", "pile", pile.pileId, pile.name);
        saveDb(db);
        return send(res, 200, { ok: true, pileId: pile.pileId });
      }
    }
    if (req.method === "PATCH") {
      const params = routeMatch(pathname, "/api/admin/tickets/:ticketId");
      if (params) {
        const admin = requireAdmin(req, db);
        if (!admin) return send(res, 403, { error: "需要管理员权限" });
        const body = await parseBody(req);
        const ticket = db.tickets.find((item) => item.ticketId === params.ticketId);
        if (!ticket) return send(res, 404, { error: "工单不存在" });
        ticket.status = body.status || "processed";
        ticket.result = body.result || "管理员已处理";
        ticket.reviewStatus = body.reviewStatus || (ticket.status === "processed" ? "verified" : "pending");
        ticket.reviewNote = body.reviewNote || ticket.reviewNote || ticket.result;
        ticket.processedBy = admin.userId;
        ticket.processedAt = nowIso();
        const linkedPile = db.piles.find((item) => item.pileId === ticket.pileId);
        if (ticket.type === "fault" && ticket.reviewStatus === "verified" && linkedPile) {
          const previousStatus = linkedPile.status;
          linkedPile.status = "fault";
          linkedPile.availableConnectors = 0;
          const maintenance = {
            maintenanceId: id("M"),
            pileId: linkedPile.pileId,
            type: "fault-ticket",
            content: `工单 ${ticket.ticketId} 已核实：${ticket.result}`,
            operatorId: admin.userId,
            ticketId: ticket.ticketId,
            previousStatus,
            createdAt: nowIso()
          };
          const alert = {
            alertId: id("AL"),
            level: "critical",
            title: `${linkedPile.name} 故障工单已核实`,
            content: `工单 ${ticket.ticketId} 已确认设备故障，系统已将设备标记为故障并生成维护台账。`,
            ticketId: ticket.ticketId,
            pileId: linkedPile.pileId,
            createdAt: nowIso()
          };
          db.maintenanceLogs.push(maintenance);
          db.alerts.unshift(alert);
          db.alerts = db.alerts.slice(0, 100);
          ticket.linkedMaintenanceId = maintenance.maintenanceId;
          ticket.linkedAlertId = alert.alertId;
          ticket.pileStatusAfter = linkedPile.status;
          addNotification(db, { userId: "*", type: "maintenance", title: `${linkedPile.name} 已标记故障`, content: `故障工单 ${ticket.ticketId} 已核实，设备暂不可预约或启动充电。` });
          addAudit(db, admin.userId, "ticket.fault.confirm", "pile", linkedPile.pileId, `ticket=${ticket.ticketId},previous=${previousStatus}`);
        }
        const penaltyUserId = body.penaltyUserId || (ticket.type === "occupation" ? ticket.userId : null);
        if (penaltyUserId && Number(body.creditDelta || 0) !== 0) {
          const creditRecord = applyCreditChange(db, penaltyUserId, Number(body.creditDelta), body.creditReason || ticket.result, admin.userId, ticket.ticketId);
          if (creditRecord) {
            addNotification(db, {
              userId: penaltyUserId,
              type: "credit",
              title: "信用分变更",
              content: `${creditRecord.reason}，信用分变化 ${creditRecord.delta}，当前 ${creditRecord.scoreAfter} 分。`
            });
          }
        }
        addNotification(db, { userId: ticket.userId, type: "ticket", title: "工单已处理", content: `工单 ${ticket.ticketId}：${ticket.result}` });
        addAudit(db, admin.userId, "ticket.process", "ticket", ticket.ticketId, ticket.result);
        saveDb(db);
        return send(res, 200, ticket);
      }
    }
    return send(res, 404, { error: "接口不存在" });
  } catch (error) {
    return send(res, 500, { error: error.message || "服务器错误" });
  }
}

http.createServer(handle).listen(PORT, () => {
  console.log(`ChargeOps API running at http://localhost:${PORT}`);
});
