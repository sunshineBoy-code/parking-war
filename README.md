# 🅿️ 抢车位大作战 · Parking War

一款致敬经典社交挂机玩法的开源全栈 Web 小游戏。**100% 原创代码、原创 2D 矢量车模、原创 Three.js 程序化 3D 车展展厅与 Web Audio 合成音效**，零第三方受版权保护素材，遵循 MIT License，可安心学习、二次开发与开源分享。

---

## ✨ 核心特性

- **经典抢车位核心闭环**
  - MySQL 事务 + 乐观锁条件更新，防多人并发抢占同一空车位
  - 服务端时间戳精确结算离线收益，防客户端篡改系统时间
  - 区分「社区免费车位」与「私家车位」，私家车位支持**贴条罚款并拖走**
- **好友社交系统**
  - 玩家搜索、好友申请审批（导航栏红点提醒）、NPC 默认邻居
  - 停在好友车场自动享受 **+20% 友情收益加成**
- **成长与收集系统**
  - **停车场扩建 & 皮肤**：Lv.1 ~ Lv.5 逐步扩建至 8 个车位，解锁 4 套场景皮肤（经典沥青 / CBD 地库 / 赛博霓虹 / 迪拜金殿）
  - **车库改装车间**：引擎升级（Lv.1 ~ Lv.5 永久加成收益）、自定义车漆喷涂、车管所摇号（概率出金色连号靓号）
  - **每日签到 & 每日任务**：连续签到递增奖励 + 每日进度任务一键领金币
- **2D 展示 + 3D 车展展厅**
  - 平常采用轻量 2D 矢量展台卡片展示，点击任意车辆秒开 **Three.js 3D 旋转展厅**
  - 支持 360° 鼠标拖拽旋转、滚轮缩放、4 个一键视角平滑运镜（前 45° / 侧面 / 车尾 / 俯视）、开关大灯与实时试漆
- **实时体验 & 视听反馈**
  - **Socket.io WebSocket 实时推送**：被停车、被贴条、收到好友申请秒级弹窗提醒
  - **Web Audio 合成音效 + 金币飘字动效**（带一键静音开关）

---

## 🛠️ 技术栈

- **前端**：Vue 3 + TypeScript + Vite + Tailwind CSS + Pinia + Three.js + Socket.io-client
- **后端**：NestJS + TypeScript + Prisma ORM + Passport JWT + Socket.io
- **数据库**：MySQL

---

## 🚀 本地快速启动

### 方式一：Docker 一键启动（最推荐）

确保本机已安装 Docker，在项目根目录执行：

```bash
docker compose up -d --build
```

等待构建与数据库初始化完成后，浏览器访问 `http://localhost:8080` 即可开玩！

### 方式二：本地手动开发启动

#### 1. 创建 MySQL 数据库

```sql
CREATE DATABASE IF NOT EXISTS `parking_war`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

### 2. 配置后端环境变量

复制 `server/.env.example` 为 `server/.env`，并填入你的本地 MySQL 连接信息：

```env
DATABASE_URL="mysql://用户名:密码@localhost:3306/parking_war"
JWT_SECRET="change-this-secret-in-production"
PORT=3000
```

### 3. 安装依赖、同步表结构并初始化数据

```powershell
# 后端
cd server
pnpm install
pnpm run prisma:push
pnpm run prisma:seed
pnpm run start:dev
```

新开终端启动前端：

```powershell
# 前端
cd client
pnpm install
pnpm run dev
```

浏览器访问 `http://localhost:5173` 即可注册开玩！

---

## 📄 开源协议

本项目基于 [MIT License](./LICENSE) 开源。所有车型名称、2D 矢量图、3D 程序化模型及合成音效均为原创虚构设计，不涉及任何第三方品牌商标或受版权保护素材。
