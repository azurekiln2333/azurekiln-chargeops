const API_BASE = localStorage.getItem("chargeops_api") || "http://localhost:3001";
const state = {
  view: "dashboard",
  user: JSON.parse(localStorage.getItem("chargeops_user") || "null"),
  token: localStorage.getItem("chargeops_token") || "",
  summary: null,
  piles: [],
  orders: [],
  sessions: [],
  reservations: [],
  tickets: [],
  reviews: [],
  users: [],
  transactions: [],
  notifications: [],
  creditRecords: [],
  auditLogs: [],
  wallet: null,
  settings: null,
  alerts: [],
  telemetry: [],
  recommendations: [],
  adminStats: null,
  adminReport: null,
  maintenanceLogs: [],
  chargeEstimate: null,
  query: "",
  statusFilter: ""
};

const navItems = [
  ["dashboard", "实时总览"],
  ["map", "地图与预约"],
  ["reservations", "预约管理"],
  ["charge", "扫码充电"],
  ["wallet", "钱包支付"],
  ["orders", "订单账单"],
  ["telemetry", "设备遥测"],
  ["notifications", "通知信用"],
  ["tickets", "工单投诉"],
  ["profile", "个人中心"],
  ["admin", "后台管理"]
];

const $ = (selector) => document.querySelector(selector);
const app = $("#app");

function favoriteButton(pile) {
  if (!state.user || state.user.role === "admin") return "";
  return `<button type="button" data-favorite-pile="${pile.pileId}">${pile.isFavorite ? "取消常用" : "加入常用"}</button>`;
}

function defaultVehicle() {
  const vehicles = state.user?.vehicles || [];
  return vehicles.find((vehicle) => vehicle.isDefault) || vehicles[0] || null;
}

function defaultChargingPreset() {
  const presets = state.user?.chargingPresets || [];
  return presets.find((preset) => preset.isDefault) || presets[0] || null;
}

function presetText(preset) {
  if (!preset) return "";
  if (preset.mode === "time") return `按时长 · ${preset.targetMinutes || 0} 分钟`;
  if (preset.mode === "energy") return `按电量 · ${Number(preset.targetKwh || 0).toFixed(2)} kWh`;
  return `充满即停 · ${preset.targetPercent || 100}%`;
}

function renderVehicleList() {
  const vehicles = state.user?.vehicles || [];
  return `
    <div class="vehicle-list">
      ${vehicles.map((vehicle) => `
        <article class="vehicle-item">
          <div>
            <h3>${vehicle.name}${vehicle.isDefault ? ` <span class="status success">默认</span>` : ""}</h3>
            <p>${vehicle.plateNo || "未填写车牌"} · ${Number(vehicle.batteryKwh || 0).toFixed(2)} kWh</p>
          </div>
          <div class="actions">
            ${vehicle.isDefault ? "" : `<button type="button" data-default-vehicle="${vehicle.vehicleId}">设为默认</button>`}
            <button type="button" class="danger" data-delete-vehicle="${vehicle.vehicleId}">删除</button>
          </div>
        </article>
      `).join("") || `<p class="muted">暂无车辆档案。添加后，充满即停会自动使用车辆电池容量。</p>`}
    </div>
  `;
}

function renderChargingPresetList() {
  const presets = state.user?.chargingPresets || [];
  return `
    <div class="vehicle-list">
      ${presets.map((preset) => `
        <article class="vehicle-item">
          <div>
            <h3>${preset.name}${preset.isDefault ? ` <span class="status success">默认</span>` : ""}</h3>
            <p>${presetText(preset)}${preset.preauthAmount ? ` · 预授权 ${money(preset.preauthAmount)}` : ""}</p>
          </div>
          <div class="actions">
            ${preset.isDefault ? "" : `<button type="button" data-default-preset="${preset.presetId}">设为默认</button>`}
            <button type="button" class="danger" data-delete-preset="${preset.presetId}">删除</button>
          </div>
        </article>
      `).join("") || `<p class="muted">暂无充电方案。添加后，扫码充电时可一键套用常用目标。</p>`}
    </div>
  `;
}

function headers() {
  return {
    "Content-Type": "application/json",
    ...(state.token ? { Authorization: `Bearer ${state.token}` } : {})
  };
}

async function api(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers: { ...headers(), ...(options.headers || {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "请求失败");
  return data;
}

function toast(message) {
  const box = $("#toast");
  box.textContent = message;
  box.classList.remove("hidden");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => box.classList.add("hidden"), 2600);
}

function statusText(value) {
  return ({ available: "空闲", occupied: "占用", reserved: "已预约", fault: "故障", offline: "离线", charging: "充电中", completed: "已完成", pending: "待处理", processed: "已处理", verified: "已核实", rejected: "已驳回", active: "正常", cancelled: "已取消", used: "已使用", expired: "已过期", overdue: "已超时", confirmed: "已确认", banned: "封禁", deleted: "已销号", critical: "严重", warning: "警告", info: "提示", success: "成功", preauth: "预授权", charge: "扣费", topup: "充值", authorized: "已授权", paid: "已支付", user_stop: "用户停止", emergency_stop: "紧急停止", auto_target_reached: "达标自动停止", safety_temperature: "高温安全停机" }[value] || value);
}

function money(value) {
  return `¥${Number(value || 0).toFixed(2)}`;
}

function modeText(value) {
  return ({ time: "按时长", energy: "按电量", full: "充满即停" }[value] || value || "-");
}

function paymentText(value) {
  return ({ authorized: "已授权", paid: "已支付", pending: "待支付", refunded: "已退款" }[value] || value || "-");
}

function issueText(value) {
  return ({ flagged: "异常待复核", refunded: "已退款", resolved: "已处理" }[value] || value || "-");
}

function appealText(value) {
  return ({ pending: "申诉待处理", reviewing: "申诉复核中", resolved: "申诉已处理", rejected: "申诉已驳回" }[value] || value || "");
}

function ratingText(summary) {
  if (!summary?.count) return "暂无评价";
  return `${Number(summary.avgRating || 0).toFixed(1)} 星 · ${summary.count} 条`;
}

function renderProgress(projection) {
  if (!projection) return `<p class="muted">等待设备回传计量数据。</p>`;
  return `
    <div class="progress"><span style="width:${Math.min(100, projection.progressPercent || 0)}%"></span></div>
    <p>进度 ${projection.progressPercent || 0}% · 已运行 ${projection.elapsedMinutes || 0} 分钟 · 约 ${Number(projection.currentEnergyKwh || 0).toFixed(2)} kWh · 当前估算 ${money(projection.currentAmount)}</p>
  `;
}

function renderChargeEstimate(estimate) {
  if (!estimate) return `<p class="muted">填写设备编号和目标参数后，可先预估费用再授权启动。</p>`;
  return `
    <table>
      <tbody>
        <tr><th>识别设备</th><td>${estimate.pileName || estimate.pileId}<br><span class="muted">${estimate.pileId} · ${estimate.scanSource === "qr_or_manual" ? "扫码/手动输入" : "列表选择"}</span></td></tr>
        ${estimate.vehicle ? `<tr><th>车辆</th><td>${estimate.vehicle.name} · ${Number(estimate.vehicle.batteryKwh || 0).toFixed(2)} kWh</td></tr>` : ""}
        <tr><th>模式</th><td>${modeText(estimate.mode)} · 预计 ${estimate.estimatedMinutes || 0} 分钟 · ${Number(estimate.estimatedEnergyKwh || 0).toFixed(2)} kWh</td></tr>
        <tr><th>费用</th><td>预计 ${money(estimate.estimatedAmount)} · 预授权 ${money(estimate.preauthAmount)}</td></tr>
        <tr><th>负载校验</th><td><span class="status ${estimate.load?.canStart ? "success" : "warning"}">${estimate.load?.canStart ? "未超限" : "超出上限"}</span> 当前 ${Number(estimate.load?.activeLoadKw || 0).toFixed(2)} kW，启动后 ${Number(estimate.load?.projectedLoadKw || 0).toFixed(2)} / ${Number(estimate.load?.maxCampusLoadKw || 0).toFixed(2)} kW</td></tr>
        <tr><th>余额校验</th><td><span class="status ${estimate.canStart ? "success" : "warning"}">${estimate.canStart ? "余额充足" : "余额不足"}</span> 当前余额 ${money(estimate.walletBalance)}</td></tr>
      </tbody>
    </table>
  `;
}

function saveSession(payload) {
  state.user = payload.user;
  state.token = payload.token;
  localStorage.setItem("chargeops_user", JSON.stringify(payload.user));
  localStorage.setItem("chargeops_token", payload.token);
}

function logout() {
  state.user = null;
  state.token = "";
  localStorage.removeItem("chargeops_user");
  localStorage.removeItem("chargeops_token");
  render();
}

async function loadData() {
  $("#apiState").textContent = "同步中";
  try {
    const publicData = [api("/api/summary"), api("/api/piles"), api("/api/recommendations?limit=3")];
    const sharedData = [api("/api/settings"), api("/api/alerts"), api("/api/telemetry")];
    const authedData = state.token
      ? [api("/api/orders"), api("/api/charging/sessions"), api("/api/reservations"), api("/api/tickets"), api("/api/wallet"), api("/api/transactions"), api("/api/notifications"), api("/api/credit-records"), api("/api/reviews")]
      : [Promise.resolve([]), Promise.resolve([]), Promise.resolve([]), Promise.resolve([]), Promise.resolve(null), Promise.resolve([]), Promise.resolve([]), Promise.resolve([]), Promise.resolve([])];
    const adminData = state.user?.role === "admin"
      ? [api("/api/admin/users"), api("/api/admin/stats"), api("/api/admin/reports?range=week"), api("/api/admin/maintenance"), api("/api/admin/audit-logs"), api("/api/admin/credit-records")]
      : [Promise.resolve([]), Promise.resolve(null), Promise.resolve(null), Promise.resolve([]), Promise.resolve([]), Promise.resolve(null)];
    const [summary, piles, recommendations, settings, alerts, telemetry, orders, sessions, reservations, tickets, wallet, transactions, notifications, creditRecords, reviews, users, adminStats, adminReport, maintenanceLogs, auditLogs, adminCreditRecords] = await Promise.all([...publicData, ...sharedData, ...authedData, ...adminData]);
    Object.assign(state, { summary, piles, recommendations, settings, alerts, telemetry, orders, sessions, reservations, tickets, wallet, transactions, notifications, creditRecords: adminCreditRecords || creditRecords, reviews, users, adminStats, adminReport, maintenanceLogs, auditLogs });
    $("#apiState").textContent = "已连接 API";
  } catch (error) {
    $("#apiState").textContent = "API 未连接";
    toast(error.message);
  }
}

function filteredPiles() {
  const q = state.query.trim().toLowerCase();
  return state.piles.filter((pile) => {
    const matchesQuery = !q || [pile.pileId, pile.name, pile.area, pile.location, pile.status].join(" ").toLowerCase().includes(q);
    const matchesStatus = !state.statusFilter || (state.statusFilter === "favorite" ? pile.isFavorite : pile.status === state.statusFilter);
    return matchesQuery && matchesStatus;
  });
}

function renderShell() {
  $("#viewTitle").textContent = navItems.find(([key]) => key === state.view)?.[1] || "韩师充电管理";
  $("#accountName").textContent = state.user ? state.user.nickname || state.user.username : "游客模式";
  $("#accountRole").textContent = state.user ? `${state.user.role === "admin" ? "管理员" : "注册用户"} · 信用分 ${state.user.creditScore}` : "可查看地图与状态";
  $("#logoutBtn").classList.toggle("hidden", !state.user);
  $("#nav").innerHTML = navItems
    .filter(([key]) => key !== "admin" || state.user?.role === "admin")
    .map(([key, label]) => `<button class="${state.view === key ? "active" : ""}" data-view="${key}">${label}</button>`)
    .join("");
}

function metric(label, value, note) {
  return `<div class="card metric"><div><small>${label}</small><br><b>${value}</b><p>${note || ""}</p></div></div>`;
}

function renderDashboard() {
  const s = state.summary || {};
  app.innerHTML = `
    <section class="grid cols-4">
      ${metric("充电桩总数", s.pileTotal || 0, "覆盖宿舍、图书馆、体育馆等区域")}
      ${metric("空闲设备", s.available || 0, "可直接导航或扫码使用")}
      ${metric("进行中会话", s.activeSessions || 0, "实时供电与订单同步")}
      ${metric("待处理工单", s.pendingTickets || 0, "故障/占位投诉闭环")}
      ${metric("钱包扣费流水", money(s.walletRevenue || 0), "预授权后按实际电量扣费")}
      ${metric("当前告警", s.alertCount || 0, "设备离线、队列过长、故障提醒")}
      ${metric("维护记录", s.maintenanceCount || 0, "巡检、故障处理和恢复记录")}
      ${metric("基础电价", money(state.settings?.pricePerKwh || 0), `服务费 ${money(state.settings?.serviceFee || 0)}`)}
      ${metric("校园负载", `${Number(s.activeLoadKw || 0).toFixed(2)} kW`, `上限 ${Number(s.maxCampusLoadKw || 0).toFixed(2)} kW · ${s.loadUtilizationPercent || 0}%`)}
    </section>
    <section class="grid cols-2">
      <div class="card">
        <h2>核心业务流程</h2>
        <p>身份认证 → 地图状态查询 → 远程预约 → 导航到桩 → 扫码确认 → 选择模式 → 启动供电 → 停止结算 → 订单归档。</p>
        <div class="actions">
          <button class="primary" data-view="map">查看充电桩地图</button>
          <button data-view="charge">扫码/编号启动</button>
          <button data-view="tickets">上报故障或占位</button>
        </div>
      </div>
      <div class="card">
        <h2>今日经营数据</h2>
        <table>
          <tr><th>指标</th><th>数值</th></tr>
          <tr><td>已结算金额</td><td>${money(s.revenueToday)}</td></tr>
          <tr><td>已计量电量</td><td>${Number(s.energyToday || 0).toFixed(2)} kWh</td></tr>
          <tr><td>当前预约数</td><td>${s.reservations || 0}</td></tr>
          <tr><td>故障设备</td><td>${s.fault || 0}</td></tr>
        </table>
      </div>
      <div class="card">
        <h2>实时告警</h2>
        <table>
          <tr><th>级别</th><th>内容</th><th>时间</th></tr>
          ${state.alerts.slice(0, 5).map((alert) => `
            <tr>
              <td><span class="status ${alert.level}">${statusText(alert.level)}</span></td>
              <td>${alert.title}<br><span class="muted">${alert.content}</span></td>
              <td>${new Date(alert.createdAt).toLocaleString()}</td>
            </tr>
          `).join("")}
        </table>
      </div>
    </section>
    <section class="card">
      <h2>设备状态概览</h2>
      ${renderPileTable(filteredPiles().slice(0, 6))}
    </section>
  `;
}

function renderPileTable(piles, options = {}) {
  return `
    <table>
      <thead><tr><th>编号</th><th>名称</th><th>区域</th><th>状态</th><th>队列</th><th>价格/评分</th><th>操作</th></tr></thead>
      <tbody>
        ${piles.map((pile) => `
          <tr>
            <td>${pile.pileId}</td>
            <td>${pile.name}<br><span class="muted">${pile.location}</span></td>
            <td>${pile.area}</td>
            <td><span class="status ${pile.status}">${statusText(pile.status)}</span></td>
            <td>${pile.queueLength} 人</td>
            <td>${money(pile.pricePerKwh)}/kWh<br><span class="muted">${ratingText(pile.reviewSummary)}</span></td>
            <td>
              <div class="actions">
                <button data-detail="${pile.pileId}">详情</button>
                ${favoriteButton(pile)}
                ${options.admin ? `
                  <button data-edit-pile="${pile.pileId}">编辑</button>
                  <button data-pile-status="${pile.pileId}" data-status-value="available">恢复</button>
                  <button class="danger" data-pile-status="${pile.pileId}" data-status-value="fault">故障</button>
                  <button class="danger" data-delete-pile="${pile.pileId}">删除</button>
                ` : ""}
              </div>
            </td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

function renderMap() {
  const piles = filteredPiles();
  const recommendations = state.recommendations || [];
  app.innerHTML = `
    <section class="card">
      <h2>智能推荐</h2>
      <div class="recommendation-list">
        ${recommendations.map((pile) => `
          <article class="recommendation-item">
            <div>
              <h3>${pile.recommendation.rank}. ${pile.name}</h3>
              <p>${pile.location}</p>
              <p class="muted">${pile.recommendation.walkingMinutes} 分钟步行 · ${pile.recommendation.distanceMeters} 米 · 推荐分 ${pile.recommendation.score}</p>
              <p>${(pile.recommendation.reasons || []).map((reason) => `<span class="status info">${reason}</span>`).join(" ")}</p>
            </div>
            <div class="actions">
              <button class="primary" data-reserve="${pile.pileId}">预约</button>
              <button data-navto="${pile.pileId}">导航</button>
              <button data-detail="${pile.pileId}">详情</button>
            </div>
          </article>
        `).join("") || `<p class="muted">暂无推荐设备</p>`}
      </div>
    </section>
    <section class="grid map-layout">
      <div class="card">
        <div class="toolbar">
          <button class="${state.statusFilter === "" ? "primary" : ""}" data-filter="">全部</button>
          <button class="${state.statusFilter === "available" ? "primary" : ""}" data-filter="available">空闲</button>
          <button class="${state.statusFilter === "occupied" ? "primary" : ""}" data-filter="occupied">占用</button>
          <button class="${state.statusFilter === "fault" ? "primary" : ""}" data-filter="fault">故障</button>
          ${state.user && state.user.role !== "admin" ? `<button class="${state.statusFilter === "favorite" ? "primary" : ""}" data-filter="favorite">常用</button>` : ""}
        </div>
        <div class="list">
          ${piles.map((pile) => `
            <article class="card pile-card" data-detail="${pile.pileId}">
              <h3>${pile.name}</h3>
              <p>${pile.location}</p>
              <span class="status ${pile.status}">${statusText(pile.status)}</span>
              <p>${pile.availableConnectors}/${pile.connectors} 可用 · 队列 ${pile.queueLength} 人 · ${money(pile.pricePerKwh)}/kWh · ${ratingText(pile.reviewSummary)}</p>
              <p class="muted">${pile.favoriteCount || 0} 人设为常用${pile.isFavorite ? " · 我的常用" : ""}</p>
              <div class="actions">
                <button class="primary" data-reserve="${pile.pileId}">预约</button>
                <button data-navto="${pile.pileId}">导航</button>
                ${favoriteButton(pile)}
              </div>
            </article>
          `).join("")}
        </div>
      </div>
      <div class="card map">
        ${piles.map((pile, index) => {
          const pos = [[55, 30], [38, 48], [70, 62], [50, 76], [25, 68]][index % 5];
          return `<button class="marker ${pile.status}" style="left:${pos[0]}%;top:${pos[1]}%" data-detail="${pile.pileId}" title="${pile.name}">桩</button>`;
        }).join("")}
      </div>
    </section>
  `;
}

function renderCharge() {
  const active = state.sessions[0] || state.orders.find((order) => order.status === "charging");
  const vehicles = state.user?.vehicles || [];
  const vehicle = defaultVehicle();
  const presets = state.user?.chargingPresets || [];
  const preset = defaultChargingPreset();
  app.innerHTML = `
    <section class="grid cols-2">
      <div class="card">
        <h2>扫码确认 / 手动编号</h2>
        <p>线下连接车辆电源后，扫描桩身二维码或输入设备编号，系统完成支付授权并下发启动指令。</p>
        ${state.user ? `
          <form class="form" id="startForm">
            <input name="scanCode" placeholder="扫描二维码内容或输入设备编号，如 HS-NE-001" />
            <select name="pileId">
              <option value="">从地图设备中选择</option>
              ${state.piles.map((pile) => `<option value="${pile.pileId}">${pile.pileId} · ${pile.name} · ${statusText(pile.status)}</option>`).join("")}
            </select>
            <select id="presetSelect">
              <option value="">不使用充电方案</option>
              ${presets.map((item) => `<option value="${item.presetId}" data-mode="${item.mode}" data-target-minutes="${item.targetMinutes || ""}" data-target-kwh="${item.targetKwh || ""}" data-target-percent="${item.targetPercent || ""}" data-preauth="${item.preauthAmount || ""}" ${preset?.presetId === item.presetId ? "selected" : ""}>${item.name} · ${presetText(item)}${item.isDefault ? " · 默认" : ""}</option>`).join("")}
            </select>
            <select name="mode">
              <option value="time" ${preset?.mode === "time" ? "selected" : ""}>按时长</option>
              <option value="energy" ${preset?.mode === "energy" ? "selected" : ""}>按电量</option>
              <option value="full" ${preset?.mode === "full" ? "selected" : ""}>充满即停</option>
            </select>
            <select name="vehicleId" id="vehicleSelect">
              <option value="">不选择车辆档案</option>
              ${vehicles.map((item) => `<option value="${item.vehicleId}" data-battery="${item.batteryKwh}" ${vehicle?.vehicleId === item.vehicleId ? "selected" : ""}>${item.name} · ${Number(item.batteryKwh || 0).toFixed(2)} kWh${item.isDefault ? " · 默认" : ""}</option>`).join("")}
            </select>
            <div class="row">
              <input name="targetMinutes" type="number" min="1" step="1" value="${preset?.targetMinutes || 60}" placeholder="目标时长（分钟）" />
              <input name="targetKwh" type="number" min="0.1" step="0.1" value="${preset?.targetKwh || ""}" placeholder="目标电量（kWh）" />
            </div>
            <div class="row">
              <input name="targetPercent" type="number" min="1" max="100" step="1" value="${preset?.targetPercent || ""}" placeholder="目标电量百分比" />
              <input name="batteryKwh" type="number" min="0.1" step="0.1" value="${vehicle?.batteryKwh || 1.2}" placeholder="车辆电池容量（kWh）" />
            </div>
            <input name="preauthAmount" type="number" min="0.5" step="0.01" value="${preset?.preauthAmount || ""}" placeholder="可选：自定义预授权金额" />
            <div class="actions">
              <button type="button" data-estimate-charge="">预估费用</button>
              <button class="primary">授权并开始充电</button>
            </div>
            <div id="chargeEstimate" class="estimate-panel">${renderChargeEstimate(state.chargeEstimate)}</div>
          </form>
        ` : loginHint()}
      </div>
      <div class="card">
        <h2>当前充电会话</h2>
        ${active ? `
          <p><strong>${active.orderId}</strong> · ${active.pile?.name || active.pileId}</p>
          <p>开始时间：${new Date(active.startTime).toLocaleString()}</p>
          <p>模式：${modeText(active.mode)} · 预计 ${active.estimatedMinutes || 0} 分钟 · ${Number(active.estimatedEnergyKwh || 0).toFixed(2)} kWh · ${money(active.estimatedAmount)}</p>
          ${renderProgress(active.projection)}
          ${active.projection?.shouldAutoStop ? `<p class="status warning">已达到预设条件，可停止结算</p>` : ""}
          <button class="danger" data-stop="${active.orderId}">停止充电并结算</button>
        ` : "<p>暂无进行中的充电订单。</p>"}
      </div>
    </section>
  `;
}

function renderReservations() {
  app.innerHTML = `
    <section class="grid cols-2">
      <div class="card">
        <h2>预约管理</h2>
        ${state.user ? `
          <table>
            <thead><tr><th>预约号</th><th>充电桩</th><th>状态</th><th>队列</th><th>保留时间</th><th>操作</th></tr></thead>
            <tbody>${state.reservations.map((item) => `
              <tr>
                <td>${item.reservationId}</td>
                <td>${item.pile?.name || item.pileId}<br><span class="muted">${item.pile?.location || ""}</span></td>
                <td><span class="status ${item.status}">${statusText(item.status)}</span></td>
                <td>${item.queuePosition ? `第 ${item.queuePosition} 位<br><span class="muted">预计等待 ${item.estimatedWaitMinutes || 0} 分钟</span>${item.readyNotifiedAt ? `<br><span class="status success">已到号</span>` : ""}` : "-"}</td>
                <td>${new Date(item.reservationTime).toLocaleString()}${item.expiresAt ? `<br><span class="muted">剩余 ${item.remainingHoldMinutes} 分钟，${new Date(item.expiresAt).toLocaleTimeString()} 前到场</span>` : ""}</td>
                <td>${item.status === "active" ? `<button class="danger" data-cancel-reservation="${item.reservationId}">取消预约</button>` : "-"}</td>
              </tr>
            `).join("")}</tbody>
          </table>
        ` : loginHint()}
      </div>
      <div class="card">
        <h2>预约规则</h2>
        <p>预约需要信用分不低于 ${state.settings?.reservationCreditThreshold || 70} 分；每人最多 ${state.settings?.maxActiveReservationsPerUser || 2} 个有效预约，单桩队列最多 ${state.settings?.maxQueueLengthPerPile || 5} 人。取消预约会释放队列位置。</p>
        <div class="actions">
          <button data-view="map">去地图预约</button>
          <button data-view="charge">到场扫码充电</button>
        </div>
      </div>
    </section>
  `;
}

function renderOrders() {
  app.innerHTML = `
    <section class="card">
      <h2>订单与账单</h2>
      ${state.user ? `
        <table>
          <thead><tr><th>订单号</th><th>充电桩</th><th>状态</th><th>支付</th><th>时长</th><th>电量</th><th>金额</th><th>挪车</th><th>时间</th><th>操作/评价</th></tr></thead>
          <tbody>${state.orders.map((order) => `
            <tr>
              <td>${order.orderId}</td>
              <td>${order.pileId}</td>
              <td><span class="status ${order.status}">${statusText(order.status)}</span>${order.stopReason ? `<br><span class="muted">${statusText(order.stopReason)}</span>` : ""}</td>
              <td>${order.paymentMethod || "-"}<br><span class="status ${order.paymentStatus || "info"}">${paymentText(order.paymentStatus)}</span></td>
              <td>${order.durationMinutes || 0} 分钟</td>
              <td>${Number(order.energyKwh || 0).toFixed(2)} kWh</td>
              <td>${money(order.amount)}</td>
              <td>${renderMoveStatus(order)}</td>
              <td>${new Date(order.createdAt).toLocaleString()}</td>
              <td>${renderOrderActions(order)}</td>
            </tr>`).join("")}</tbody>
        </table>
      ` : loginHint()}
    </section>
  `;
}

function renderOrderActions(order) {
  const receiptButton = order.status === "completed" ? `<button type="button" data-receipt="${order.orderId}">电子凭证</button>` : "";
  const appealBlock = renderAppealControls(order);
  const moveBlock = renderMoveControls(order);
  if (order.paymentStatus === "pending") return `<button class="primary" data-pay-order="${order.orderId}">补缴</button>${moveBlock}${receiptButton}${appealBlock}`;
  if (order.review) return `<span class="status success">${order.review.rating} 星</span><br><span class="muted">${order.review.content || "已评价"}</span><br>${moveBlock}${receiptButton}${appealBlock}`;
  if (order.status === "completed" && order.paymentStatus === "paid") {
    return `
      <form class="form inline-form" data-review-form="${order.orderId}">
        <select name="rating" required>
          <option value="5">5 星</option>
          <option value="4">4 星</option>
          <option value="3">3 星</option>
          <option value="2">2 星</option>
          <option value="1">1 星</option>
        </select>
        <input name="tags" placeholder="标签，如 稳定 便捷" />
        <input name="content" placeholder="评价内容" />
        <button>提交评价</button>
      </form>
      ${moveBlock}${receiptButton}${appealBlock}
    `;
  }
  return moveBlock || receiptButton || appealBlock || "-";
}

function renderMoveStatus(order) {
  if (order.status !== "completed" || !order.moveStatus) return "-";
  const deadline = order.moveDeadlineAt ? `<br><span class="muted">${new Date(order.moveDeadlineAt).toLocaleTimeString()} 前确认</span>` : "";
  const confirmed = order.movedAt ? `<br><span class="muted">${new Date(order.movedAt).toLocaleString()}</span>` : "";
  return `<span class="status ${order.moveStatus}">${statusText(order.moveStatus)}</span>${confirmed || deadline}`;
}

function renderMoveControls(order) {
  if (order.status !== "completed" || !["pending", "overdue"].includes(order.moveStatus)) return "";
  return `<button type="button" class="${order.moveStatus === "overdue" ? "danger" : ""}" data-move-confirm="${order.orderId}">确认已挪车</button>`;
}

function renderAppealControls(order) {
  if (order.status !== "completed") return "";
  if (order.appealStatus) {
    return `<br><span class="status ${order.appealStatus}">${appealText(order.appealStatus)}</span><br><span class="muted">${order.appealResult || order.appealReason || ""}</span>`;
  }
  return `
    <form class="form inline-form" data-appeal-form="${order.orderId}">
      <select name="type">
        <option value="billing">费用争议</option>
        <option value="device">设备异常</option>
        <option value="service">服务申诉</option>
      </select>
      <input name="reason" placeholder="申诉原因" required />
      <input name="evidenceUrl" placeholder="证据URL，可选" />
      <button>提交申诉</button>
    </form>
  `;
}

function renderTelemetry() {
  app.innerHTML = `
    <section class="grid cols-2">
      <div class="card">
        <h2>设备实时遥测</h2>
        <table>
          <thead><tr><th>设备</th><th>状态</th><th>功率</th><th>电压/电流</th><th>温度</th><th>延迟</th><th>时间</th></tr></thead>
          <tbody>${state.telemetry.map((item) => `
            <tr>
              <td>${item.pileId}</td>
              <td><span class="status ${item.status}">${statusText(item.status)}</span></td>
              <td>${Number(item.powerKw || 0).toFixed(2)} kW</td>
              <td>${item.voltage} V / ${item.current} A</td>
              <td>${item.temperature} °C</td>
              <td>${item.networkLatencyMs} ms</td>
              <td>${new Date(item.createdAt).toLocaleString()}</td>
            </tr>
          `).join("")}</tbody>
        </table>
      </div>
      <div class="card">
        <h2>物联网状态上报</h2>
        <p>该页面展示充电桩网关上报的最近遥测数据。后台可模拟心跳上报，真实部署时可替换为 MQTT/HTTP 网关接入。</p>
        ${state.user?.role === "admin" ? `
          <div class="actions">
            <button class="primary" data-simulate-heartbeat="">模拟全量心跳</button>
            <button data-export="telemetry">导出遥测 CSV</button>
          </div>
        ` : ""}
      </div>
    </section>
  `;
}

function renderWallet() {
  const pendingOrders = state.wallet?.pendingOrders || [];
  app.innerHTML = `
    <section class="grid cols-2">
      <div class="card">
        <h2>校园钱包</h2>
        ${state.user ? `
          <div class="metric">
            <div>
              <small>当前余额</small><br>
              <b>${money(state.wallet?.balance || state.user.walletBalance || 0)}</b>
              <p>启动充电时进行预授权，停止后按实际电量和计费规则扣费。待补缴 ${money(state.wallet?.pendingAmount || 0)}。</p>
            </div>
          </div>
          <form class="form" id="topupForm">
            <div class="row">
              <input name="amount" type="number" min="1" step="0.01" placeholder="充值金额" required />
              <input name="note" placeholder="备注，例如 微信支付/校园卡" />
            </div>
            <button class="primary">模拟充值</button>
          </form>
        ` : loginHint()}
      </div>
      <div class="card">
        <h2>计费规则</h2>
        <table>
          <tr><th>电价</th><td>${money(state.settings?.pricePerKwh || 0)} / kWh</td></tr>
          <tr><th>服务费</th><td>${money(state.settings?.serviceFee || 0)} / 单</td></tr>
          <tr><th>最低扣费</th><td>${money(state.settings?.minCharge || 0)}</td></tr>
          <tr><th>默认预授权</th><td>${money(state.settings?.defaultPreauthAmount || 0)}</td></tr>
        </table>
      </div>
      <div class="card">
        <h2>待支付账单</h2>
        ${state.user ? `
          <table>
            <thead><tr><th>订单</th><th>设备</th><th>金额</th><th>原因</th><th>操作</th></tr></thead>
            <tbody>${pendingOrders.map((order) => `
              <tr>
                <td>${order.orderId}</td>
                <td>${order.pile?.name || order.pileId}</td>
                <td>${money(order.amount)}</td>
                <td>${statusText(order.stopReason || "pending")}</td>
                <td><button class="primary" data-pay-order="${order.orderId}">补缴</button></td>
              </tr>
            `).join("") || `<tr><td colspan="5">暂无待支付账单</td></tr>`}</tbody>
          </table>
        ` : loginHint()}
      </div>
      <div class="card">
        <h2>交易流水</h2>
        ${state.user ? `
          <table>
            <thead><tr><th>流水号</th><th>类型</th><th>金额</th><th>余额</th><th>说明</th><th>时间</th></tr></thead>
            <tbody>${state.transactions.map((item) => `
              <tr>
                <td>${item.transactionId}</td>
                <td><span class="status ${item.status}">${statusText(item.type)}</span></td>
                <td>${money(item.amount)}</td>
                <td>${money(item.balanceAfter)}</td>
                <td>${item.note || "-"}</td>
                <td>${new Date(item.createdAt).toLocaleString()}</td>
              </tr>
            `).join("")}</tbody>
          </table>
        ` : loginHint()}
      </div>
      <div class="card">
        <h2>支付闭环说明</h2>
        <p>系统在开始充电时检查钱包余额并记录预授权流水；用户停止充电后根据功率、电量、电价、服务费和最低扣费生成最终账单，再写入扣费流水，保证订单、账单和钱包余额可追溯。</p>
      </div>
    </section>
  `;
}

function renderTickets() {
  app.innerHTML = `
    <section class="grid cols-2">
      <div class="card">
        <h2>上报故障 / 违规占位</h2>
        ${state.user ? `
          <form class="form" id="ticketForm">
            <div class="row">
              <select name="pileId">${state.piles.map((pile) => `<option value="${pile.pileId}">${pile.pileId} · ${pile.name}</option>`).join("")}</select>
              <select name="type"><option value="fault">设备故障</option><option value="occupation">违规占位</option></select>
            </div>
            <textarea name="content" placeholder="描述现场情况、车牌、故障表现或证据说明"></textarea>
            <input name="evidenceUrl" placeholder="证据图片 URL（演示）" />
            <button class="primary">提交工单</button>
          </form>
        ` : loginHint()}
      </div>
      <div class="card">
        <h2>我的工单</h2>
        <table>
          <thead><tr><th>编号</th><th>类型/设备</th><th>状态</th><th>证据</th><th>处理结果</th></tr></thead>
          <tbody>${state.tickets.map((ticket) => `
            <tr>
              <td>${ticket.ticketId}</td>
              <td>${ticket.type}<br><span class="muted">${ticket.pileId}</span></td>
              <td><span class="status ${ticket.status}">${statusText(ticket.status)}</span><br><span class="muted">${statusText(ticket.reviewStatus || "pending")}</span></td>
              <td>${ticket.evidenceUrl ? `<a href="${ticket.evidenceUrl}" target="_blank" rel="noreferrer">查看证据</a>` : "-"}</td>
              <td>${ticket.result || "-"}<br><span class="muted">${ticket.reviewNote || ""}${ticket.linkedMaintenanceId ? `<br>维护单：${ticket.linkedMaintenanceId}` : ""}${ticket.linkedAlertId ? `<br>告警：${ticket.linkedAlertId}` : ""}</span></td>
            </tr>
          `).join("")}</tbody>
        </table>
      </div>
    </section>
  `;
}

function renderNotifications() {
  const unread = state.notifications.filter((item) => !item.read).length;
  app.innerHTML = `
    <section class="grid cols-2">
      <div class="card">
        <h2>通知中心</h2>
        ${state.user ? `
          <div class="toolbar">
            <span class="status ${unread ? "warning" : "success"}">未读 ${unread}</span>
            <button data-read-notifications="">全部标为已读</button>
          </div>
          <table>
            <thead><tr><th>标题</th><th>类型</th><th>状态</th><th>时间</th></tr></thead>
            <tbody>${state.notifications.map((item) => `
              <tr>
                <td>${item.title}<br><span class="muted">${item.content}</span></td>
                <td>${item.type}</td>
                <td><span class="status ${item.read ? "success" : "warning"}">${item.read ? "已读" : "未读"}</span></td>
                <td>${new Date(item.createdAt).toLocaleString()}</td>
              </tr>
            `).join("")}</tbody>
          </table>
        ` : loginHint()}
      </div>
      <div class="card">
        <h2>信用记录</h2>
        ${state.user ? `
          <div class="metric">
            <div>
              <small>当前信用分</small><br>
              <b>${state.user.creditScore}</b>
              <p>低于 ${state.settings?.reservationCreditThreshold || 70} 分将限制预约。违规占位工单核实后会扣减信用分。</p>
            </div>
          </div>
          <table>
            <thead><tr><th>变化</th><th>原因</th><th>处理后</th><th>时间</th></tr></thead>
            <tbody>${state.creditRecords.map((item) => `
              <tr>
                <td>${Number(item.delta) > 0 ? "+" : ""}${item.delta}</td>
                <td>${item.reason}</td>
                <td>${item.scoreAfter}</td>
                <td>${new Date(item.createdAt).toLocaleString()}</td>
              </tr>
            `).join("")}</tbody>
          </table>
        ` : loginHint()}
      </div>
    </section>
  `;
}

function renderProfile() {
  app.innerHTML = `
    <section class="grid cols-2">
      <div class="card">
        <h2>登录 / 注册</h2>
        <form class="form" id="loginForm">
          <input name="account" placeholder="账号或手机号，例如 student / admin" required />
          <input name="password" type="password" placeholder="密码，例如 123456 / admin123" required />
          <button class="primary">登录</button>
        </form>
      </div>
      <div class="card">
        <h2>手机号快捷登录</h2>
        <form class="form" id="smsCodeForm">
          <input name="phone" placeholder="手机号，例如 13800138008" required />
          <button>获取演示验证码</button>
        </form>
        <form class="form" id="phoneLoginForm">
          <div class="row">
            <input name="phone" placeholder="手机号" required />
            <input name="code" placeholder="验证码" required />
          </div>
          <input name="nickname" placeholder="昵称，可选" />
          <button class="primary">手机号登录/注册</button>
        </form>
        <p class="muted">演示环境会在提示中返回验证码；正式部署时可替换为短信服务。</p>
      </div>
      <div class="card">
        <h2>智慧韩园统一认证</h2>
        <form class="form" id="campusSsoForm">
          <div class="row">
            <input name="campusId" placeholder="学工号，例如 20260001" required />
            <input name="phone" placeholder="绑定手机号" required />
          </div>
          <input name="nickname" placeholder="姓名/昵称" />
          <input name="campusToken" value="HSTU-DEMO" placeholder="演示票据 HSTU-DEMO" required />
          <button class="primary">一键认证登录</button>
        </form>
      </div>
      <div class="card">
        <h2>注册校园用户</h2>
        <form class="form" id="registerForm">
          <div class="row"><input name="username" placeholder="用户名" required /><input name="phone" placeholder="手机号" required /></div>
          <input name="nickname" placeholder="昵称" />
          <input name="password" type="password" placeholder="密码" required />
          <textarea name="description" placeholder="个人描述"></textarea>
          <button>注册并登录</button>
        </form>
      </div>
      ${state.user ? `
        <div class="card">
          <h2>个人信息</h2>
          <form class="form" id="profileForm">
            <input name="nickname" value="${state.user.nickname || ""}" placeholder="昵称" />
            <input name="phone" value="${state.user.phone || ""}" placeholder="手机号" />
            <textarea name="description" placeholder="个人描述">${state.user.description || ""}</textarea>
            <div class="row">
              <input name="oldPassword" type="password" autocomplete="current-password" placeholder="原密码（改密时必填）" />
              <input name="newPassword" type="password" autocomplete="new-password" placeholder="新密码，至少 6 位" />
            </div>
            <input name="confirmPassword" type="password" autocomplete="new-password" placeholder="再次输入新密码" />
            <button>保存修改</button>
          </form>
        </div>
        <div class="card">
          <h2>车辆档案</h2>
          ${renderVehicleList()}
          <form class="form" id="vehicleForm">
            <div class="row">
              <input name="name" placeholder="车辆名称，如 小牛电动车" required />
              <input name="plateNo" placeholder="车牌/车贴编号，可选" />
            </div>
            <div class="row">
              <input name="batteryKwh" type="number" min="0.1" step="0.1" placeholder="电池容量 kWh" required />
              <select name="isDefault">
                <option value="">普通车辆</option>
                <option value="true">设为默认</option>
              </select>
            </div>
            <button class="primary">添加车辆</button>
          </form>
        </div>
        <div class="card">
          <h2>充电方案预设</h2>
          ${renderChargingPresetList()}
          <form class="form" id="presetForm">
            <div class="row">
              <input name="name" placeholder="方案名称，如 午休补电" required />
              <select name="mode">
                <option value="time">按时长</option>
                <option value="energy">按电量</option>
                <option value="full">充满即停</option>
              </select>
            </div>
            <div class="row">
              <input name="targetMinutes" type="number" min="1" step="1" placeholder="目标时长（分钟）" />
              <input name="targetKwh" type="number" min="0.1" step="0.1" placeholder="目标电量（kWh）" />
            </div>
            <div class="row">
              <input name="targetPercent" type="number" min="1" max="100" step="1" placeholder="目标电量百分比" />
              <input name="preauthAmount" type="number" min="0.5" step="0.01" placeholder="预授权金额，可选" />
            </div>
            <select name="isDefault">
              <option value="">普通方案</option>
              <option value="true">设为默认</option>
            </select>
            <button class="primary">添加方案</button>
          </form>
        </div>` : ""}
    </section>
  `;
}

function renderAdmin() {
  if (state.user?.role !== "admin") {
    app.innerHTML = `<section class="card"><h2>后台管理</h2><p>需要管理员账号登录。</p></section>`;
    return;
  }
  const stats = state.adminStats || {};
  const report = state.adminReport || { totals: {}, byPile: [], byArea: [] };
  app.innerHTML = `
    <section class="grid cols-4">
      ${metric("总收入", money(stats.summary?.revenueToday || 0), "已完成订单金额")}
      ${metric("总电量", `${Number(stats.summary?.energyToday || 0).toFixed(2)} kWh`, "已结算电量")}
      ${metric("设备告警", stats.summary?.alertCount || 0, "需关注的运行事件")}
      ${metric("维护记录", stats.summary?.maintenanceCount || 0, "巡检与维修台账")}
    </section>
    <section class="card">
      <h2>运营周报</h2>
      <div class="grid cols-4">
        ${metric("周实收", money(report.totals?.revenue || 0), `退款 ${money(report.totals?.refundAmount || 0)}`)}
        ${metric("周订单", report.totals?.orders || 0, `${report.totals?.energyKwh || 0} kWh · ${report.totals?.durationMinutes || 0} 分钟`)}
        ${metric("预约/爽约", `${report.totals?.reservations || 0}/${report.totals?.noShows || 0}`, "预约总数 / 爽约释放")}
        ${metric("申诉/工单", `${report.totals?.appeals || 0}/${report.totals?.tickets || 0}`, `待处理申诉 ${report.totals?.pendingAppeals || 0} · 利用率 ${report.totals?.utilizationPercent || 0}%`)}
        ${metric("充后占位", report.totals?.postChargeOverstays || 0, "超时未确认挪车订单")}
      </div>
      <div class="grid cols-2">
        <div>
          <h3>区域收入</h3>
          <table><thead><tr><th>区域</th><th>订单</th><th>电量</th><th>实收</th></tr></thead>
          <tbody>${(report.byArea || []).map((row) => `<tr><td>${row.area}</td><td>${row.sessions}</td><td>${Number(row.energyKwh || 0).toFixed(2)} kWh</td><td>${money(row.revenue)}</td></tr>`).join("") || `<tr><td colspan="4">暂无本周期数据</td></tr>`}</tbody></table>
        </div>
        <div>
          <h3>设备收入排行</h3>
          <table><thead><tr><th>设备</th><th>订单</th><th>电量</th><th>实收/退款</th></tr></thead>
          <tbody>${(report.byPile || []).slice(0, 6).map((row) => `<tr><td>${row.name}<br><span class="muted">${row.pileId}</span></td><td>${row.sessions}</td><td>${Number(row.energyKwh || 0).toFixed(2)} kWh</td><td>${money(row.revenue)}<br><span class="muted">退 ${money(row.refundAmount)}</span></td></tr>`).join("") || `<tr><td colspan="4">暂无本周期数据</td></tr>`}</tbody></table>
        </div>
      </div>
    </section>
    <section class="grid cols-2">
      <div class="card">
        <h2>用户管理</h2>
        <table><thead><tr><th>用户</th><th>角色</th><th>状态</th><th>信用</th><th>操作</th></tr></thead>
        <tbody>${state.users.map((user) => `
          <tr>
            <td>${user.nickname}<br><span class="muted">${user.username} / ${user.phone}</span></td>
            <td>${user.role}</td>
            <td><span class="status ${user.status}">${statusText(user.status)}</span></td>
            <td>${user.creditScore}</td>
            <td>
              <div class="actions">
                ${user.status !== "deleted" && user.role !== "admin" ? `<button data-toggle-user="${user.userId}">${user.status === "active" ? "封禁" : "恢复"}</button>` : "-"}
                ${user.status !== "deleted" && user.role !== "admin" ? `<button class="danger" data-delete-user="${user.userId}">销号</button>` : ""}
              </div>
            </td>
          </tr>
        `).join("")}</tbody></table>
      </div>
      <div class="card">
        <h2>新增充电桩</h2>
        <form class="form" id="pileForm">
          <div class="row"><input name="pileId" placeholder="编号，如 HS-GATE-005" /><input name="name" placeholder="名称" required /></div>
          <div class="row"><input name="area" placeholder="区域" /><input name="location" placeholder="位置" /></div>
          <div class="row"><input name="powerKw" type="number" step="0.1" placeholder="功率 kW" /><input name="pricePerKwh" type="number" step="0.01" placeholder="单价" /></div>
          <div class="row"><input name="lat" type="number" step="0.000001" placeholder="纬度" /><input name="lng" type="number" step="0.000001" placeholder="经度" /></div>
          <div class="row"><input name="connectors" type="number" min="1" placeholder="接口总数" /><input name="availableConnectors" type="number" min="0" placeholder="可用接口" /></div>
          <div class="row"><input name="queueLength" type="number" min="0" placeholder="排队人数" /><select name="status"><option value="available">空闲</option><option value="occupied">占用</option><option value="fault">故障</option><option value="offline">离线</option></select></div>
          <button class="primary">新增设备</button>
        </form>
      </div>
      <div class="card">
        <h2>设备维护</h2>
        ${renderPileTable(state.piles, { admin: true })}
      </div>
      <div class="card">
        <h2>工单处理</h2>
        <table><thead><tr><th>编号</th><th>内容/证据</th><th>状态</th><th>处理</th><th>操作</th></tr></thead>
        <tbody>${state.tickets.map((ticket) => `
          <tr>
            <td>${ticket.ticketId}</td>
            <td>${ticket.pileId}<br>${ticket.content}<br>${ticket.evidenceUrl ? `<a href="${ticket.evidenceUrl}" target="_blank" rel="noreferrer">查看证据</a>` : `<span class="muted">无证据链接</span>`}</td>
            <td><span class="status ${ticket.status}">${statusText(ticket.status)}</span><br><span class="muted">${statusText(ticket.reviewStatus || "pending")}</span></td>
            <td>${ticket.result || "-"}<br><span class="muted">${ticket.reviewNote || ""}${ticket.processedAt ? `<br>${new Date(ticket.processedAt).toLocaleString()}` : ""}${ticket.linkedMaintenanceId ? `<br>维护单：${ticket.linkedMaintenanceId}` : ""}${ticket.linkedAlertId ? `<br>告警：${ticket.linkedAlertId}` : ""}</span></td>
            <td><button data-process="${ticket.ticketId}">处理</button></td>
          </tr>
        `).join("")}</tbody></table>
      </div>
      <div class="card">
        <h2>活动充电会话</h2>
        <table><thead><tr><th>订单</th><th>用户/设备</th><th>目标</th><th>实时进度</th><th>操作</th></tr></thead>
        <tbody>${state.sessions.map((session) => {
          const owner = state.users.find((user) => user.userId === session.userId);
          return `
            <tr>
              <td>${session.orderId}<br><span class="muted">${modeText(session.mode)}</span></td>
              <td>${owner?.nickname || session.userId}<br><span class="muted">${session.pile?.name || session.pileId}</span></td>
              <td>${session.estimatedMinutes || 0} 分钟<br><span class="muted">${Number(session.estimatedEnergyKwh || 0).toFixed(2)} kWh / ${money(session.estimatedAmount)}</span></td>
              <td>${renderProgress(session.projection)}</td>
              <td><button class="danger" data-emergency-stop="${session.orderId}">紧急停止</button></td>
            </tr>
          `;
        }).join("") || `<tr><td colspan="5">暂无活动会话</td></tr>`}</tbody></table>
      </div>
      <div class="card">
        <h2>订单异常处理</h2>
        <form class="form" id="orderIssueForm">
          <select name="orderId" required>
            ${state.orders
              .filter((order) => order.status === "completed")
              .map((order) => `<option value="${order.orderId}">${order.orderId} · ${order.pileId} · ${paymentText(order.paymentStatus)} · ${money(order.amount)}</option>`)
              .join("")}
          </select>
          <div class="row">
            <select name="issueStatus">
              <option value="flagged">标记异常</option>
              <option value="resolved">已处理</option>
              <option value="refunded">退款处理</option>
            </select>
            <input name="refundAmount" type="number" min="0" step="0.01" placeholder="退款金额，标记异常可填 0" />
          </div>
          <textarea name="reason" placeholder="处理原因，例如重复扣费、设备中断、用户申诉已核实"></textarea>
          <button class="primary">提交处理</button>
        </form>
        <table>
          <thead><tr><th>订单</th><th>用户/设备</th><th>支付</th><th>金额</th><th>申诉/异常处理</th></tr></thead>
          <tbody>${state.orders.slice(0, 8).map((order) => {
            const owner = state.users.find((user) => user.userId === order.userId);
            return `
              <tr>
                <td>${order.orderId}<br><span class="muted">${new Date(order.createdAt).toLocaleString()}</span></td>
                <td>${owner?.nickname || order.userId}<br><span class="muted">${order.pile?.name || order.pileId}</span></td>
                <td><span class="status ${order.paymentStatus || "info"}">${paymentText(order.paymentStatus)}</span></td>
                <td>${money(order.amount)}${order.refundAmount ? `<br><span class="muted">已退 ${money(order.refundAmount)}</span>` : ""}</td>
                <td>
                  ${order.appealStatus ? `<span class="status ${order.appealStatus}">${appealText(order.appealStatus)}</span><br><span class="muted">${order.appealReason || "-"}</span>${order.appealEvidenceUrl ? `<br><span class="muted">${order.appealEvidenceUrl}</span>` : ""}<br>` : ""}
                  ${issueText(order.issueStatus)}<br><span class="muted">${order.issueReason || "-"}</span>
                </td>
              </tr>
            `;
          }).join("") || `<tr><td colspan="5">暂无订单</td></tr>`}</tbody>
        </table>
      </div>
      <div class="card">
        <h2>违规占位处罚</h2>
        <form class="form" id="processTicketForm">
          <div class="row">
            <select name="ticketId">${state.tickets.map((ticket) => `<option value="${ticket.ticketId}">${ticket.ticketId} · ${ticket.type} · ${ticket.pileId}</option>`).join("")}</select>
            <select name="penaltyUserId">
              <option value="">不扣分</option>
              ${state.users.filter((user) => user.role !== "admin").map((user) => `<option value="${user.userId}">${user.nickname} · ${user.phone}</option>`).join("")}
            </select>
          </div>
          <div class="row">
            <select name="reviewStatus"><option value="verified">已核实</option><option value="rejected">证据不足驳回</option><option value="pending">继续跟进</option></select>
            <input name="reviewNote" placeholder="审核备注，例如 证据清晰、已电话确认" />
          </div>
          <div class="row">
            <input name="creditDelta" type="number" step="1" value="-10" placeholder="信用分变化，例如 -10" />
            <input name="creditReason" placeholder="扣分原因，例如 违规占位已核实" />
          </div>
          <textarea name="result" placeholder="处理结果说明">已核实并完成处理</textarea>
          <button class="primary">处理工单</button>
        </form>
      </div>
      <div class="card">
        <h2>计费与预约规则</h2>
        <form class="form" id="settingsForm">
          <div class="row">
            <input name="pricePerKwh" type="number" step="0.01" value="${state.settings?.pricePerKwh ?? ""}" placeholder="电价 元/kWh" />
            <input name="serviceFee" type="number" step="0.01" value="${state.settings?.serviceFee ?? ""}" placeholder="服务费" />
          </div>
          <div class="row">
            <input name="minCharge" type="number" step="0.01" value="${state.settings?.minCharge ?? ""}" placeholder="最低扣费" />
            <input name="defaultPreauthAmount" type="number" step="0.01" value="${state.settings?.defaultPreauthAmount ?? ""}" placeholder="默认预授权" />
          </div>
          <div class="row">
            <input name="reservationCreditThreshold" type="number" step="1" value="${state.settings?.reservationCreditThreshold ?? ""}" placeholder="预约信用阈值" />
            <input name="campusName" value="${state.settings?.campusName || ""}" placeholder="校园名称" />
          </div>
          <div class="row">
            <input name="reservationHoldMinutes" type="number" step="1" value="${state.settings?.reservationHoldMinutes ?? ""}" placeholder="预约保留分钟数" />
            <input name="reservationNoShowCreditDelta" type="number" step="1" value="${state.settings?.reservationNoShowCreditDelta ?? ""}" placeholder="爽约信用分变化" />
          </div>
          <div class="row">
            <input name="postChargeMoveGraceMinutes" type="number" step="1" min="1" value="${state.settings?.postChargeMoveGraceMinutes ?? ""}" placeholder="充后挪车宽限分钟数" />
            <input name="postChargeOverstayCreditDelta" type="number" step="1" value="${state.settings?.postChargeOverstayCreditDelta ?? ""}" placeholder="充后占位信用分变化" />
          </div>
          <input name="maxCampusLoadKw" type="number" step="0.1" min="0" value="${state.settings?.maxCampusLoadKw ?? ""}" placeholder="校园总负载上限 kW，填 0 表示不限" />
          <div class="row">
            <input name="maxActiveReservationsPerUser" type="number" step="1" min="1" value="${state.settings?.maxActiveReservationsPerUser ?? ""}" placeholder="每人有效预约上限" />
            <input name="maxQueueLengthPerPile" type="number" step="1" min="1" value="${state.settings?.maxQueueLengthPerPile ?? ""}" placeholder="单桩队列上限" />
          </div>
          <input name="offlineThresholdMinutes" type="number" step="1" value="${state.settings?.offlineThresholdMinutes ?? ""}" placeholder="设备离线判定分钟数" />
          <button class="primary">保存规则</button>
        </form>
      </div>
      <div class="card">
        <h2>发布运行告警</h2>
        <form class="form" id="alertForm">
          <div class="row">
            <select name="level"><option value="warning">警告</option><option value="critical">严重</option><option value="info">提示</option></select>
            <input name="title" placeholder="告警标题" required />
          </div>
          <textarea name="content" placeholder="告警内容，例如 某区域队列过长或设备心跳异常"></textarea>
          <button>发布告警</button>
        </form>
      </div>
      <div class="card">
        <h2>新增维护记录</h2>
        <form class="form" id="maintenanceForm">
          <div class="row">
            <select name="pileId">${state.piles.map((pile) => `<option value="${pile.pileId}">${pile.pileId} · ${pile.name}</option>`).join("")}</select>
            <select name="type"><option value="inspection">例行巡检</option><option value="fault-check">故障排查</option><option value="repair">维修完成</option></select>
          </div>
          <div class="row">
            <select name="nextStatus"><option value="">不改变状态</option><option value="available">恢复空闲</option><option value="fault">标记故障</option><option value="occupied">标记占用</option></select>
            <input name="content" placeholder="维护说明" />
          </div>
          <button>记录维护</button>
        </form>
      </div>
      <div class="card">
        <h2>区域设备统计</h2>
        <table><thead><tr><th>区域</th><th>总数</th><th>空闲</th><th>占用</th><th>故障</th><th>离线</th></tr></thead>
        <tbody>${(stats.byArea || []).map((row) => `<tr><td>${row.area}</td><td>${row.total}</td><td>${row.available}</td><td>${row.occupied}</td><td>${row.fault}</td><td>${row.offline || 0}</td></tr>`).join("")}</tbody></table>
      </div>
      <div class="card">
        <h2>设备评分分析</h2>
        <table><thead><tr><th>设备</th><th>评分</th><th>低分</th><th>最近反馈</th></tr></thead>
        <tbody>${(stats.reviewByPile || []).map((row) => `
          <tr>
            <td>${row.name}<br><span class="muted">${row.pileId} / ${row.area}</span></td>
            <td>${Number(row.avgRating || 0).toFixed(1)} 星<br><span class="muted">${row.count} 条评价</span></td>
            <td><span class="status ${row.lowRatingCount ? "warning" : "success"}">${row.lowRatingCount || 0} 条</span></td>
            <td>${(row.latest || []).map((item) => `<p>${item.rating} 星 ${item.content || "无文字评价"}<br><span class="muted">${(item.tags || []).join("、")}</span></p>`).join("") || "-"}</td>
          </tr>
        `).join("") || `<tr><td colspan="4">暂无评价数据</td></tr>`}</tbody></table>
      </div>
      <div class="card">
        <h2>数据导出与设备心跳</h2>
        <p>导出 CSV 用于课程演示、运营台账和后续数据分析。模拟心跳用于验证物联网状态上报和告警链路。</p>
        <div class="actions">
          <button class="primary" data-simulate-heartbeat="">模拟全量心跳</button>
          <button data-export="orders">导出订单</button>
          <button data-export="piles">导出设备</button>
          <button data-export="transactions">导出流水</button>
          <button data-export="reservations">导出预约</button>
          <button data-export="tickets">导出工单</button>
          <button data-export="telemetry">导出遥测</button>
          <button data-export="reviews">导出评价</button>
        </div>
      </div>
      <div class="card">
        <h2>维护台账</h2>
        <table><thead><tr><th>编号</th><th>设备</th><th>类型</th><th>内容</th><th>状态同步</th><th>时间</th></tr></thead>
        <tbody>${state.maintenanceLogs.map((item) => `<tr><td>${item.maintenanceId}</td><td>${item.pileId}</td><td>${item.type}</td><td>${item.content}</td><td>${item.nextStatus ? `${statusText(item.previousStatus)} -> ${statusText(item.nextStatus)}<br><span class="muted">接口 ${item.previousAvailableConnectors ?? "-"} -> ${item.availableConnectorsAfter ?? "-"}</span>` : "-"}</td><td>${new Date(item.createdAt).toLocaleString()}</td></tr>`).join("")}</tbody></table>
      </div>
      <div class="card">
        <h2>审计日志</h2>
        <table><thead><tr><th>动作</th><th>对象</th><th>说明</th><th>时间</th></tr></thead>
        <tbody>${state.auditLogs.slice(0, 20).map((item) => `<tr><td>${item.action}<br><span class="muted">${item.actorId}</span></td><td>${item.targetType}:${item.targetId}</td><td>${item.detail || "-"}</td><td>${new Date(item.createdAt).toLocaleString()}</td></tr>`).join("")}</tbody></table>
      </div>
      <div class="card">
        <h2>信用台账</h2>
        <table><thead><tr><th>用户</th><th>变化</th><th>原因</th><th>处理后</th><th>时间</th></tr></thead>
        <tbody>${state.creditRecords.slice(0, 20).map((item) => `<tr><td>${item.user?.nickname || item.userId}</td><td>${Number(item.delta) > 0 ? "+" : ""}${item.delta}</td><td>${item.reason}</td><td>${item.scoreAfter}</td><td>${new Date(item.createdAt).toLocaleString()}</td></tr>`).join("")}</tbody></table>
      </div>
    </section>
  `;
}

function loginHint() {
  return `<p>请先到“个人中心”登录。演示账号：student / 123456，管理员：admin / admin123。</p><button data-view="profile">去登录</button>`;
}

async function showPileDetail(pileId) {
  const fallback = state.piles.find((item) => item.pileId === pileId);
  if (!fallback) return;
  $("#modalBody").innerHTML = `<h2>${fallback.name}</h2><p>正在加载设备实时详情...</p>`;
  $("#modal").showModal();
  let pile;
  try {
    pile = await api(`/api/piles/${pileId}`);
  } catch (error) {
    $("#modalBody").innerHTML = `<h2>${fallback.name}</h2><p>${error.message}</p>`;
    toast(error.message);
    return;
  }
  const reservations = pile.reservations || [];
  const telemetry = pile.telemetry || [];
  const connectorStates = pile.connectorStates || [];
  $("#modalBody").innerHTML = `
    <h2>${pile.name}</h2>
    <p>${pile.location}</p>
    <table>
      <tr><th>编号</th><td>${pile.pileId}</td></tr>
      <tr><th>状态</th><td><span class="status ${pile.status}">${statusText(pile.status)}</span></td></tr>
      <tr><th>接口</th><td>${pile.availableConnectors}/${pile.connectors} 可用</td></tr>
      <tr><th>队列</th><td>${pile.queueLength} 人</td></tr>
      <tr><th>功率/单价</th><td>${pile.powerKw} kW · ${money(pile.pricePerKwh)}/kWh</td></tr>
      <tr><th>评分</th><td>${ratingText(pile.reviewSummary)}</td></tr>
      <tr><th>常用</th><td>${pile.favoriteCount || 0} 人设为常用${pile.isFavorite ? " · 我的常用" : ""}</td></tr>
      <tr><th>最后心跳</th><td>${pile.lastHeartbeat ? new Date(pile.lastHeartbeat).toLocaleString() : "-"}</td></tr>
    </table>
    <h3>接口状态</h3>
    <table>
      <thead><tr><th>接口</th><th>状态</th><th>关联订单</th><th>开始时间</th></tr></thead>
      <tbody>${connectorStates.map((item) => `
        <tr>
          <td>${item.connectorNo}号接口</td>
          <td><span class="status ${item.status}">${statusText(item.status)}</span></td>
          <td>${item.orderId || "-"}${item.userId ? `<br><span class="muted">${item.userId}</span>` : ""}</td>
          <td>${item.startedAt ? new Date(item.startedAt).toLocaleString() : "-"}</td>
        </tr>
      `).join("") || `<tr><td colspan="4">暂无接口数据</td></tr>`}</tbody>
    </table>
    ${pile.activeOrder ? `
      <h3>当前充电会话</h3>
      <table>
        <tr><th>订单</th><td>${pile.activeOrder.orderId}</td></tr>
        <tr><th>接口</th><td>${pile.activeOrder.connectorNo || "-"}号接口</td></tr>
        <tr><th>用户</th><td>${pile.activeOrder.userId}</td></tr>
        <tr><th>模式</th><td>${modeText(pile.activeOrder.mode)}</td></tr>
        <tr><th>开始时间</th><td>${new Date(pile.activeOrder.startTime).toLocaleString()}</td></tr>
      </table>
    ` : ""}
    <h3>预约队列</h3>
    <table>
      <thead><tr><th>预约号</th><th>用户</th><th>队列</th><th>保留时间</th></tr></thead>
      <tbody>${reservations.map((item) => `
        <tr>
          <td>${item.reservationId}</td>
          <td>${item.user?.nickname || item.userId}<br><span class="muted">${item.userId}</span></td>
          <td>第 ${item.queuePosition || "-"} 位<br><span class="muted">预计等待 ${item.estimatedWaitMinutes || 0} 分钟</span>${item.readyNotifiedAt ? `<br><span class="status success">已到号</span>` : ""}</td>
          <td>${new Date(item.reservationTime).toLocaleString()}${item.expiresAt ? `<br><span class="muted">剩余 ${item.remainingHoldMinutes} 分钟</span>` : ""}</td>
        </tr>
      `).join("") || `<tr><td colspan="4">暂无有效预约</td></tr>`}</tbody>
    </table>
    <h3>最近遥测</h3>
    <table>
      <thead><tr><th>状态</th><th>功率</th><th>温度</th><th>时间</th></tr></thead>
      <tbody>${telemetry.slice(0, 5).map((item) => `
        <tr>
          <td><span class="status ${item.status}">${statusText(item.status)}</span></td>
          <td>${Number(item.powerKw || 0).toFixed(2)} kW</td>
          <td>${item.temperature} °C</td>
          <td>${new Date(item.createdAt).toLocaleString()}</td>
        </tr>
      `).join("") || `<tr><td colspan="4">暂无遥测记录</td></tr>`}</tbody>
    </table>
    ${(pile.reviewSummary?.latest || []).length ? `
      <h3>最近评价</h3>
      <div class="review-list">
        ${pile.reviewSummary.latest.map((item) => `<p><strong>${item.rating} 星</strong> ${item.content || "无文字评价"}<br><span class="muted">${(item.tags || []).join("、")}</span></p>`).join("")}
      </div>
    ` : ""}
    <div class="actions">
      <button class="primary" data-reserve="${pile.pileId}">预约</button>
      <button data-navto="${pile.pileId}">导航</button>
      ${favoriteButton(pile)}
      ${state.user && pile.isAvailabilitySubscribed ? `<button data-cancel-availability="${pile.pileId}">取消可用提醒</button>` : ""}
      ${state.user && !pile.isAvailabilitySubscribed && (pile.status !== "available" || Number(pile.availableConnectors || 0) <= 0) ? `<button data-subscribe-availability="${pile.pileId}">可用时提醒</button>` : ""}
      ${!state.user ? `<button data-view="profile">登录后订阅提醒</button>` : ""}
      <button data-view="charge">扫码使用</button>
    </div>
  `;
}

function showPileEdit(pileId) {
  const pile = state.piles.find((item) => item.pileId === pileId);
  if (!pile) return;
  $("#modalBody").innerHTML = `
    <h2>编辑充电桩</h2>
    <form class="form" id="pileEditForm">
      <input name="pileId" value="${pile.pileId}" readonly />
      <div class="row">
        <input name="name" value="${pile.name || ""}" placeholder="名称" required />
        <input name="area" value="${pile.area || ""}" placeholder="区域" />
      </div>
      <input name="location" value="${pile.location || ""}" placeholder="位置" />
      <div class="row">
        <select name="status">
          <option value="available" ${pile.status === "available" ? "selected" : ""}>空闲</option>
          <option value="occupied" ${pile.status === "occupied" ? "selected" : ""}>占用</option>
          <option value="fault" ${pile.status === "fault" ? "selected" : ""}>故障</option>
          <option value="offline" ${pile.status === "offline" ? "selected" : ""}>离线</option>
        </select>
        <input name="queueLength" type="number" min="0" value="${pile.queueLength || 0}" placeholder="排队人数" />
      </div>
      <div class="row">
        <input name="powerKw" type="number" step="0.1" min="0.1" value="${pile.powerKw || 3.5}" placeholder="功率 kW" />
        <input name="pricePerKwh" type="number" step="0.01" min="0.01" value="${pile.pricePerKwh || 1.2}" placeholder="单价" />
      </div>
      <div class="row">
        <input name="connectors" type="number" min="1" value="${pile.connectors || 1}" placeholder="接口总数" />
        <input name="availableConnectors" type="number" min="0" value="${pile.availableConnectors || 0}" placeholder="可用接口" />
      </div>
      <div class="row">
        <input name="lat" type="number" step="0.000001" value="${pile.lat || 0}" placeholder="纬度" />
        <input name="lng" type="number" step="0.000001" value="${pile.lng || 0}" placeholder="经度" />
      </div>
      <div class="actions">
        <button class="primary">保存修改</button>
        <button type="button" onclick="document.querySelector('#modal').close()">取消</button>
      </div>
    </form>
  `;
  $("#modal").showModal();
}

async function showNavigation(pileId) {
  const route = await api(`/api/navigation/${pileId}`);
  $("#modalBody").innerHTML = `
    <h2>校园导航路线</h2>
    <p>${route.origin.name} → ${route.destination.name}</p>
    <table>
      <tr><th>目的地</th><td>${route.destination.location}</td></tr>
      <tr><th>距离</th><td>${route.distanceMeters} 米</td></tr>
      <tr><th>预计步行</th><td>${route.walkingMinutes} 分钟</td></tr>
      <tr><th>设备编号</th><td>${route.destination.pileId}</td></tr>
    </table>
    <h3>路线步骤</h3>
    <ol class="route-steps">
      ${route.steps.map((step) => `<li>${step}</li>`).join("")}
    </ol>
    <div class="actions">
      <button class="primary" data-detail="${route.destination.pileId}">查看设备</button>
      <button data-view="charge">到场扫码</button>
    </div>
  `;
  $("#modal").showModal();
}

async function showOrderReceipt(orderId) {
  $("#modalBody").innerHTML = `<h2>电子凭证</h2><p>正在生成订单凭证...</p>`;
  $("#modal").showModal();
  let receipt;
  try {
    receipt = await api(`/api/orders/${orderId}/receipt`);
  } catch (error) {
    $("#modalBody").innerHTML = `<h2>电子凭证</h2><p>${error.message}</p>`;
    toast(error.message);
    return;
  }
  const order = receipt.order || {};
  const pile = receipt.pile || order.pile || {};
  const transactions = receipt.transactions || [];
  const pricing = receipt.pricingSnapshot || {};
  const safety = receipt.safety || {};
  $("#modalBody").innerHTML = `
    <h2>${receipt.title || "电子凭证"}</h2>
    <p>${receipt.campusName || ""} · ${receipt.receiptId}</p>
    <table>
      <tr><th>订单号</th><td>${order.orderId}</td></tr>
      <tr><th>用户</th><td>${receipt.user?.nickname || receipt.user?.username || order.userId}<br><span class="muted">${order.userId}</span></td></tr>
      <tr><th>充电桩</th><td>${pile.name || order.pileId}<br><span class="muted">${order.pileId}</span></td></tr>
      <tr><th>充电模式</th><td>${modeText(order.mode)}</td></tr>
      <tr><th>开始/结束</th><td>${order.startTime ? new Date(order.startTime).toLocaleString() : "-"}<br>${order.endTime ? new Date(order.endTime).toLocaleString() : "-"}</td></tr>
      <tr><th>时长/电量</th><td>${receipt.totals?.durationMinutes || 0} 分钟 · ${Number(receipt.totals?.energyKwh || 0).toFixed(2)} kWh</td></tr>
      <tr><th>金额</th><td>应收 ${money(receipt.totals?.amount)} · 已付 ${money(receipt.totals?.paidAmount)} · 退款 ${money(receipt.totals?.refundAmount)} · 净额 ${money(receipt.totals?.netAmount)}</td></tr>
      <tr><th>支付状态</th><td><span class="status ${order.paymentStatus || "info"}">${paymentText(order.paymentStatus)}</span></td></tr>
      <tr><th>停止原因</th><td>${statusText(order.stopReason || "-")}</td></tr>
      <tr><th>生成时间</th><td>${new Date(receipt.generatedAt).toLocaleString()}</td></tr>
    </table>
    <h3>交易流水</h3>
    <table>
      <thead><tr><th>类型</th><th>金额</th><th>余额</th><th>时间</th></tr></thead>
      <tbody>${transactions.map((item) => `
        <tr>
          <td>${statusText(item.type)}<br><span class="muted">${item.transactionId}</span></td>
          <td>${money(item.amount)}</td>
          <td>${money(item.balanceAfter)}</td>
          <td>${new Date(item.createdAt).toLocaleString()}</td>
        </tr>
      `).join("") || `<tr><td colspan="4">暂无订单交易流水</td></tr>`}</tbody>
    </table>
    <h3>计费快照</h3>
    <table>
      <tr><th>电价</th><td>${money(pricing.pricePerKwh)}/kWh</td></tr>
      <tr><th>服务费</th><td>${money(pricing.serviceFee)}</td></tr>
      <tr><th>最低扣费</th><td>${money(pricing.minCharge)}</td></tr>
      <tr><th>预授权</th><td>${money(order.preauthAmount)}</td></tr>
    </table>
    ${safety.alertId || safety.telemetryId || safety.maintenanceId ? `
      <h3>安全停机追踪</h3>
      <table>
        <tr><th>告警</th><td>${safety.alertId || "-"}</td></tr>
        <tr><th>遥测</th><td>${safety.telemetryId || "-"}</td></tr>
        <tr><th>维护单</th><td>${safety.maintenanceId || "-"}</td></tr>
      </table>
    ` : ""}
    <div class="actions">
      <button class="primary" type="button" onclick="window.print()">打印凭证</button>
      <button type="button" onclick="document.querySelector('#modal').close()">关闭</button>
    </div>
  `;
}

async function reservePile(pileId) {
  if (!state.user) {
    state.view = "profile";
    render();
    return toast("请先登录后预约");
  }
  await api("/api/reservations", { method: "POST", body: JSON.stringify({ pileId }) });
  toast("预约成功，已加入队列");
  await loadData();
  render();
}

async function toggleFavoritePile(pileId) {
  if (!state.user) {
    state.view = "profile";
    render();
    return toast("请先登录后设置常用设备");
  }
  const result = await api(`/api/piles/${pileId}/favorite`, { method: "POST", body: JSON.stringify({}) });
  state.user = result.user;
  localStorage.setItem("chargeops_user", JSON.stringify(state.user));
  state.piles = state.piles.map((pile) => (pile.pileId === pileId ? { ...pile, ...result.pile } : pile));
  toast(result.isFavorite ? "已加入常用设备" : "已取消常用设备");
  await loadData();
  render();
  if ($("#modal").open) await showPileDetail(pileId);
}

function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

async function exportCsv(type) {
  const res = await fetch(`${API_BASE}/api/admin/export.csv?type=${encodeURIComponent(type)}`, { headers: headers() });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "导出失败");
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `chargeops-${type}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function estimateCharge(form) {
  const estimate = await api("/api/charging/estimate", { method: "POST", body: JSON.stringify(formData(form)) });
  state.chargeEstimate = estimate;
  const panel = $("#chargeEstimate");
  if (panel) panel.innerHTML = renderChargeEstimate(estimate);
  toast("费用预估已更新");
}

async function handleSubmit(event) {
  event.preventDefault();
  const form = event.target;
  try {
    if (form.dataset.reviewForm) {
      await api(`/api/orders/${form.dataset.reviewForm}/review`, { method: "POST", body: JSON.stringify(formData(form)) });
      toast("评价已提交");
      await loadData();
      render();
      return;
    }
    if (form.dataset.appealForm) {
      await api(`/api/orders/${form.dataset.appealForm}/appeal`, { method: "POST", body: JSON.stringify(formData(form)) });
      toast("订单申诉已提交");
      await loadData();
      render();
      return;
    }
    if (form.id === "loginForm") saveSession(await api("/api/auth/login", { method: "POST", body: JSON.stringify(formData(form)) }));
    if (form.id === "registerForm") saveSession(await api("/api/auth/register", { method: "POST", body: JSON.stringify(formData(form)) }));
    if (form.id === "smsCodeForm") {
      const data = await api("/api/auth/sms-code", { method: "POST", body: JSON.stringify(formData(form)) });
      toast(`演示验证码：${data.demoCode}`);
      return;
    }
    if (form.id === "phoneLoginForm") saveSession(await api("/api/auth/phone-login", { method: "POST", body: JSON.stringify(formData(form)) }));
    if (form.id === "campusSsoForm") saveSession(await api("/api/auth/campus-sso", { method: "POST", body: JSON.stringify(formData(form)) }));
    if (form.id === "profileForm") state.user = await api("/api/me", { method: "PATCH", body: JSON.stringify(formData(form)) });
    if (form.id === "vehicleForm") {
      const data = formData(form);
      data.isDefault = data.isDefault === "true";
      state.user = await api("/api/me/vehicles", { method: "POST", body: JSON.stringify(data) });
    }
    if (form.id === "presetForm") {
      const data = formData(form);
      data.isDefault = data.isDefault === "true";
      state.user = await api("/api/me/charging-presets", { method: "POST", body: JSON.stringify(data) });
    }
    if (form.id === "startForm") {
      await api("/api/charging/start", { method: "POST", body: JSON.stringify(formData(form)) });
      state.chargeEstimate = null;
    }
    if (form.id === "topupForm") await api("/api/wallet/topup", { method: "POST", body: JSON.stringify(formData(form)) });
    if (form.id === "ticketForm") await api("/api/tickets", { method: "POST", body: JSON.stringify(formData(form)) });
    if (form.id === "pileForm") await api("/api/admin/piles", { method: "POST", body: JSON.stringify(formData(form)) });
    if (form.id === "pileEditForm") {
      const data = formData(form);
      await api(`/api/admin/piles/${data.pileId}`, { method: "PATCH", body: JSON.stringify(data) });
      $("#modal").open && $("#modal").close();
    }
    if (form.id === "settingsForm") await api("/api/admin/settings", { method: "PATCH", body: JSON.stringify(formData(form)) });
    if (form.id === "alertForm") await api("/api/admin/alerts", { method: "POST", body: JSON.stringify(formData(form)) });
    if (form.id === "maintenanceForm") await api("/api/admin/maintenance", { method: "POST", body: JSON.stringify(formData(form)) });
    if (form.id === "orderIssueForm") {
      const data = formData(form);
      await api(`/api/admin/orders/${data.orderId}`, {
        method: "PATCH",
        body: JSON.stringify({
          issueStatus: data.issueStatus,
          refundAmount: Number(data.refundAmount || 0),
          reason: data.reason || "管理员异常订单处理"
        })
      });
    }
    if (form.id === "processTicketForm") {
      const data = formData(form);
      await api(`/api/admin/tickets/${data.ticketId}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: "processed",
          result: data.result,
          reviewStatus: data.reviewStatus || "verified",
          reviewNote: data.reviewNote || data.result,
          penaltyUserId: data.penaltyUserId || undefined,
          creditDelta: data.penaltyUserId ? Number(data.creditDelta || -10) : 0,
          creditReason: data.creditReason || data.result
        })
      });
    }
    if (state.user) localStorage.setItem("chargeops_user", JSON.stringify(state.user));
    toast("操作成功");
    await loadData();
    render();
  } catch (error) {
    toast(error.message);
  }
}

async function handleClick(event) {
  const target = event.target.closest("button, article");
  if (!target) return;
  const view = target.dataset.view;
  if (view) {
    state.view = view;
    $("#modal").open && $("#modal").close();
    render();
    return;
  }
  if (target.dataset.detail) await showPileDetail(target.dataset.detail);
  if (Object.hasOwn(target.dataset, "filter")) {
    state.statusFilter = target.dataset.filter;
    render();
  }
  if (target.dataset.reserve) await reservePile(target.dataset.reserve);
  if (target.dataset.favoritePile) await toggleFavoritePile(target.dataset.favoritePile);
  if (target.dataset.subscribeAvailability) {
    await api(`/api/piles/${target.dataset.subscribeAvailability}/availability-subscription`, { method: "POST", body: JSON.stringify({}) });
    toast("可用提醒已订阅");
    await loadData();
    render();
    if ($("#modal").open) await showPileDetail(target.dataset.subscribeAvailability);
    return;
  }
  if (target.dataset.cancelAvailability) {
    await api(`/api/piles/${target.dataset.cancelAvailability}/availability-subscription`, { method: "DELETE" });
    toast("可用提醒已取消");
    await loadData();
    render();
    if ($("#modal").open) await showPileDetail(target.dataset.cancelAvailability);
    return;
  }
  if (target.dataset.defaultVehicle) {
    state.user = await api(`/api/me/vehicles/${target.dataset.defaultVehicle}`, { method: "PATCH", body: JSON.stringify({ isDefault: true }) });
    localStorage.setItem("chargeops_user", JSON.stringify(state.user));
    toast("默认车辆已更新");
    await loadData();
    render();
    return;
  }
  if (target.dataset.deleteVehicle) {
    const vehicle = (state.user?.vehicles || []).find((item) => item.vehicleId === target.dataset.deleteVehicle);
    if (!confirm(`确认删除车辆档案 ${vehicle?.name || target.dataset.deleteVehicle}？`)) return;
    state.user = await api(`/api/me/vehicles/${target.dataset.deleteVehicle}`, { method: "DELETE" });
    localStorage.setItem("chargeops_user", JSON.stringify(state.user));
    toast("车辆档案已删除");
    await loadData();
    render();
    return;
  }
  if (target.dataset.defaultPreset) {
    state.user = await api(`/api/me/charging-presets/${target.dataset.defaultPreset}`, { method: "PATCH", body: JSON.stringify({ isDefault: true }) });
    localStorage.setItem("chargeops_user", JSON.stringify(state.user));
    toast("默认充电方案已更新");
    await loadData();
    render();
    return;
  }
  if (target.dataset.deletePreset) {
    const preset = (state.user?.chargingPresets || []).find((item) => item.presetId === target.dataset.deletePreset);
    if (!confirm(`确认删除充电方案 ${preset?.name || target.dataset.deletePreset}？`)) return;
    state.user = await api(`/api/me/charging-presets/${target.dataset.deletePreset}`, { method: "DELETE" });
    localStorage.setItem("chargeops_user", JSON.stringify(state.user));
    toast("充电方案已删除");
    await loadData();
    render();
    return;
  }
  if (Object.hasOwn(target.dataset, "estimateCharge")) {
    const form = $("#startForm");
    if (!form) return;
    await estimateCharge(form);
    return;
  }
  if (target.dataset.cancelReservation) {
    await api(`/api/reservations/${target.dataset.cancelReservation}`, { method: "DELETE" });
    toast("预约已取消");
    await loadData();
    render();
  }
  if (target.dataset.navto) await showNavigation(target.dataset.navto);
  if (target.dataset.receipt) await showOrderReceipt(target.dataset.receipt);
  if (Object.hasOwn(target.dataset, "readNotifications")) {
    await api("/api/notifications/read", { method: "POST", body: JSON.stringify({}) });
    toast("通知已全部标为已读");
    await loadData();
    render();
  }
  if (Object.hasOwn(target.dataset, "simulateHeartbeat")) {
    await api("/api/admin/simulate-heartbeat", { method: "POST", body: JSON.stringify({}) });
    toast("已模拟设备心跳上报");
    await loadData();
    render();
  }
  if (target.dataset.export) {
    await exportCsv(target.dataset.export);
    toast("CSV 已导出");
  }
  if (target.dataset.stop) {
    await api("/api/charging/stop", { method: "POST", body: JSON.stringify({ orderId: target.dataset.stop }) });
    toast("充电已停止，账单已生成");
    await loadData();
    render();
  }
  if (target.dataset.payOrder) {
    await api(`/api/orders/${target.dataset.payOrder}/pay`, { method: "POST", body: JSON.stringify({}) });
    toast("待支付账单已补缴");
    await loadData();
    render();
  }
  if (target.dataset.moveConfirm) {
    await api(`/api/orders/${target.dataset.moveConfirm}/move-confirm`, { method: "POST", body: JSON.stringify({}) });
    toast("已确认挪车");
    await loadData();
    render();
  }
  if (target.dataset.emergencyStop) {
    await api(`/api/admin/charging/${target.dataset.emergencyStop}/emergency-stop`, { method: "POST", body: JSON.stringify({}) });
    toast("已紧急停止充电会话");
    await loadData();
    render();
  }
  if (target.dataset.toggleUser) {
    const user = state.users.find((item) => item.userId === target.dataset.toggleUser);
    await api(`/api/admin/users/${user.userId}`, { method: "PATCH", body: JSON.stringify({ status: user.status === "active" ? "banned" : "active" }) });
    await loadData();
    render();
  }
  if (target.dataset.deleteUser) {
    const user = state.users.find((item) => item.userId === target.dataset.deleteUser);
    if (!confirm(`确认销号用户 ${user?.nickname || target.dataset.deleteUser}？历史订单和流水会保留用于审计。`)) return;
    await api(`/api/admin/users/${target.dataset.deleteUser}`, { method: "DELETE" });
    toast("用户已销号");
    await loadData();
    render();
  }
  if (target.dataset.pileStatus) {
    await api(`/api/admin/piles/${target.dataset.pileStatus}`, {
      method: "PATCH",
      body: JSON.stringify({ status: target.dataset.statusValue })
    });
    toast("设备状态已更新");
    await loadData();
    render();
  }
  if (target.dataset.editPile) showPileEdit(target.dataset.editPile);
  if (target.dataset.deletePile) {
    const pile = state.piles.find((item) => item.pileId === target.dataset.deletePile);
    if (!confirm(`确认删除设备 ${pile?.name || target.dataset.deletePile}？历史订单会保留设备编号。`)) return;
    await api(`/api/admin/piles/${target.dataset.deletePile}`, { method: "DELETE" });
    toast("设备已删除");
    await loadData();
    render();
  }
  if (target.dataset.process) {
    await api(`/api/admin/tickets/${target.dataset.process}`, { method: "PATCH", body: JSON.stringify({ status: "processed", reviewStatus: "verified", reviewNote: "管理员快速处理", result: "已核实并完成处理" }) });
    toast("工单已处理");
    await loadData();
    render();
  }
}

function render() {
  renderShell();
  const renderers = { dashboard: renderDashboard, map: renderMap, reservations: renderReservations, charge: renderCharge, wallet: renderWallet, orders: renderOrders, telemetry: renderTelemetry, notifications: renderNotifications, tickets: renderTickets, profile: renderProfile, admin: renderAdmin };
  renderers[state.view]?.();
}

$("#logoutBtn").addEventListener("click", logout);
$("#refreshBtn").addEventListener("click", async () => {
  await loadData();
  render();
});
$("#searchInput").addEventListener("input", (event) => {
  state.query = event.target.value;
  render();
});
document.addEventListener("submit", handleSubmit);
document.addEventListener("click", handleClick);
document.addEventListener("change", (event) => {
  if (event.target.id === "vehicleSelect") {
    const selected = event.target.selectedOptions[0];
    const batteryInput = $("#startForm input[name='batteryKwh']");
    if (batteryInput && selected?.dataset.battery) batteryInput.value = selected.dataset.battery;
  }
  if (event.target.id === "presetSelect") {
    const selected = event.target.selectedOptions[0];
    const form = $("#startForm");
    if (form && selected?.value) {
      form.elements.mode.value = selected.dataset.mode || "time";
      form.elements.targetMinutes.value = selected.dataset.targetMinutes || "";
      form.elements.targetKwh.value = selected.dataset.targetKwh || "";
      form.elements.targetPercent.value = selected.dataset.targetPercent || "";
      form.elements.preauthAmount.value = selected.dataset.preauth || "";
    }
  }
  if (event.target.id !== "vehicleSelect" && event.target.id !== "presetSelect") return;
  state.chargeEstimate = null;
  const panel = $("#chargeEstimate");
  if (panel) panel.innerHTML = renderChargeEstimate(null);
});

(async function boot() {
  render();
  await loadData();
  render();
})();
