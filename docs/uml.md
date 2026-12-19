# UML 基本模型

本文档对应 `report.txt` 中的系统 UML 基本模型、类的设计与实现、组件图和部署图。

## 用例图

```mermaid
flowchart LR
  Guest[游客]
  User[注册用户]
  Admin[管理员]

  UC1((浏览充电桩地图))
  UC2((查看充电桩状态))
  UC3((注册账号))
  UC4((登录系统))
  UC5((预约充电桩))
  UC6((导航到充电桩))
  UC6A((取消预约))
  UC6B((扫码核销预约))
  UC7((扫码使用充电桩))
  UC8((选择充电模式))
  UC9((发起/停止充电))
  UC10((查看订单账单))
  UC11((管理个人信息))
  UC12((上报故障/违规占位))
  UC13((管理用户))
  UC14((新增/编辑/删除充电桩))
  UC15((管理订单))
  UC16((处理工单))
  UC17((钱包充值与流水查询))
  UC18((配置计费规则))
  UC19((发布运行告警))
  UC20((记录维护台账))
  UC21((查看设备遥测))
  UC22((导出运营数据))
  UC23((查看通知))
  UC24((查看信用记录))
  UC25((执行信用处罚))
  UC26((查看审计日志))
  UC27((查看充电进度))
  UC28((紧急停止会话))
  UC29((目标达成自动结算))
  UC30((补缴待支付账单))
  UC31((预约超时过期))
  UC32((设备离线告警))
  UC33((评价订单))
  UC34((查看设备评分))
  UC35((处理异常订单))
  UC36((执行订单退款))
  UC37((手机号快捷登录))
  UC38((智慧韩园统一认证登录))
  UC39((查看订单电子凭证))
  UC40((收藏常用充电桩))
  UC41((接收队首到号提醒))
  UC42((提交订单申诉))
  UC43((查看运营报表))
  UC44((确认充后挪车))
  UC45((充后占位超时处罚))
  UC46((配置校园负载上限))
  UC47((查看智能推荐充电桩))
  UC48((管理车辆档案))
  UC49((管理充电方案预设))
  UC50((订阅设备可用提醒))

  Guest --> UC1
  Guest --> UC2
  Guest --> UC47
  Guest --> UC3
  Guest --> UC4
  Guest --> UC37
  Guest --> UC38
  User --> UC1
  User --> UC2
  User --> UC47
  User --> UC4
  User --> UC37
  User --> UC38
  User --> UC5
  User --> UC6A
  User --> UC6B
  User --> UC6
  User --> UC7
  User --> UC8
  User --> UC9
  User --> UC10
  User --> UC11
  User --> UC12
  User --> UC17
  User --> UC23
  User --> UC24
  User --> UC27
  User --> UC29
  User --> UC30
  User --> UC31
  User --> UC33
  User --> UC34
  User --> UC39
  User --> UC40
  User --> UC41
  User --> UC42
  User --> UC44
  User --> UC48
  User --> UC49
  User --> UC50
  Admin --> UC4
  Admin --> UC13
  Admin --> UC14
  Admin --> UC15
  Admin --> UC16
  Admin --> UC18
  Admin --> UC19
  Admin --> UC20
  Admin --> UC21
  Admin --> UC22
  Admin --> UC25
  Admin --> UC26
  Admin --> UC27
  Admin --> UC28
  Admin --> UC32
  Admin --> UC34
  Admin --> UC35
  Admin --> UC36
  Admin --> UC43
  Admin --> UC45
  Admin --> UC46
  Guest --> UC34
```

## 类图

```mermaid
classDiagram
  class User {
    +string userId
    +string username
    +string passwordHash
    +string phone
    +string status
    +number creditScore
    +number walletBalance
    +string[] favoritePileIds
    +object[] vehicles
    +object[] chargingPresets
    +string authProvider
    +string campusId
    +datetime deletedAt
    +string deletedBy
    +register()
    +login()
    +phoneLogin()
    +campusSsoLogin()
    +updateInfo()
    +changePassword()
    +addVehicle()
    +updateVehicle()
    +deleteVehicle()
    +setDefaultVehicle()
    +addChargingPreset()
    +updateChargingPreset()
    +deleteChargingPreset()
    +setDefaultChargingPreset()
    +favoritePile()
    +unfavoritePile()
    +banUser()
    +restoreUser()
    +deleteUser()
  }

  class Admin {
    +manageUsers()
    +managePiles()
    +manageOrders()
    +processTickets()
  }

  class Vehicle {
    +string vehicleId
    +string userId
    +string name
    +string plateNo
    +number batteryKwh
    +boolean isDefault
    +datetime createdAt
    +createVehicle()
    +updateVehicle()
    +deleteVehicle()
    +setDefault()
  }

  class ChargingPreset {
    +string presetId
    +string userId
    +string name
    +string mode
    +number targetMinutes
    +number targetKwh
    +number targetPercent
    +number preauthAmount
    +boolean isDefault
    +datetime createdAt
    +createPreset()
    +updatePreset()
    +deletePreset()
    +setDefault()
  }

  class ChargingPile {
    +string pileId
    +string location
    +string status
    +number queueLength
    +number powerKw
    +number pricePerKwh
    +number favoriteCount
    +object[] connectorStates
    +datetime lastHeartbeat
    +datetime offlineSince
    +string previousStatus
    +createPile()
    +updatePile()
    +deletePile()
    +getStatus()
    +getConnectorStates()
    +updateStatus()
    +toggleFavorite()
    +subscribeAvailability()
    +notifyAvailabilitySubscribers()
    +detectOffline()
    +recoverOnline()
  }

  class AvailabilitySubscription {
    +string subscriptionId
    +string userId
    +string pileId
    +string status
    +datetime createdAt
    +datetime notifiedAt
    +datetime cancelledAt
    +string notifyReason
    +subscribe()
    +cancel()
    +notifyWhenAvailable()
  }

  class NavigationRoute {
    +object origin
    +object destination
    +number distanceMeters
    +number walkingMinutes
    +string[] steps
    +estimateRoute()
    +buildWalkingSteps()
  }

  class PileRecommendation {
    +string pileId
    +number score
    +number rank
    +number distanceMeters
    +number walkingMinutes
    +string[] reasons
    +object origin
    +calculateScore()
    +rankPiles()
    +explainReasons()
  }

  class Reservation {
    +string reservationId
    +string userId
    +string pileId
    +datetime reservationTime
    +string status
    +number queuePosition
    +number estimatedWaitMinutes
    +datetime expiresAt
    +number remainingHoldMinutes
    +datetime readyNotifiedAt
    +string readyPileStatus
    +datetime usedAt
    +datetime expiredAt
    +createReservation()
    +calculateQueueMeta()
    +notifyReady()
    +cancelReservation()
    +markUsed()
    +expireOverdue()
  }

  class Telemetry {
    +string telemetryId
    +string pileId
    +string status
    +number powerKw
    +number voltage
    +number current
    +number temperature
    +reportTelemetry()
    +queryTelemetry()
    +recoverOfflinePile()
    +triggerSafetyStop()
  }

  class OperationReport {
    +string range
    +datetime startAt
    +datetime endAt
    +object totals
    +object[] byPile
    +object[] byArea
    +buildReport()
    +calculateRevenue()
    +calculateUtilization()
    +summarizeByPile()
    +summarizeByArea()
  }

  class Order {
    +string orderId
    +string userId
    +string pileId
    +number connectorNo
    +string vehicleId
    +string vehicleName
    +string mode
    +number targetMinutes
    +number targetKwh
    +number targetPercent
    +number batteryKwh
    +number estimatedMinutes
    +number estimatedEnergyKwh
    +number estimatedAmount
    +datetime startTime
    +datetime endTime
    +number amount
    +string stopReason
    +string safetyAlertId
    +string safetyTelemetryId
    +string safetyMaintenanceId
    +string paymentStatus
    +datetime paidAt
    +string moveStatus
    +datetime moveDeadlineAt
    +datetime movedAt
    +datetime moveOverdueAt
    +datetime overstayPenaltyAppliedAt
    +string issueStatus
    +string issueReason
    +string appealId
    +string appealStatus
    +string appealReason
    +string appealEvidenceUrl
    +string appealResult
    +number refundAmount
    +createOrder()
    +projectProgress()
    +calculateFee()
    +completeOrder()
    +confirmMoved()
    +markMoveOverdue()
    +payPending()
    +submitAppeal()
    +handleIssue()
    +refund()
    +generateReceipt()
  }

  class Review {
    +string reviewId
    +string orderId
    +string userId
    +string pileId
    +number rating
    +string content
    +string[] tags
    +datetime createdAt
    +submitReview()
    +queryReviews()
    +summarizeByPile()
  }

  class ChargingService {
    +normalizePileCode()
    +estimateChargingPlan()
    +estimatePreauth()
    +calculateCampusLoad()
    +validateCampusLoad()
    +startCharging()
    +queryActiveSessions()
    +autoSettleDueSessions()
    +stopCharging()
    +emergencyStop()
    +sendCommand()
    +settleOrder()
  }

  class ComplaintTicket {
    +string ticketId
    +string userId
    +string pileId
    +string type
    +string content
    +string evidenceUrl
    +string status
    +string result
    +string reviewStatus
    +string reviewNote
    +string linkedMaintenanceId
    +string linkedAlertId
    +string pileStatusAfter
    +string processedBy
    +datetime processedAt
    +submitTicket()
    +reviewEvidence()
    +processTicket()
    +applyCreditPenalty()
    +linkFaultMaintenance()
  }

  class Notification {
    +string notificationId
    +string userId
    +string type
    +string title
    +boolean read
    +createNotification()
    +markAsRead()
  }

  class CreditRecord {
    +string recordId
    +string userId
    +number delta
    +number scoreAfter
    +string reason
    +applyCreditChange()
    +queryCreditRecords()
  }

  class AuditLog {
    +string auditId
    +string actorId
    +string action
    +string targetType
    +addAuditLog()
    +queryAuditLogs()
  }

  class Transaction {
    +string transactionId
    +string userId
    +string orderId
    +string type
    +number amount
    +number balanceAfter
    +createTransaction()
    +queryTransactions()
    +payPendingOrder()
    +refundOrder()
  }

  class PricingSettings {
    +number pricePerKwh
    +number serviceFee
    +number minCharge
    +number defaultPreauthAmount
    +number reservationCreditThreshold
    +number reservationHoldMinutes
    +number reservationNoShowCreditDelta
    +number postChargeMoveGraceMinutes
    +number postChargeOverstayCreditDelta
    +number maxCampusLoadKw
    +number maxActiveReservationsPerUser
    +number maxQueueLengthPerPile
    +number offlineThresholdMinutes
    +updateSettings()
    +getSettings()
  }

  class MaintenanceLog {
    +string maintenanceId
    +string pileId
    +string type
    +string content
    +string previousStatus
    +string nextStatus
    +number previousAvailableConnectors
    +number availableConnectorsAfter
    +createLog()
    +syncPileStatus()
    +publishRecoveryAlert()
    +queryLogs()
  }

  class Alert {
    +string alertId
    +string level
    +string title
    +string content
    +publishAlert()
  }

  User <|-- Admin
  User "1" --> "*" Vehicle
  User "1" --> "*" ChargingPreset
  User "1" --> "*" Reservation
  User "1" --> "*" Order
  User "1" --> "*" Review
  User "1" --> "*" ComplaintTicket
  User "1" --> "*" Notification
  User "1" --> "*" CreditRecord
  User "1" --> "*" AvailabilitySubscription
  ChargingPile "1" --> "*" Reservation
  ChargingPile "1" --> "*" NavigationRoute
  ChargingPile "1" --> "*" PileRecommendation
  ChargingPile "1" --> "*" Telemetry
  ChargingPile "1" --> "*" Order
  ChargingPile "1" --> "*" Review
  ChargingPile "1" --> "*" ComplaintTicket
  ChargingPile "1" --> "*" AvailabilitySubscription
  ChargingService --> ChargingPile
  ChargingService --> Order
  Order --> Vehicle
  Order "1" --> "0..1" Review
  Order --> Transaction
  Order --> PricingSettings
  Order --> CreditRecord
  Admin --> ComplaintTicket
  Admin --> CreditRecord
  Admin --> AuditLog
  Admin --> PricingSettings
  Admin --> MaintenanceLog
  Admin --> Alert
  Admin --> Telemetry
  Admin --> Review
  Admin --> OperationReport
  ChargingPile "1" --> "*" MaintenanceLog
  ChargingPile "1" --> "*" Alert
```

## 用户充电时序图

```mermaid
sequenceDiagram
  actor U as 注册用户
  participant W as Web 前端
  participant S as API 服务
  participant P as 充电桩设备
  participant O as 订单模块

  U->>W: 登录并查看地图
  W->>S: GET /api/piles
  S-->>W: 返回状态、位置、队列
  U->>W: 预约充电桩
  W->>S: POST /api/reservations
  S->>S: 判断是否队首且设备有可用接口
  S->>S: 写入 readyNotifiedAt 和 reservation_ready 通知
  S-->>W: 返回预约结果
  U->>W: 请求校园导航
  W->>S: GET /api/navigation/{pileId}
  S-->>W: 返回距离、预计步行时间和路线步骤
  U->>W: 到达现场扫码并选择方案预设与车辆档案
  W->>S: POST /api/charging/estimate
  S->>S: 解析车辆档案、电池容量和目标参数
  S-->>W: 返回预计时长、电量、费用、预授权金额、车辆和负载校验
  W->>S: POST /api/charging/start
  S->>S: 根据车辆电池容量估算目标时长、电量、费用
  S->>S: 校验钱包余额并记录预授权流水
  S->>S: 校验校园总负载上限
  S->>S: 分配最小可用接口编号
  S->>S: 核销用户在该桩的有效预约
  S->>P: 下发启动供电指令
  S->>O: 创建充电中订单并保存 vehicleId、vehicleName
  P-->>S: 上报运行状态
  P-->>S: 上报功率/电压/温度等遥测
  W->>S: GET /api/charging/sessions
  S-->>W: 返回会话进度投影
  alt 用户主动停止
    U->>W: 停止充电
    W->>S: POST /api/charging/stop
    S->>P: 下发断电指令
    S->>O: 计算电量和费用
    S->>S: 写入扣费流水并更新钱包余额
    S->>O: 生成挪车确认截止时间
    S-->>W: 返回最终账单
  else 达到预设目标
    S->>S: 请求入口巡检 charging 订单
    S->>P: 自动下发断电指令
    S->>O: 以 auto_target_reached 结算订单
    S->>S: 写入扣费流水或待支付账单、通知和审计日志
    S->>O: 生成挪车确认截止时间
    S-->>W: 返回已完成订单
  end
  alt 用户确认已挪车
    U->>W: 确认已挪车
    W->>S: POST /api/orders/{orderId}/move-confirm
    S->>O: 标记 moveStatus=confirmed
    S-->>W: 返回确认结果
  else 超过挪车截止时间
    S->>S: 请求入口巡检 completed 订单
    S->>O: 标记 moveStatus=overdue
    S->>S: 写入占位提醒、信用扣分和审计日志
  end
```

## 待支付账单补缴时序图

```mermaid
sequenceDiagram
  actor U as 注册用户
  participant W as Web 前端
  participant S as API 服务
  participant T as 钱包流水
  participant O as 订单模块

  U->>W: 查看钱包或订单账单
  W->>S: GET /api/wallet
  S-->>W: 返回余额、待支付金额和待支付订单
  U->>W: 充值钱包
  W->>S: POST /api/wallet/topup
  S->>T: 写入充值流水
  U->>W: 点击补缴
  W->>S: POST /api/orders/{orderId}/pay
  S->>O: 校验订单属于本人且 paymentStatus=pending
  S->>T: 扣减钱包并写入扣费流水
  S->>O: 更新 paymentStatus=paid
  S->>S: 写入通知和审计日志
  S-->>W: 返回已支付订单
```

## 订单评价时序图

```mermaid
sequenceDiagram
  actor U as 注册用户
  participant W as Web 前端
  participant S as API 服务
  participant O as 订单模块
  participant R as 评价模块
  participant A as 审计日志

  U->>W: 在订单列表提交星级、标签和文字评价
  W->>S: POST /api/orders/{orderId}/review
  S->>O: 校验订单归属、已完成且已支付
  S->>R: 创建 Review 记录并绑定订单与充电桩
  S->>A: 记录 order.review
  S-->>W: 返回评价结果
  W->>S: GET /api/piles
  S->>R: 按充电桩汇总平均评分、低分数量和最近反馈
  S-->>W: 返回设备评分摘要
```

## 异常订单退款时序图

```mermaid
sequenceDiagram
  actor A as 管理员
  participant W as 后台管理页
  participant S as API 服务
  participant O as 订单模块
  participant T as 钱包流水
  participant N as 通知模块
  participant L as 审计日志

  A->>W: 选择已完成订单并填写处理原因
  W->>S: PATCH /api/admin/orders/{orderId}
  S->>O: 校验订单状态、支付状态和可退金额
  alt 仅标记异常
    S->>O: 写入 issueStatus 和 issueReason
  else 执行退款
    S->>O: 累加 refundAmount 并更新 paymentStatus
    S->>T: 写入 refund 流水并返还钱包余额
  end
  S->>N: 通知用户处理结果
  S->>L: 记录 order.flagIssue 或 order.refund
  S-->>W: 返回处理后的订单
```

## 预约超时过期时序图

```mermaid
sequenceDiagram
  actor U as 注册用户
  participant W as Web 前端
  participant S as API 服务
  participant R as 预约模块
  participant C as 信用模块
  participant P as 充电桩设备

  U->>W: 创建预约后未到场
  W->>S: 任意后续 API 请求
  S->>R: 巡检 active 预约
  R->>R: 判断是否超过 reservationHoldMinutes
  R->>P: 释放队列位置并恢复设备状态
  R->>C: 按 reservationNoShowCreditDelta 记录信用变化
  S->>S: 写入通知和审计日志
  S-->>W: 返回已过期预约状态
```

## 设备离线与恢复时序图

```mermaid
sequenceDiagram
  participant S as API 服务
  participant P as 充电桩设备
  participant A as 告警模块
  participant L as 审计日志

  S->>S: 请求入口巡检设备 lastHeartbeat
  S->>P: 判断超过 offlineThresholdMinutes
  S->>A: 生成离线告警并通知管理员
  S->>L: 记录 pile.offline
  P-->>S: 重新上报遥测心跳
  S->>P: 恢复设备在线状态
  S->>A: 发送恢复在线通知
  S->>L: 记录 pile.online
```

## 管理员紧急停止时序图

```mermaid
sequenceDiagram
  actor A as 管理员
  participant W as 后台管理页
  participant S as API 服务
  participant P as 充电桩设备
  participant O as 订单模块

  A->>W: 查看活动充电会话
  W->>S: GET /api/charging/sessions
  S-->>W: 返回所有充电中订单和进度
  A->>W: 点击紧急停止
  W->>S: POST /api/admin/charging/{orderId}/emergency-stop
  S->>P: 下发断电指令
  S->>O: 结算订单并记录 stopReason
  S->>S: 写入通知和审计日志
  S-->>W: 返回停止后的订单
```

## 组件图

```mermaid
flowchart LR
  Web[用户端 Web/App]
  Api[后端 API 服务]
  Db[(数据存储)]
  Pile[充电桩物联网设备]
  Pay[支付接口]
  Map[地图服务]
  Route[导航路线估算]
  Recommend[智能推荐]
  Wallet[钱包与交易流水]
  Refund[异常订单与退款]
  Review[评价与评分]
  Ops[告警与维护台账]
  Export[运营数据导出]
  Report[运营报表]
  Telemetry[遥测上报]
  Notice[通知与信用]
  Audit[审计日志]

  Web -->|REST API| Api
  Api --> Db
  Api -->|启停指令/状态上报| Pile
  Api --> Pay
  Api --> Route
  Api --> Recommend
  Api --> Wallet
  Api --> Refund
  Api --> Review
  Api --> Ops
  Api --> Export
  Api --> Report
  Api --> Notice
  Api --> Audit
  Pile --> Telemetry
  Telemetry --> Api
  Web --> Map
  Web --> Route
```

## 部署图

```mermaid
flowchart TB
  Client[手机/电脑浏览器]
  WebNode[Web 静态资源服务器: localhost:5173]
  AppNode[应用服务器: localhost:3001]
  DataNode[(JSON/数据库服务器)]
  Device[校园充电桩设备]

  Client --> WebNode
  Client --> AppNode
  AppNode --> DataNode
  AppNode --> Device
  Device --> AppNode
```
