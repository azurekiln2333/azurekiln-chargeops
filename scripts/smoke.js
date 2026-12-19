const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const port = process.env.SMOKE_PORT || "3103";
const webPort = process.env.SMOKE_WEB_PORT || "5176";
const apiBase = `http://127.0.0.1:${port}`;
const webBase = `http://127.0.0.1:${webPort}`;
const dbPath = path.join(root, "server", "data.json");

function start(command, args, env) {
  return spawn(command, args, {
    cwd: root,
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"]
  });
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function request(pathname, options = {}) {
  const res = await fetch(`${apiBase}${pathname}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers || {})
    }
  });
  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("json") ? await res.json() : await res.text();
  if (!res.ok) {
    throw new Error(`${pathname} ${res.status}: ${typeof data === "string" ? data : data.error}`);
  }
  return data;
}

async function main() {
  if (fs.existsSync(dbPath)) fs.rmSync(dbPath);
  const server = start("node", ["server/server.js"], { PORT: port });
  const web = start("node", ["web/static-server.js"], { WEB_PORT: webPort });

  let serverLog = "";
  let webLog = "";
  server.stdout.on("data", (chunk) => { serverLog += chunk; });
  server.stderr.on("data", (chunk) => { serverLog += chunk; });
  web.stdout.on("data", (chunk) => { webLog += chunk; });
  web.stderr.on("data", (chunk) => { webLog += chunk; });

  try {
    await wait(800);
    await request("/health");

    const student = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ account: "student", password: "123456" })
    });
    const admin = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ account: "admin", password: "admin123" })
    });
    if (!student.user.favoritePileIds?.includes("HS-NE-001")) {
      throw new Error("student seed user did not expose favorite piles");
    }
    const initialFavoritePile = await request("/api/piles/HS-NE-001", { token: student.token });
    if (!initialFavoritePile.isFavorite || initialFavoritePile.favoriteCount < 1) {
      throw new Error("favorite pile detail did not mark current user's favorite");
    }
    const unfavorite = await request("/api/piles/HS-NE-001/favorite", {
      method: "POST",
      token: student.token,
      body: JSON.stringify({})
    });
    if (unfavorite.isFavorite || unfavorite.user.favoritePileIds.includes("HS-NE-001")) {
      throw new Error("favorite toggle did not remove pile from user favorites");
    }
    const favoriteAgain = await request("/api/piles/HS-NE-001/favorite", {
      method: "POST",
      token: student.token,
      body: JSON.stringify({})
    });
    if (!favoriteAgain.isFavorite || !favoriteAgain.user.favoritePileIds.includes("HS-NE-001")) {
      throw new Error("favorite toggle did not add pile back to user favorites");
    }
    const favoriteList = await request("/api/piles", { token: student.token });
    if (!favoriteList.some((item) => item.pileId === "HS-NE-001" && item.isFavorite && item.favoriteCount >= 1)) {
      throw new Error("favorite state was not reflected in pile list");
    }
    const smsCode = await request("/api/auth/sms-code", {
      method: "POST",
      body: JSON.stringify({ phone: "13800138018" })
    });
    if (!smsCode.demoCode) throw new Error("sms code endpoint did not return demo code");
    const phoneUser = await request("/api/auth/phone-login", {
      method: "POST",
      body: JSON.stringify({ phone: "13800138018", code: smsCode.demoCode, nickname: "手机号快捷用户" })
    });
    if (!phoneUser.token || phoneUser.user.phone !== "13800138018") {
      throw new Error("phone login did not create/login user");
    }
    const ssoUser = await request("/api/auth/campus-sso", {
      method: "POST",
      body: JSON.stringify({ campusId: "20260001", phone: "13800138019", nickname: "智慧韩园用户", campusToken: "HSTU-DEMO" })
    });
    if (!ssoUser.token || ssoUser.user.campusId !== "20260001" || ssoUser.user.authProvider !== "campus_sso") {
      throw new Error("campus SSO login did not create/login user");
    }
    const passwordUser = await request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username: "change_pw", phone: "13800138029", password: "123456", nickname: "改密测试用户" })
    });
    let wrongPasswordRejected = false;
    try {
      await request("/api/me", {
        method: "PATCH",
        token: passwordUser.token,
        body: JSON.stringify({ oldPassword: "bad-old-password", newPassword: "654321", confirmPassword: "654321" })
      });
    } catch (error) {
      wrongPasswordRejected = true;
    }
    if (!wrongPasswordRejected) throw new Error("password change accepted a wrong old password");
    const updatedProfile = await request("/api/me", {
      method: "PATCH",
      token: passwordUser.token,
      body: JSON.stringify({ nickname: "改密后用户", oldPassword: "123456", newPassword: "654321", confirmPassword: "654321" })
    });
    if (updatedProfile.nickname !== "改密后用户") throw new Error("profile update did not preserve non-password fields");
    let oldPasswordRejected = false;
    try {
      await request("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ account: "change_pw", password: "123456" })
      });
    } catch (error) {
      oldPasswordRejected = true;
    }
    if (!oldPasswordRejected) throw new Error("old password still worked after password change");
    const newPasswordLogin = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ account: "change_pw", password: "654321" })
    });
    if (newPasswordLogin.user.userId !== passwordUser.user.userId) throw new Error("new password login failed after password change");

    let vehicleProfile = await request("/api/me/vehicles", {
      method: "POST",
      token: passwordUser.token,
      body: JSON.stringify({ name: "测试电动车", plateNo: "TEST-01", batteryKwh: 2.4, isDefault: true })
    });
    if (!vehicleProfile.vehicles?.some((item) => item.name === "测试电动车" && item.isDefault && item.batteryKwh === 2.4)) {
      throw new Error("vehicle profile was not saved as default");
    }
    const vehicleId = vehicleProfile.vehicles.find((item) => item.name === "测试电动车").vehicleId;
    vehicleProfile = await request("/api/me/vehicles", {
      method: "POST",
      token: passwordUser.token,
      body: JSON.stringify({ name: "备用电动车", plateNo: "TEST-02", batteryKwh: 1.6, isDefault: false })
    });
    const spareVehicle = vehicleProfile.vehicles.find((item) => item.name === "备用电动车");
    if (!spareVehicle || spareVehicle.isDefault) throw new Error("non-default vehicle was not saved correctly");
    vehicleProfile = await request(`/api/me/vehicles/${spareVehicle.vehicleId}`, {
      method: "PATCH",
      token: passwordUser.token,
      body: JSON.stringify({ isDefault: true })
    });
    if (!vehicleProfile.vehicles.find((item) => item.vehicleId === spareVehicle.vehicleId)?.isDefault || vehicleProfile.vehicles.find((item) => item.vehicleId === vehicleId)?.isDefault) {
      throw new Error("vehicle default switch failed");
    }
    vehicleProfile = await request(`/api/me/vehicles/${spareVehicle.vehicleId}`, {
      method: "DELETE",
      token: passwordUser.token,
      body: JSON.stringify({})
    });
    if (vehicleProfile.vehicles.some((item) => item.vehicleId === spareVehicle.vehicleId) || !vehicleProfile.vehicles.find((item) => item.vehicleId === vehicleId)?.isDefault) {
      throw new Error("vehicle deletion did not restore a remaining default");
    }
    let presetProfile = await request("/api/me/charging-presets", {
      method: "POST",
      token: passwordUser.token,
      body: JSON.stringify({ name: "晚间补能", mode: "full", targetPercent: 80, preauthAmount: 4, isDefault: true })
    });
    if (!presetProfile.chargingPresets?.some((item) => item.name === "晚间补能" && item.isDefault && item.mode === "full" && item.targetPercent === 80)) {
      throw new Error("charging preset was not saved as default");
    }
    const presetId = presetProfile.chargingPresets.find((item) => item.name === "晚间补能").presetId;
    presetProfile = await request("/api/me/charging-presets", {
      method: "POST",
      token: passwordUser.token,
      body: JSON.stringify({ name: "午休快充", mode: "time", targetMinutes: 30, isDefault: false })
    });
    const sparePreset = presetProfile.chargingPresets.find((item) => item.name === "午休快充");
    if (!sparePreset || sparePreset.isDefault || sparePreset.targetMinutes !== 30) throw new Error("non-default charging preset was not saved correctly");
    presetProfile = await request(`/api/me/charging-presets/${sparePreset.presetId}`, {
      method: "PATCH",
      token: passwordUser.token,
      body: JSON.stringify({ isDefault: true })
    });
    if (!presetProfile.chargingPresets.find((item) => item.presetId === sparePreset.presetId)?.isDefault || presetProfile.chargingPresets.find((item) => item.presetId === presetId)?.isDefault) {
      throw new Error("charging preset default switch failed");
    }
    presetProfile = await request(`/api/me/charging-presets/${sparePreset.presetId}`, {
      method: "DELETE",
      token: passwordUser.token,
      body: JSON.stringify({})
    });
    if (presetProfile.chargingPresets.some((item) => item.presetId === sparePreset.presetId) || !presetProfile.chargingPresets.find((item) => item.presetId === presetId)?.isDefault) {
      throw new Error("charging preset deletion did not restore a remaining default");
    }
    await request("/api/wallet/topup", {
      method: "POST",
      token: passwordUser.token,
      body: JSON.stringify({ amount: 10, note: "车辆档案充电测试充值" })
    });
    const vehicleEstimate = await request("/api/charging/estimate", {
      method: "POST",
      token: passwordUser.token,
      body: JSON.stringify({ pileId: "HS-LIB-002", mode: "full", targetPercent: 50, vehicleId })
    });
    if (vehicleEstimate.vehicle?.vehicleId !== vehicleId || vehicleEstimate.batteryKwh !== 2.4 || vehicleEstimate.estimatedEnergyKwh !== 1.2) {
      throw new Error("vehicle-backed estimate did not use the saved battery capacity");
    }
    const preset = presetProfile.chargingPresets.find((item) => item.presetId === presetId);
    const presetEstimate = await request("/api/charging/estimate", {
      method: "POST",
      token: passwordUser.token,
      body: JSON.stringify({ pileId: "HS-LIB-002", vehicleId, mode: preset.mode, targetPercent: preset.targetPercent, preauthAmount: preset.preauthAmount })
    });
    if (presetEstimate.targetPercent !== 80 || presetEstimate.estimatedEnergyKwh !== 1.92 || presetEstimate.preauthAmount !== 4) {
      throw new Error("charging preset values were not usable for vehicle-backed estimates");
    }
    const vehicleOrder = await request("/api/charging/start", {
      method: "POST",
      token: passwordUser.token,
      body: JSON.stringify({ pileId: "HS-LIB-002", mode: "full", targetPercent: 50, vehicleId })
    });
    if (vehicleOrder.vehicleId !== vehicleId || vehicleOrder.vehicleName !== "测试电动车" || vehicleOrder.batteryKwh !== 2.4 || vehicleOrder.estimatedEnergyKwh !== 1.2) {
      throw new Error("vehicle-backed order did not persist vehicle context");
    }
    await request(`/api/admin/charging/${vehicleOrder.orderId}/emergency-stop`, {
      method: "POST",
      token: admin.token,
      body: JSON.stringify({})
    });

    const route = await request("/api/navigation/HS-NE-001?lat=23.6648&lng=116.6376&fromName=校门");
    if (route.destination.pileId !== "HS-NE-001" || route.distanceMeters <= 0 || !route.steps.length) {
      throw new Error("navigation route estimate failed");
    }
    const recommendations = await request("/api/recommendations?lat=23.6648&lng=116.6376&limit=3", { token: student.token });
    if (recommendations.length !== 3 || recommendations[0].recommendation.rank !== 1 || recommendations[0].recommendation.distanceMeters <= 0) {
      throw new Error("recommendations endpoint did not return ranked nearby piles");
    }
    if (!recommendations.some((item) => item.pileId === "HS-NE-001" && item.recommendation.reasons.includes("常用设备"))) {
      throw new Error("recommendations did not include favorite-pile reason for logged-in user");
    }
    for (let index = 1; index < recommendations.length; index += 1) {
      if (recommendations[index - 1].recommendation.score < recommendations[index].recommendation.score) {
        throw new Error("recommendations were not sorted by score");
      }
    }

    const tempPile = await request("/api/admin/piles", {
      method: "POST",
      token: admin.token,
      body: JSON.stringify({
        pileId: "HS-TEST-999",
        name: "测试临时充电桩",
        area: "测试区",
        location: "自动化测试点",
        lat: 23.6629,
        lng: 116.6381,
        connectors: 3,
        availableConnectors: 3,
        powerKw: 4.2,
        pricePerKwh: 1.35
      })
    });
    if (tempPile.pileId !== "HS-TEST-999" || tempPile.connectors !== 3) {
      throw new Error("admin pile create failed");
    }
    const updatedTempPile = await request("/api/admin/piles/HS-TEST-999", {
      method: "PATCH",
      token: admin.token,
      body: JSON.stringify({ pricePerKwh: 1.5, connectors: 4, availableConnectors: 2, queueLength: 1, status: "available" })
    });
    if (updatedTempPile.pricePerKwh !== 1.5 || updatedTempPile.connectors !== 4 || updatedTempPile.availableConnectors !== 2) {
      throw new Error("admin pile update failed");
    }
    const fetchedTempPile = await request("/api/piles/HS-TEST-999");
    if (fetchedTempPile.queueLength !== 1 || fetchedTempPile.status !== "available") {
      throw new Error("updated pile was not visible in public detail");
    }
    const faultTicket = await request("/api/tickets", {
      method: "POST",
      token: student.token,
      body: JSON.stringify({
        pileId: "HS-TEST-999",
        type: "fault",
        content: "测试设备无法启动，屏幕提示故障",
        evidenceUrl: "https://example.com/evidence/fault-999.jpg"
      })
    });
    const processedFaultTicket = await request(`/api/admin/tickets/${faultTicket.ticketId}`, {
      method: "PATCH",
      token: admin.token,
      body: JSON.stringify({
        status: "processed",
        result: "设备故障已核实，暂停使用并派单维修",
        reviewStatus: "verified",
        reviewNote: "故障证据有效，已联动设备状态"
      })
    });
    if (!processedFaultTicket.linkedMaintenanceId || !processedFaultTicket.linkedAlertId || processedFaultTicket.pileStatusAfter !== "fault") {
      throw new Error("fault ticket did not link maintenance, alert, and pile status");
    }
    const faultedTempPile = await request("/api/piles/HS-TEST-999");
    if (faultedTempPile.status !== "fault" || faultedTempPile.availableConnectors !== 0) {
      throw new Error("verified fault ticket did not mark pile as fault");
    }
    const availabilitySubscription = await request("/api/piles/HS-TEST-999/availability-subscription", {
      method: "POST",
      token: student.token,
      body: JSON.stringify({})
    });
    if (availabilitySubscription.subscription.status !== "active" || !availabilitySubscription.pile.isAvailabilitySubscribed) {
      throw new Error("availability subscription was not created for unavailable pile");
    }
    const faultMaintenance = await request("/api/admin/maintenance", { token: admin.token });
    if (!faultMaintenance.some((item) => item.maintenanceId === processedFaultTicket.linkedMaintenanceId && item.ticketId === faultTicket.ticketId && item.type === "fault-ticket")) {
      throw new Error("fault ticket did not create maintenance log");
    }
    const faultAlerts = await request("/api/alerts");
    if (!faultAlerts.some((item) => item.alertId === processedFaultTicket.linkedAlertId && item.ticketId === faultTicket.ticketId)) {
      throw new Error("fault ticket did not publish linked alert");
    }
    const repairedMaintenance = await request("/api/admin/maintenance", {
      method: "POST",
      token: admin.token,
      body: JSON.stringify({
        pileId: "HS-TEST-999",
        type: "repair",
        content: "维修完成，已更换控制板并恢复上线",
        nextStatus: "available"
      })
    });
    if (repairedMaintenance.previousStatus !== "fault" || repairedMaintenance.nextStatus !== "available" || repairedMaintenance.availableConnectorsAfter !== 4) {
      throw new Error("maintenance repair did not record status and connector recovery");
    }
    const repairedTempPile = await request("/api/piles/HS-TEST-999");
    if (repairedTempPile.status !== "available" || repairedTempPile.availableConnectors !== repairedTempPile.connectors || repairedTempPile.lastMaintenanceId !== repairedMaintenance.maintenanceId) {
      throw new Error("maintenance repair did not restore pile availability");
    }
    const repairedTempPileForStudent = await request("/api/piles/HS-TEST-999", { token: student.token });
    if (repairedTempPileForStudent.isAvailabilitySubscribed) {
      throw new Error("availability subscription did not close after notification");
    }
    const availabilityNotifications = await request("/api/notifications", { token: student.token });
    if (!availabilityNotifications.some((item) => item.type === "availability" && item.title === "关注设备已有可用接口" && item.content.includes("测试临时充电桩"))) {
      throw new Error("availability subscription did not notify user when pile recovered");
    }
    const repairedAlerts = await request("/api/alerts");
    if (!repairedAlerts.some((item) => item.maintenanceId === repairedMaintenance.maintenanceId && item.level === "info")) {
      throw new Error("maintenance repair did not publish recovery alert");
    }
    await request("/api/admin/piles/HS-TEST-999", { method: "DELETE", token: admin.token });
    const pilesAfterDelete = await request("/api/piles");
    if (pilesAfterDelete.some((item) => item.pileId === "HS-TEST-999")) {
      throw new Error("admin pile delete failed");
    }

    await request("/api/admin/piles", {
      method: "POST",
      token: admin.token,
      body: JSON.stringify({
        pileId: "HS-SAFE-998",
        name: "高温安全测试桩",
        area: "测试区",
        location: "自动化安全测试点",
        lat: 23.6628,
        lng: 116.6382,
        connectors: 1,
        availableConnectors: 1,
        powerKw: 3.5,
        pricePerKwh: 1.2
      })
    });
    const safetyUser = await request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username: "safety_user", phone: "13800138031", password: "123456", nickname: "安全停机测试用户" })
    });
    await request("/api/wallet/topup", {
      method: "POST",
      token: safetyUser.token,
      body: JSON.stringify({ amount: 10, note: "高温安全停机测试充值" })
    });
    const safetyOrder = await request("/api/charging/start", {
      method: "POST",
      token: safetyUser.token,
      body: JSON.stringify({ pileId: "HS-SAFE-998", mode: "energy", targetKwh: 0.5, batteryKwh: 1.2 })
    });
    const safetyTelemetry = await request("/api/iot/telemetry", {
      method: "POST",
      body: JSON.stringify({ pileId: "HS-SAFE-998", status: "occupied", powerKw: 3.4, temperature: 61 })
    });
    if (!safetyTelemetry.telemetryId) throw new Error("safety telemetry report failed");
    const safetyOrders = await request("/api/orders", { token: safetyUser.token });
    const safetyStopped = safetyOrders.find((item) => item.orderId === safetyOrder.orderId);
    if (safetyStopped?.status !== "completed" || safetyStopped?.stopReason !== "safety_temperature" || !safetyStopped?.safetyAlertId || !safetyStopped?.safetyMaintenanceId) {
      throw new Error("high temperature telemetry did not safety-stop charging order");
    }
    const safetyPile = await request("/api/piles/HS-SAFE-998");
    if (safetyPile.status !== "fault" || safetyPile.availableConnectors !== 0) {
      throw new Error("high temperature safety stop did not put pile into fault protection");
    }
    const safetyMaintenance = await request("/api/admin/maintenance", { token: admin.token });
    if (!safetyMaintenance.some((item) => item.maintenanceId === safetyStopped.safetyMaintenanceId && item.orderId === safetyOrder.orderId && item.type === "safety-stop")) {
      throw new Error("high temperature safety stop did not create maintenance log");
    }
    const safetyAlerts = await request("/api/alerts");
    if (!safetyAlerts.some((item) => item.alertId === safetyStopped.safetyAlertId && item.orderId === safetyOrder.orderId)) {
      throw new Error("high temperature safety stop did not publish linked alert");
    }
    const safetyReceipt = await request(`/api/orders/${safetyOrder.orderId}/receipt`, { token: safetyUser.token });
    if (safetyReceipt.safety?.alertId !== safetyStopped.safetyAlertId || safetyReceipt.safety?.maintenanceId !== safetyStopped.safetyMaintenanceId) {
      throw new Error("safety stop receipt did not expose linked safety records");
    }
    await request("/api/admin/piles/HS-SAFE-998", { method: "DELETE", token: admin.token });

    const deleteMe = await request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username: "delete_me", phone: "13800138028", password: "123456", nickname: "销号测试用户" })
    });
    const deleteMeReservation = await request("/api/reservations", {
      method: "POST",
      token: deleteMe.token,
      body: JSON.stringify({ pileId: "HS-NE-001" })
    });
    const deletedUser = await request(`/api/admin/users/${deleteMe.user.userId}`, {
      method: "DELETE",
      token: admin.token
    });
    if (deletedUser.status !== "deleted" || deletedUser.cancelledReservations !== 1) {
      throw new Error("admin user delete did not soft-delete account and cancel active reservation");
    }
    const adminReservationsAfterDelete = await request("/api/reservations", { token: admin.token });
    if (!adminReservationsAfterDelete.some((item) => item.reservationId === deleteMeReservation.reservationId && item.status === "cancelled")) {
      throw new Error("user delete did not cancel active reservation");
    }
    const pileAfterUserDelete = await request("/api/piles/HS-NE-001");
    if (pileAfterUserDelete.queueLength !== 0 || pileAfterUserDelete.status !== "available") {
      throw new Error("user delete did not release reservation queue");
    }
    const usersAfterDelete = await request("/api/admin/users", { token: admin.token });
    if (!usersAfterDelete.some((item) => item.userId === deleteMe.user.userId && item.status === "deleted")) {
      throw new Error("admin users did not expose deleted account state");
    }
    let deletedLoginRejected = false;
    try {
      await request("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ account: "delete_me", password: "123456" })
      });
    } catch (error) {
      deletedLoginRejected = true;
    }
    if (!deletedLoginRejected) throw new Error("deleted account was still able to login");

    const ticket = await request("/api/tickets", {
      method: "POST",
      token: student.token,
      body: JSON.stringify({
        pileId: "HS-NE-001",
        type: "occupation",
        content: "占位车辆长时间未充电",
        evidenceUrl: "https://example.com/evidence/occupation-001.jpg"
      })
    });
    if (ticket.evidenceUrl !== "https://example.com/evidence/occupation-001.jpg" || ticket.reviewStatus !== "pending") {
      throw new Error("ticket evidence/review fields were not initialized");
    }

    const processedTicket = await request(`/api/admin/tickets/${ticket.ticketId}`, {
      method: "PATCH",
      token: admin.token,
      body: JSON.stringify({
        status: "processed",
        result: "违规占位已核实",
        reviewStatus: "verified",
        reviewNote: "图片证据清晰，现场情况属实",
        penaltyUserId: student.user.userId,
        creditDelta: -10,
        creditReason: "违规占位已核实"
      })
    });
    if (processedTicket.reviewStatus !== "verified" || processedTicket.reviewNote !== "图片证据清晰，现场情况属实" || !processedTicket.processedAt) {
      throw new Error("ticket review metadata was not recorded");
    }

    const studentTickets = await request("/api/tickets", { token: student.token });
    if (!studentTickets.some((item) => item.ticketId === ticket.ticketId && item.evidenceUrl === ticket.evidenceUrl && item.reviewStatus === "verified")) {
      throw new Error("student ticket list did not expose evidence and review status");
    }

    const creditRecords = await request("/api/credit-records", { token: student.token });
    if (!creditRecords.some((item) => item.ticketId === ticket.ticketId && item.delta === -10)) {
      throw new Error("credit penalty was not recorded");
    }

    const notifications = await request("/api/notifications", { token: student.token });
    if (!notifications.some((item) => item.type === "credit")) throw new Error("credit notification missing");
    await request("/api/notifications/read", { method: "POST", token: student.token, body: JSON.stringify({}) });

    const scanUser = await request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username: "scan_user", phone: "13800138030", password: "123456", nickname: "扫码测试用户" })
    });
    await request("/api/wallet/topup", {
      method: "POST",
      token: scanUser.token,
      body: JSON.stringify({ amount: 10, note: "扫码启动测试充值" })
    });
    const scanEstimate = await request("/api/charging/estimate", {
      method: "POST",
      token: scanUser.token,
      body: JSON.stringify({
        scanCode: "https://charge.hstc.edu.cn/pile?pileId=HS-NE-001",
        mode: "energy",
        targetKwh: 0.4,
        batteryKwh: 1.2
      })
    });
    if (scanEstimate.pileId !== "HS-NE-001" || scanEstimate.scanSource !== "qr_or_manual" || !scanEstimate.canStart || scanEstimate.estimatedAmount <= 0) {
      throw new Error("QR/manual charge estimate did not resolve pile and pricing correctly");
    }
    const scanOrder = await request("/api/charging/start", {
      method: "POST",
      token: scanUser.token,
      body: JSON.stringify({
        scanCode: "https://charge.hstc.edu.cn/pile?pileId=HS-NE-001",
        mode: "energy",
        targetKwh: 0.4,
        batteryKwh: 1.2
      })
    });
    if (scanOrder.pileId !== "HS-NE-001" || scanOrder.scanSource !== "qr_or_manual") {
      throw new Error("QR/manual scan payload was not resolved to the expected pile");
    }
    const scanStopped = await request(`/api/admin/charging/${scanOrder.orderId}/emergency-stop`, {
      method: "POST",
      token: admin.token,
      body: JSON.stringify({})
    });
    if (scanStopped.status !== "completed") {
      throw new Error("QR/manual scan order was not released after emergency stop");
    }

    const reservations = await request("/api/reservations", { token: student.token });
    if (!Array.isArray(reservations)) throw new Error("reservations endpoint did not return an array");

    const reservation = await request("/api/reservations", {
      method: "POST",
      token: student.token,
      body: JSON.stringify({ pileId: "HS-NE-001" })
    });
    const queuedPileDetail = await request("/api/piles/HS-NE-001");
    if (!queuedPileDetail.reservations.some((item) => item.reservationId === reservation.reservationId) || queuedPileDetail.queueLength < 1) {
      throw new Error("pile detail did not expose active reservation queue");
    }
    const queuedReservation = queuedPileDetail.reservations.find((item) => item.reservationId === reservation.reservationId);
    if (queuedReservation.queuePosition !== 1 || queuedReservation.estimatedWaitMinutes !== 0 || !queuedReservation.expiresAt || queuedReservation.remainingHoldMinutes <= 0 || !queuedReservation.readyNotifiedAt) {
      throw new Error("reservation queue metadata was not calculated for pile detail");
    }
    const studentQueuedReservations = await request("/api/reservations", { token: student.token });
    if (!studentQueuedReservations.some((item) => item.reservationId === reservation.reservationId && item.queuePosition === 1 && item.expiresAt && item.readyNotifiedAt)) {
      throw new Error("reservation list did not expose queue position and hold deadline");
    }
    const readyNotifications = await request("/api/notifications", { token: student.token });
    if (!readyNotifications.some((item) => item.type === "reservation_ready" && item.title === "预约设备已可用")) {
      throw new Error("reservation ready notification missing");
    }

    const order = await request("/api/charging/start", {
      method: "POST",
      token: student.token,
      body: JSON.stringify({ pileId: "HS-NE-001", mode: "energy", targetKwh: 0.4, batteryKwh: 1.2 })
    });
    if (order.estimatedEnergyKwh !== 0.4 || !order.projection || !order.connectorNo) {
      throw new Error("target charging order did not include an estimate/projection/connector");
    }

    const usedReservations = await request("/api/reservations", { token: student.token });
    if (!usedReservations.some((item) => item.reservationId === reservation.reservationId && item.status === "used" && item.orderId === order.orderId)) {
      throw new Error("reservation was not marked used when charging started");
    }

    const studentSessions = await request("/api/charging/sessions", { token: student.token });
    if (!studentSessions.some((item) => item.orderId === order.orderId && item.projection)) {
      throw new Error("student charging session projection missing");
    }

    const adminSessions = await request("/api/charging/sessions", { token: admin.token });
    if (!adminSessions.some((item) => item.orderId === order.orderId)) {
      throw new Error("admin could not see active charging session");
    }
    const activeLoadSummary = await request("/api/summary");
    if (activeLoadSummary.activeLoadKw <= 0 || activeLoadSummary.maxCampusLoadKw <= 0) {
      throw new Error("summary did not expose campus load metrics");
    }
    await request("/api/admin/settings", {
      method: "PATCH",
      token: admin.token,
      body: JSON.stringify({ maxCampusLoadKw: activeLoadSummary.activeLoadKw + 0.1 })
    });
    const loadLimitUser = await request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username: "load_limit_user", phone: "13800138036", password: "123456", nickname: "负载限制测试用户" })
    });
    await request("/api/wallet/topup", {
      method: "POST",
      token: loadLimitUser.token,
      body: JSON.stringify({ amount: 20, note: "负载限制测试充值" })
    });
    const loadLimitedEstimate = await request("/api/charging/estimate", {
      method: "POST",
      token: loadLimitUser.token,
      body: JSON.stringify({ pileId: "HS-LIB-002", mode: "energy", targetKwh: 0.2 })
    });
    if (loadLimitedEstimate.canStart || loadLimitedEstimate.load.canStart || loadLimitedEstimate.load.projectedLoadKw <= loadLimitedEstimate.load.maxCampusLoadKw) {
      throw new Error("load-limited estimate did not block startup");
    }
    let loadStartRejected = false;
    try {
      await request("/api/charging/start", {
        method: "POST",
        token: loadLimitUser.token,
        body: JSON.stringify({ pileId: "HS-LIB-002", mode: "energy", targetKwh: 0.2 })
      });
    } catch (error) {
      loadStartRejected = String(error.message).includes("超过上限");
    }
    if (!loadStartRejected) throw new Error("campus load limit was not enforced at charging start");
    await request("/api/admin/settings", {
      method: "PATCH",
      token: admin.token,
      body: JSON.stringify({ maxCampusLoadKw: 12 })
    });
    await request("/api/iot/telemetry", {
      method: "POST",
      body: JSON.stringify({ pileId: "HS-NE-001", status: "occupied", powerKw: 3.2, temperature: 34.5 })
    });
    const activePileDetail = await request("/api/piles/HS-NE-001");
    if (activePileDetail.activeOrder?.orderId !== order.orderId || !activePileDetail.telemetry.some((item) => item.pileId === "HS-NE-001")) {
      throw new Error("pile detail did not expose active order and recent telemetry");
    }
    if (!activePileDetail.connectorStates.some((item) => item.connectorNo === order.connectorNo && item.status === "occupied" && item.orderId === order.orderId)) {
      throw new Error("pile detail did not expose occupied connector state for active order");
    }

    const stopped = await request(`/api/admin/charging/${order.orderId}/emergency-stop`, {
      method: "POST",
      token: admin.token,
      body: JSON.stringify({})
    });
    if (stopped.status !== "completed" || stopped.stopReason !== "emergency_stop") {
      throw new Error("emergency stop did not complete the charging order");
    }
    const releasedPileDetail = await request("/api/piles/HS-NE-001");
    if (!releasedPileDetail.connectorStates.some((item) => item.connectorNo === order.connectorNo && item.status === "available" && !item.orderId)) {
      throw new Error("connector state was not released after order settlement");
    }

    const autoOrder = await request("/api/charging/start", {
      method: "POST",
      token: student.token,
      body: JSON.stringify({ pileId: "HS-NE-001", mode: "energy", targetKwh: 0.01, batteryKwh: 1.2 })
    });
    await request("/api/charging/sessions", { token: student.token });
    const ordersAfterAuto = await request("/api/orders", { token: student.token });
    const autoStopped = ordersAfterAuto.find((item) => item.orderId === autoOrder.orderId);
    if (autoStopped?.status !== "completed" || autoStopped?.stopReason !== "auto_target_reached") {
      throw new Error("target-reached session was not auto settled");
    }

    await request("/api/admin/piles/HS-NE-001", {
      method: "PATCH",
      token: admin.token,
      body: JSON.stringify({ pricePerKwh: 180 })
    });
    const debtor = await request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username: "debtor", phone: "13800138009", password: "123456", nickname: "欠费测试用户" })
    });
    await request("/api/wallet/topup", {
      method: "POST",
      token: debtor.token,
      body: JSON.stringify({ amount: 6, note: "低余额预授权测试" })
    });
    const debtOrder = await request("/api/charging/start", {
      method: "POST",
      token: debtor.token,
      body: JSON.stringify({ pileId: "HS-NE-001", mode: "energy", targetKwh: 1 })
    });
    const debtStopped = await request(`/api/admin/charging/${debtOrder.orderId}/emergency-stop`, {
      method: "POST",
      token: admin.token,
      body: JSON.stringify({})
    });
    if (debtStopped.paymentStatus !== "pending") {
      throw new Error("low-balance emergency stop did not create pending bill");
    }
    const debtWallet = await request("/api/wallet", { token: debtor.token });
    if (!debtWallet.pendingOrders.some((item) => item.orderId === debtOrder.orderId) || debtWallet.pendingAmount <= 0) {
      throw new Error("wallet did not expose pending payment");
    }
    await request("/api/wallet/topup", {
      method: "POST",
      token: debtor.token,
      body: JSON.stringify({ amount: 20, note: "补缴充值" })
    });
    const paidDebt = await request(`/api/orders/${debtOrder.orderId}/pay`, {
      method: "POST",
      token: debtor.token,
      body: JSON.stringify({})
    });
    if (paidDebt.paymentStatus !== "paid") {
      throw new Error("pending bill payment did not mark order as paid");
    }
    const paidReceipt = await request(`/api/orders/${paidDebt.orderId}/receipt`, { token: debtor.token });
    if (paidReceipt.receiptId !== `RC-${paidDebt.orderId}` || paidReceipt.order.orderId !== paidDebt.orderId) {
      throw new Error("order receipt did not identify the paid order");
    }
    if (!paidReceipt.transactions.some((item) => item.type === "charge") || paidReceipt.totals.amount <= 0 || paidReceipt.verification.paymentStatus !== "paid") {
      throw new Error("order receipt did not include paid transaction details");
    }
    let deniedReceipt = false;
    try {
      await request(`/api/orders/${paidDebt.orderId}/receipt`, { token: student.token });
    } catch (error) {
      deniedReceipt = String(error.message).includes("403");
    }
    if (!deniedReceipt) throw new Error("order receipt allowed another student to view private order");
    const review = await request(`/api/orders/${paidDebt.orderId}/review`, {
      method: "POST",
      token: debtor.token,
      body: JSON.stringify({ rating: 2, tags: "位置偏远 温度高", content: "插口有松动" })
    });
    if (!review.reviewId || review.rating !== 2) {
      throw new Error("order review was not created");
    }
    const ordersWithReview = await request("/api/orders", { token: debtor.token });
    if (!ordersWithReview.some((item) => item.orderId === paidDebt.orderId && item.review?.rating === 2)) {
      throw new Error("review was not attached to order response");
    }
    const reviewedPile = await request("/api/piles/HS-NE-001");
    if (reviewedPile.reviewSummary.count < 1 || reviewedPile.reviewSummary.lowRatingCount < 1) {
      throw new Error("pile review summary did not include low rating");
    }
    const statsAfterReview = await request("/api/admin/stats", { token: admin.token });
    if (!statsAfterReview.reviewByPile.some((item) => item.pileId === "HS-NE-001" && item.lowRatingCount > 0)) {
      throw new Error("admin stats missing review analysis");
    }
    const weeklyReportBeforeRefund = await request("/api/admin/reports?range=week", { token: admin.token });
    if (weeklyReportBeforeRefund.range !== "week" || weeklyReportBeforeRefund.totals.orders < 1 || weeklyReportBeforeRefund.totals.energyKwh <= 0 || !Array.isArray(weeklyReportBeforeRefund.byPile)) {
      throw new Error("admin weekly report did not expose operational totals");
    }
    const appealedOrder = await request(`/api/orders/${paidDebt.orderId}/appeal`, {
      method: "POST",
      token: debtor.token,
      body: JSON.stringify({ type: "device", reason: "插口松动导致充电中断，申请复核退款", evidenceUrl: "https://example.com/evidence/order-appeal.jpg" })
    });
    if (appealedOrder.appealStatus !== "pending" || appealedOrder.appealEvidenceUrl !== "https://example.com/evidence/order-appeal.jpg") {
      throw new Error("order appeal did not record pending appeal fields");
    }
    const adminAppealOrders = await request("/api/orders", { token: admin.token });
    if (!adminAppealOrders.some((item) => item.orderId === paidDebt.orderId && item.appealStatus === "pending" && item.appealReason.includes("插口松动"))) {
      throw new Error("admin order list did not expose pending appeal");
    }
    const walletBeforeRefund = await request("/api/wallet", { token: debtor.token });
    const refundAmount = 1.23;
    const refundedOrder = await request(`/api/admin/orders/${paidDebt.orderId}`, {
      method: "PATCH",
      token: admin.token,
      body: JSON.stringify({ issueStatus: "refunded", refundAmount, reason: "设备插口松动，按申诉部分退款" })
    });
    if (refundedOrder.issueStatus !== "refunded" || refundedOrder.refundAmount !== refundAmount || refundedOrder.appealStatus !== "resolved") {
      throw new Error("admin refund did not update order issue and appeal state");
    }
    const walletAfterRefund = await request("/api/wallet", { token: debtor.token });
    if (Number((walletAfterRefund.balance - walletBeforeRefund.balance).toFixed(2)) !== refundAmount) {
      throw new Error("admin refund did not return money to wallet");
    }
    if (!walletAfterRefund.transactions.some((item) => item.orderId === paidDebt.orderId && item.type === "refund" && item.amount === refundAmount)) {
      throw new Error("refund transaction was not recorded");
    }
    const refundedReceipt = await request(`/api/orders/${paidDebt.orderId}/receipt`, { token: debtor.token });
    if (refundedReceipt.totals.refundAmount !== refundAmount || refundedReceipt.totals.netAmount !== Number((paidDebt.amount - refundAmount).toFixed(2))) {
      throw new Error("refunded receipt did not update refund and net amount");
    }
    if (refundedReceipt.order.appealStatus !== "resolved" || !refundedReceipt.order.appealResult.includes("部分退款")) {
      throw new Error("refunded receipt did not expose resolved appeal result");
    }
    const weeklyReportAfterRefund = await request("/api/admin/reports?range=week", { token: admin.token });
    if (weeklyReportAfterRefund.totals.appeals < 1 || weeklyReportAfterRefund.totals.refundAmount < refundAmount || !weeklyReportAfterRefund.byArea.length) {
      throw new Error("admin weekly report did not include appeals, refunds, and area rows");
    }

    await request("/api/admin/settings", {
      method: "PATCH",
      token: admin.token,
      body: JSON.stringify({ postChargeMoveGraceMinutes: 0.01, postChargeOverstayCreditDelta: -7 })
    });
    await request("/api/wallet/topup", {
      method: "POST",
      token: debtor.token,
      body: JSON.stringify({ amount: 20, note: "充后挪车治理测试充值" })
    });
    const overstayOrder = await request("/api/charging/start", {
      method: "POST",
      token: debtor.token,
      body: JSON.stringify({ pileId: "HS-NE-001", mode: "energy", targetKwh: 0.2 })
    });
    const overstayStopped = await request("/api/charging/stop", {
      method: "POST",
      token: debtor.token,
      body: JSON.stringify({ orderId: overstayOrder.orderId })
    });
    if (overstayStopped.moveStatus !== "pending" || !overstayStopped.moveDeadlineAt) {
      throw new Error("completed order did not expose post-charge move deadline");
    }
    await wait(900);
    const ordersAfterOverstay = await request("/api/orders", { token: debtor.token });
    if (!ordersAfterOverstay.some((item) => item.orderId === overstayOrder.orderId && item.moveStatus === "overdue" && item.overstayPenaltyAppliedAt)) {
      throw new Error("post-charge overstay was not detected");
    }
    const overstayCreditRecords = await request("/api/credit-records", { token: debtor.token });
    if (!overstayCreditRecords.some((item) => item.reason === "充电完成后未及时挪车" && item.delta === -7)) {
      throw new Error("post-charge overstay credit penalty missing");
    }
    const overstayReport = await request("/api/admin/reports?range=week", { token: admin.token });
    if (overstayReport.totals.postChargeOverstays < 1) {
      throw new Error("admin report did not include post-charge overstays");
    }
    const moveConfirmOrder = await request("/api/charging/start", {
      method: "POST",
      token: debtor.token,
      body: JSON.stringify({ pileId: "HS-NE-001", mode: "energy", targetKwh: 0.2 })
    });
    const moveConfirmStopped = await request("/api/charging/stop", {
      method: "POST",
      token: debtor.token,
      body: JSON.stringify({ orderId: moveConfirmOrder.orderId })
    });
    const moveConfirmed = await request(`/api/orders/${moveConfirmStopped.orderId}/move-confirm`, {
      method: "POST",
      token: debtor.token,
      body: JSON.stringify({})
    });
    if (moveConfirmed.moveStatus !== "confirmed" || !moveConfirmed.movedAt) {
      throw new Error("move confirmation did not mark order confirmed");
    }
    await request("/api/admin/settings", {
      method: "PATCH",
      token: admin.token,
      body: JSON.stringify({ postChargeMoveGraceMinutes: 10, postChargeOverstayCreditDelta: -5 })
    });

    const oldTime = new Date(Date.now() - 60 * 60000).toISOString();
    const expiring = await request("/api/reservations", {
      method: "POST",
      token: debtor.token,
      body: JSON.stringify({ pileId: "HS-NE-001", reservationTime: oldTime })
    });
    const reservationsAfterExpiry = await request("/api/reservations", { token: debtor.token });
    if (!reservationsAfterExpiry.some((item) => item.reservationId === expiring.reservationId && item.status === "expired")) {
      throw new Error("overdue reservation was not expired automatically");
    }
    const noShowCreditRecords = await request("/api/credit-records", { token: debtor.token });
    if (!noShowCreditRecords.some((item) => item.reason === "预约超时未到场" && item.delta < 0)) {
      throw new Error("reservation no-show credit penalty missing");
    }

    await request("/api/admin/settings", {
      method: "PATCH",
      token: admin.token,
      body: JSON.stringify({ maxActiveReservationsPerUser: 1, maxQueueLengthPerPile: 1 })
    });
    const fairnessUser = await request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username: "fairness_user", phone: "13800138033", password: "123456", nickname: "公平预约测试用户" })
    });
    const fairnessFirst = await request("/api/reservations", {
      method: "POST",
      token: fairnessUser.token,
      body: JSON.stringify({ pileId: "HS-NE-001" })
    });
    let activeLimitRejected = false;
    try {
      await request("/api/reservations", {
        method: "POST",
        token: fairnessUser.token,
        body: JSON.stringify({ pileId: "HS-LIB-002" })
      });
    } catch (error) {
      activeLimitRejected = String(error.message).includes("最多保留 1 个有效预约");
    }
    if (!activeLimitRejected) throw new Error("reservation active-user limit was not enforced");
    await request(`/api/reservations/${fairnessFirst.reservationId}`, { method: "DELETE", token: fairnessUser.token });

    const queueUserA = await request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username: "queue_user_a", phone: "13800138034", password: "123456", nickname: "队列上限用户A" })
    });
    const queueUserB = await request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username: "queue_user_b", phone: "13800138035", password: "123456", nickname: "队列上限用户B" })
    });
    const queueReservation = await request("/api/reservations", {
      method: "POST",
      token: queueUserA.token,
      body: JSON.stringify({ pileId: "HS-NE-001" })
    });
    let queueLimitRejected = false;
    try {
      await request("/api/reservations", {
        method: "POST",
        token: queueUserB.token,
        body: JSON.stringify({ pileId: "HS-NE-001" })
      });
    } catch (error) {
      queueLimitRejected = String(error.message).includes("预约队列已满");
    }
    if (!queueLimitRejected) throw new Error("reservation pile queue limit was not enforced");
    await request(`/api/reservations/${queueReservation.reservationId}`, { method: "DELETE", token: queueUserA.token });

    await request("/api/admin/settings", {
      method: "PATCH",
      token: admin.token,
      body: JSON.stringify({ maxActiveReservationsPerUser: 2, maxQueueLengthPerPile: 5, offlineThresholdMinutes: 1 })
    });
    await request("/api/admin/piles/HS-GYM-004", {
      method: "PATCH",
      token: admin.token,
      body: JSON.stringify({ status: "available", lastHeartbeat: new Date(Date.now() - 5 * 60000).toISOString() })
    });
    const offlineSummary = await request("/api/summary");
    if (offlineSummary.offline < 1) throw new Error("offline pile was not detected");
    const offlinePile = await request("/api/piles/HS-GYM-004");
    if (offlinePile.status !== "offline") throw new Error("stale heartbeat did not mark pile offline");
    await request("/api/iot/telemetry", {
      method: "POST",
      body: JSON.stringify({ pileId: "HS-GYM-004", status: "available", powerKw: 0, temperature: 31 })
    });
    const recoveredPile = await request("/api/piles/HS-GYM-004");
    if (recoveredPile.status !== "available") throw new Error("telemetry did not recover offline pile");

    const telemetry = await request("/api/iot/telemetry", {
      method: "POST",
      body: JSON.stringify({ pileId: "HS-LIB-002", status: "occupied", powerKw: 3.7, temperature: 36.2 })
    });
    if (!telemetry.telemetryId) throw new Error("telemetry report failed");

    const auditLogs = await request("/api/admin/audit-logs", { token: admin.token });
    if (!auditLogs.some((item) => item.action === "ticket.process")) throw new Error("audit log missing ticket.process");
    if (!auditLogs.some((item) => item.action === "ticket.fault.confirm")) throw new Error("audit log missing ticket.fault.confirm");
    if (!auditLogs.some((item) => item.action === "charging.safetyStop")) throw new Error("audit log missing charging.safetyStop");
    if (!auditLogs.some((item) => item.action === "pile.safetyFault")) throw new Error("audit log missing pile.safetyFault");
    if (!auditLogs.some((item) => item.action === "charging.emergencyStop")) throw new Error("audit log missing charging.emergencyStop");
    if (!auditLogs.some((item) => item.action === "order.payPending")) throw new Error("audit log missing order.payPending");
    if (!auditLogs.some((item) => item.action === "reservation.expire")) throw new Error("audit log missing reservation.expire");
    if (!auditLogs.some((item) => item.action === "reservation.readyNotify")) throw new Error("audit log missing reservation.readyNotify");
    if (!auditLogs.some((item) => item.action === "pile.offline")) throw new Error("audit log missing pile.offline");
    if (!auditLogs.some((item) => item.action === "pile.online")) throw new Error("audit log missing pile.online");
    if (!auditLogs.some((item) => item.action === "order.review")) throw new Error("audit log missing order.review");
    if (!auditLogs.some((item) => item.action === "order.appeal")) throw new Error("audit log missing order.appeal");
    if (!auditLogs.some((item) => item.action === "order.refund")) throw new Error("audit log missing order.refund");
    if (!auditLogs.some((item) => item.action === "order.receipt")) throw new Error("audit log missing order.receipt");
    if (!auditLogs.some((item) => item.action === "pile.favorite")) throw new Error("audit log missing pile.favorite");
    if (!auditLogs.some((item) => item.action === "pile.unfavorite")) throw new Error("audit log missing pile.unfavorite");
    if (!auditLogs.some((item) => item.action === "auth.phoneLogin")) throw new Error("audit log missing auth.phoneLogin");
    if (!auditLogs.some((item) => item.action === "auth.campusSso")) throw new Error("audit log missing auth.campusSso");
    if (!auditLogs.some((item) => item.action === "user.changePassword")) throw new Error("audit log missing user.changePassword");
    if (!auditLogs.some((item) => item.action === "navigation.route")) throw new Error("audit log missing navigation.route");
    if (!auditLogs.some((item) => item.action === "admin.pile.create")) throw new Error("audit log missing admin.pile.create");
    if (!auditLogs.some((item) => item.action === "admin.pile.update")) throw new Error("audit log missing admin.pile.update");
    if (!auditLogs.some((item) => item.action === "admin.pile.delete")) throw new Error("audit log missing admin.pile.delete");
    if (!auditLogs.some((item) => item.action === "admin.user.delete")) throw new Error("audit log missing admin.user.delete");
    if (!auditLogs.some((item) => item.action === "maintenance.create")) throw new Error("audit log missing maintenance.create");
    if (!auditLogs.some((item) => item.action === "maintenance.statusSync")) throw new Error("audit log missing maintenance.statusSync");

    const csv = await request("/api/admin/export.csv?type=auditLogs", { token: admin.token });
    if (!String(csv).includes("auditId")) throw new Error("audit CSV missing header");
    const reviewCsv = await request("/api/admin/export.csv?type=reviews", { token: admin.token });
    if (!String(reviewCsv).includes("reviewId")) throw new Error("review CSV missing header");

    const webRes = await fetch(webBase);
    if (!webRes.ok) throw new Error(`web server returned ${webRes.status}`);

    console.log("Smoke test passed");
  } finally {
    server.kill();
    web.kill();
    await wait(200);
    if (fs.existsSync(dbPath)) fs.rmSync(dbPath);
    if (process.env.SMOKE_DEBUG) {
      console.log(serverLog);
      console.log(webLog);
    }
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
