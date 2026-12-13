<div align="center">

<a href="https://game.dada.you/">
  <img src="./assets/banner.svg" alt="DADA.YOU / GAME — 独立像素游戏厅" width="100%" />
</a>

<br/><br/>

[![Play Live](https://img.shields.io/badge/PLAY_LIVE-game.dada.you-E11D48?style=flat-square&logo=googlechrome&logoColor=white)](https://game.dada.you/)
![HTML5 Canvas 2D](https://img.shields.io/badge/HTML5-Canvas_2D-1D4ED8?style=flat-square&logo=html5&logoColor=white)
![Web Audio 8-bit](https://img.shields.io/badge/Audio-Web_Audio_8--bit-F59E0B?style=flat-square)
![Zero Build](https://img.shields.io/badge/Build-Zero_Dependency-10B981?style=flat-square)
![GitHub Pages](https://img.shields.io/badge/Hosted-GitHub_Pages-141414?style=flat-square&logo=github&logoColor=white)

<h3>🎮 纯前端零构建 · 独立像素网页游戏卡带柜</h3>

[**🕹️ 进入游戏大厅 (`game.dada.you`)**](https://game.dada.you/) &nbsp;·&nbsp; [**⚔️ 《热血字节》**](https://game.dada.you/byte-fighter/) &nbsp;·&nbsp; [**🐉 《星海山海》**](https://game.dada.you/cosmic-shanhai/) &nbsp;·&nbsp; [**🏍️ 《鹈鹕狂飙》**](https://game.dada.you/pelican-rumble/) &nbsp;·&nbsp; [**📄 设计文档**](./document.md)

</div>

---

## 🕹️ 已收录游戏卡带

| 卡带 | 游戏名称 | 类型 | 核心亮点 | 线上试玩 | 源码目录 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **NO.01** | **热血字节 (`HOT-BLOODED BYTE`)** | 2.5D 像素动作肉鸽 | 10 层办公室闯关、7 种办公武器、10 种职场神技、10F 双形态 Boss、战术准星 | [**立即开玩 ▶**](https://game.dada.you/byte-fighter/) | [`byte-fighter/`](./byte-fighter/) |
| **NO.02** | **星海山海 (`COSMIC SHANHAI`)** 🚧 重制中 | 360° 星轨塔防 | 五行相生相克、6 座山海经炮台、6 种异兽 + 貔貅宝船、5 位星域镇守、集齐七枚山海玉召唤应龙 | [**抢先试玩 ▶**](https://game.dada.you/cosmic-shanhai/) | [`cosmic-shanhai/`](./cosmic-shanhai/) |
| **NO.03** | **鹈鹕狂飙 (`PELICAN RUMBLE`)** | 3D 机车格斗竞速 | 8 只鹈鹕同场飙车互扇、喉囊存鱼（吐鱼砸人 / 吞鱼氮气）、7 个会记仇的对手、5 条海岸赛道、改装升级与赛季 | [**立即开玩 ▶**](https://game.dada.you/pelican-rumble/) | [`pelican-rumble/`](./pelican-rumble/) |

---

## ⚔️ 首发作品：《热血字节 (HOT-BLOODED BYTE)》

一款融合职场文化与经典像素清版打击感的纯前端单文件动作肉鸽网页游戏。

### 核心特色
* **双难度挑战模式**：支持 **「标准加班」** 与 **「🔥 卷王地狱（+40% 得分）」**，满足休闲割草与硬核极限通关需求。
* **高对比 4 合 1 战术准星**：战斗时自动隐藏系统指针，替换为黑描边高饱和战术准星 + `X` 形命中/暴击确认标 + 大招外环进度 + 玩家脚下方向箭头，混战永不丢视野。
* **7 种成长型办公武器**：机械键盘、重型订书机、滚烫保温杯、旋转办公椅、双屏显示器、激光翻页笔、黄金期权大剑（含耐久条与地面武器强弱对比提示）。
* **10 种可叠加职场肉鸽神技 + 飞书阶段赋能**：旋转工牌、飞书连环 `@`、PPT 波动拳、甩锅太极盾、冰美式超频等自由构筑，并在 1F / 4F / 8F 乘电梯时触发飞书阶段目标三选一。
* **7 种有灵魂的同事小怪**：Bug 精、背着猫的扫地机器人、举需求板的 PM、喝功能饮料冲刺的卷王实习生、甩铁锅的甩锅侠、举哑铃砸地的健身架构师、喷 A4 纸的暴走打印机——各有独立造型、读招前摇、头顶吐槽与阵亡台词。
* **10 位造型各异的大老板**：踩滑板车的组长、端咖啡的主管、铺红毯的总监、带无人机的总裁、挥审批章的绩效大总管、兜帽 CTO、金链 VP、披斗篷的 CEO……每层 Boss 都有专属立绘、出场演出与读招姿势。
* **全网通关排行榜 + 匿名上榜**：通关 10F 后可录入花名或勾选「匿名上榜」，所有玩家共用一张榜（`api.dada.you`）；断网时自动退回本机记录。
* **8-bit 合成音效与 32 步多段 BGM**：零外部音频文件，纯 Web Audio API 实时合成打击音效、主旋律、贝斯线与鼓点。
* **全平台操作适配**：桌面键鼠与移动端虚拟摇杆 + 自动索敌全支持。

### 操作指南

| 按键 / 手势 | 功能 |
| :--- | :--- |
| `W` `A` `S` `D` / 方向键 | 角色移动（支持贴障碍物滑动） |
| `鼠标左键` / `J` | 普通攻击 / 3 段重击 |
| `鼠标右键` / `Q` | 满能释放「全员@暴走」清屏大招 + 2.8 秒冲刺加速 |
| `Space` / `Shift` | 战术闪避（无敌位移，Boss 出场时按 `Space` 可跳过演出） |
| `E` | 拾取地面办公武器 |
| `Esc` | 暂停 / 本层重试 / 返回大厅 |

<details>
<summary>📘 查看 1F–10F 大老板全档案（含 10F 双形态 Boss）</summary>

| 楼层 | 职级标识 | Boss 名称 | 机制与专属演出 |
| :--- | :--- | :--- | :--- |
| **1F** | `TL` | 一线组长 | 直线冲撞（带红黄路径预警） + 红圈点名 + 扇形弹幕 |
| **2F** | `+1` | 直属主管 | 进阶冲撞 + 多点红圈点名 + 扇形追击 |
| **3F** | `+2` | 资深总监 | KPI 十字打击阵 + 错位双重扇形弹幕 |
| **4F** | `+3` | 部门负责人 | KPI 柱状图出场演出 + 十字阵压迫 |
| **5F** | `+4` | 业务线总裁 | 360° 螺旋穿墙弹环 + 追踪预警圈 |
| **6F** | `+5` | 绩效大总管 | `F/I/M/E/O` 字母天降出场 + 密集螺旋弹环 |
| **7F** | `+6` | 集团 CTO | 机房代码雨出场 + 纵贯全场的穿墙代码雨弹幕 |
| **8F** | `+7` | 商业化 VP | 金币雨出场 + 金币新星环 + 召唤下属协同作战 |
| **9F** | `+8` | 集团 CEO | 十字打击 + 环形弹幕组合，50% 血量开启狂暴二阶段 |
| **10F** | `BOSS` | **张一鸣 → 爆肌张一鸣** | 四色棱镜汇聚出场；第一形态含「信息茧房」与追踪算法弹；**击破第一管血条后触发 2.5 秒雷电爆衣变身演出，进化为肌肉男「爆肌张一鸣」第二形态**，解锁猛男霸体冲撞、双拳震地砸、爆肌连环拳波与终极信息风暴 |

</details>

---

## 🐉 第二作：《星海山海 (COSMIC SHANHAI)》🚧 重制中

纯原创山海经题材的 360° 星轨塔防：山海异兽撕开星海涌向星球核心，在三圈星轨上布阵，用**五行相生相克**镇住它们。

* **五行系统**：炮台与异兽都分金木水火土。克制对方伤害 ×2、被克 ×0.5；相邻炮台相生（木→火→土→金→水→木）伤害 +25%，炮台会优先攻击自己克制的目标。
* **6 座山海经炮台**：后羿神弓（金 · 穿透箭）、雷泽神鼓（水 · 雷链）、建木灵根（木 · 缠根减速）、毕方火鸟（火 · 火雨灼烧）、息壤石灵（土 · 震地击退）、洛书灵龟（中 · 邻塔加速 + 产星尘）。
* **异兽**：耳鼠、精卫（衔石砸晕炮台）、文鳐鱼（跃迁）、九尾狐（死后分裂狐火）、刑天，以及掉落山海玉的貔貅宝船。
* **5 大星域镇守**：不周山·相柳（水）、炎火山·祝融（火）、蓬莱·混沌（土）、昆仑·饕餮（金）、归墟·烛龙（五行轮转）。
* **七枚山海玉召唤应龙**：回春净空 / 应龙之怒 / 聚宝飞升 三选一。
* **可旋转星轨**：拖动星轨（或滚轮、`Z`/`C`、炮台面板里的 ⟲⟳）整圈旋转炮台，把火力转向来袭方向；转动后相邻关系随之改变，相生组合要边打边调。
* **符箓三选一**：每波守住后从 17 种符箓里抽 3 张选 1（五行强化、相克/相生加成、星轨流转、聚宝、回春等），效果在本星域内叠加；当前星域的克制属性符箓出现概率更高。
* **多阶段镇守**：半血进入第二形态（相柳冰封两塔并召文鳐、祝融灼伤近身炮台、混沌强行扭转星轨、饕餮轮流致盲并吞星尘、烛龙昼夜交替使全场射程 -30%），烛龙 20% 血还有第三形态「烛照九阴」。
* **星域全网榜**：每个星域单独排名，通关后可留名或匿名上榜（`★★★` 评价按剩余核心计算），标题页显示所选星域 TOP 5。
* **主动操作**：按住空白处发射灵力弹，`Q` 天火陨星，`W` 女娲补天结界。
* **重制路线**：① 像素美术 + 打击感 + 五行（已完成）② 星轨可旋转 + 波次间符箓三选一（已完成）③ 镇守多阶段战斗 + 星域全网榜（已完成）。

---

## 🏍️ 第三作：《鹈鹕狂飙 (PELICAN RUMBLE)》

原创 3D 机车格斗竞速（Three.js / WebGL）：8 只鹈鹕骑着机车沿海岸公路飙车，边飙边扇翅膀。鹈鹕、机车、棕榈树、货车等模型全部由代码生成，带实时光影、阴影、雾效、海面反光和泛光；手机上自动降低画质保证流畅。

* **扇翅膀**：`J` 自动扇身边最近的对手，扇空血条就连人带车扇飞（慢镜头 + 连击播报：双杀、三连扇、鹈鹕之怒）。对手头上冒 `!` 就是要扇你了。
* **喉囊**：路上捡鱼存进喉囊（喉囊会肉眼可见地鼓起来）。`K` 吐鱼砸前面的对手（打中会晕），`Space` 咕嘟吞下开氮气（加速时撞人直接撞飞）。吐还是吞，自己权衡。
* **7 个对手**：大嘴阿炳、喉囊女王·莎莎、咸鱼哥、老渔夫（会吐鱼）、快递鹈小黄、网红鹈 Mimi、公路之王铁喙。各有速度、凶狠程度和台词；强的会追上来贴身缠斗，被你扇飞过的会记仇，下一局专门来找你。
* **5 条赛道**：椰林海滨大道、夕阳渔港、跨海大桥（两侧护栏）、灯塔山道·夜（大起伏）、台风之夜·决赛（暴雨、闪电、侧风）。前三名解锁下一条，每条 3 颗星挑战。
* **一路换景**：每条赛道分成几个景区——沙滩、挂满彩旗的小渔村、渔港码头（集装箱、塔吊）、一边岩壁一边大海的悬崖公路、会变暗的穿山隧道；海鸥群、海上帆船、路边草丛和野花。
* **飞跃跳台**：冲上黄黑跳台会腾空，落到对手头上直接「踩扁」。
* **随机匹配联机**：车库里点「🌐 联机对战」，自动进入正在凑人的房间（最多等 12 秒、最多 8 人），空位由电脑鹈鹕补上。每个玩家的鹈鹕由自己的浏览器计算并广播，电脑对手由房主计算（房主掉线自动换人接管），被扇中时由挨打的一方结算。联机局大家属性相同，不吃各自的升级。
* **捡武器**：开过发光的「?」箱子随机拿到 🏄 冲浪板（重击）、🎣 鱼竿（最远、把人往后拽）、🥥 椰子（往前扔）、🌿 海带鞭（同时抽左右），用几次就坏；对手也会抢。
* **成长**：赢小鱼干升级引擎 / 翅膀 / 喉囊 / 羽毛；台风决赛夺冠开启新赛季，对手更强、奖励更多。
* **手感**：完美起步、打击停顿、屏幕震动、羽毛粒子、WebAudio 合成音效与冲浪摇滚小曲；手机上自动油门 + 触屏按钮。

---

## 🧩 仓库架构与扩展指南

本项目采用 **「零构建单文件 + 子目录即插即用」** 架构，所有项目托管在同一个 GitHub Pages 仓库中，共享 `game.dada.you` 域名：

```text
Game/
├── index.html               # 游戏大厅首页（霓虹街机机台 + CRT 实机预览 + 卡带货架 + 随卡带切换的 Boss 名录 + 8-bit 音效）
├── byte-fighter/
│   ├── index.html           # 《热血字节》完整游戏
│   └── enemy-sprites.js     # 7 种小怪像素精灵库（游戏与大厅预览共用）
├── cosmic-shanhai/
│   ├── index.html           # 《星海山海》五行星轨塔防
│   └── shanhai-sprites.js   # 山海经像素精灵库（游戏与大厅共用）
├── pelican-rumble/
│   ├── index.html           # 《鹈鹕狂飙》3D 机车格斗竞速（Three.js，模型全部由代码生成）
│   ├── vendor/three.min.js  # Three.js r187（含合并几何、泛光后期），MIT 许可见 three.LICENSE
│   └── art/                 # 从游戏里渲染导出的高清立绘和预览图（大厅使用）
├── rumble-server/           # 《鹈鹕狂飙》联机服务器（Cloudflare Workers + Durable Objects，地址 rumble.dada.you）
│   ├── src/index.js         # GET /match 随机匹配；WS /room/<id> 房间实时转发
│   └── wrangler.jsonc       # 部署配置
├── leaderboard-api/         # 全网排行榜后端（Cloudflare Workers + D1）
│   ├── src/index.js         # GET/POST /scores：花名过滤、分数合理性校验、IP 哈希限流
│   ├── migrations/          # D1 表结构
│   └── wrangler.jsonc       # 部署配置（自定义域名 api.dada.you）
├── assets/
│   └── banner.svg           # GitHub 仓库像素街机横幅
├── CNAME                    # 自定义域名绑定：game.dada.you
└── document.md              # 《热血字节》完整产品规格与迭代记录
```

### 如何往 `game.dada.you` 上架新游戏？
1. 在仓库根目录新建游戏子目录并放入入口文件（例如 `my-new-game/index.html`）。
2. 在根目录 [`index.html`](./index.html) 的 `GAMES` 数组中追加一条配置对象（`path`、卡带颜色 `cart` / `label`、主题色 `accent`、能力值 `stats`、操作说明 `controls`）。
3. 提交并 `git push` 到 `main` 分支，等待约 1 分钟即可通过 `https://game.dada.you/my-new-game/` 访问，新卡带会自动出现在大厅货架上。

### 联机服务器怎么更新？
```bash
cd rumble-server
npm install
npx wrangler dev --port 8788   # 本地调试（游戏在 localhost 下会自动连 127.0.0.1:8788）
npx wrangler deploy            # 发布到 rumble.dada.you
```

### 发布与防扒（Cloudflare Workers）
线上站点由 Cloudflare Workers（名为 `game`）从本仓库 `main` 分支自动构建部署，**线上只放混淆后的代码**：

- 部署配置见根目录 [`wrangler.jsonc`](./wrangler.jsonc)：先运行 [`build/build.mjs`](./build/build.mjs) 生成 `dist/`，只把 `dist/` 发布上线
- 所有 JS（外链 `.js` 与 HTML 内联 `<script>`）都会混淆，并锁定域名：不在 `game.dada.you` 上运行会自动跳回正版
- `README.md`、`document.md`、`leaderboard-api/` 等不会发布到线上
- [`_headers`](./_headers) 禁止其他网站用 iframe 嵌入；[`robots.txt`](./robots.txt) 拒绝 AI 训练爬虫
- 新游戏的子目录要加进 `build/build.mjs` 的 `PUBLISH` 列表

本地预览发布版：`npm install && npm run build && python3 -m http.server 8765 -d dist`

### 排行榜后端怎么更新？
```bash
cd leaderboard-api
npm install
npx wrangler dev            # 本地调试（游戏在 localhost 下会自动连 127.0.0.1:8787）
npx wrangler deploy         # 发布到 api.dada.you
```

---

## 🚀 本地运行

由于全部游戏均为零依赖纯前端实现，无需 `npm install` 或任何打包工具：

```bash
git clone https://github.com/YangLee96/Game.git
cd Game
python3 -m http.server 8080
```

然后浏览器打开 `http://localhost:8080/`（或直接双击 `index.html`）即可运行。
