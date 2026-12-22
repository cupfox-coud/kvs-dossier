# KVS · Dossier (`kvs-dossier` v2.2 · Editorial Print & Crystal Craft)

**机能平面 · 光学印刷机 × 跨媒介混合概念 PV 工作站**  
*Linear-Light OpenGL Optical Printer + Motion Craft + 3D LUTs + Split-Part PuppetRig + Editorial Print & Crystal Craft*

面向 **Claude Code** 的全栈双引擎混合媒介概念动画工作站：
- **主力引擎 `gl_engine/`（Python + OpenGL 4.3 `moderngl`）**：线性光多采样真实快门运动模糊、光线步进金属光核 3D 深度穿插、**原生 33³ `.cube` 3D LUT 电影调色（内置 `pearl / brine / indigo / iris / dawn` 五套）**、**无损高清角色分件舞台 `PuppetRig`（按 `positions.json` 轴心驱动 + 前后层深度穿插，彻底解决动态立绘发糊）**、实时半色调/铜版画抠像着色器、Voronoi 碎裂重拼、三坐标系分离、28 条命名贝塞尔曲线与切口速度交接验收。
- **v2.2 印刷与冰晶质感**：棉纸乳剂后期 `fx["paper"]`、滤色叠加 `mode("screen")`、竖排中文 `vtext`、`editorial.py` 编辑排版组件、12 个字体角色，以及霜纹 / 冰晶焦散 / 双色和谐 / 折射色散玻璃透镜四种填充（`fmode` 17–20）；层重采样带 mipmap，细笔划缩小后不再消失。
- **副引擎 `engine/`（Remotion 4 + React 19 + R3F）**：数据驱动排行榜面板 / UI 组件与既有 TSX 模板（可与 `gl_engine` 片头按重拍无缝拼接）。
- **可选桥接（`.claude/skills/ae-motion-craft/`）**：仅在明确需要可编辑 `.aep` 工程时启用。

> **13 套内置完整 Skill**（5 套工作站原创 + 8 套获作者 **Howard Xu / [`novahanser/ai-motion-creation`](https://github.com/novahanser/ai-motion-creation)** 直接授权署名整合的动效 Skill、指南、脚本、28 条贝塞尔曲线与 5 套 `.cube` LUT，详见 [`NOTICE.md`](NOTICE.md)）。详细用法见 [`knowledge/08-optical-motion-craft.md`](knowledge/08-optical-motion-craft.md) 与 [`gl_engine/GL_ARSENAL.md`](gl_engine/GL_ARSENAL.md)。

> [!IMPORTANT]
> **AI Agent 接入协议（如果你是从外部目录被要求“参考本知识库”启动）：**  
> 请**立即先阅读 [`AI_START_HERE.md`](AI_START_HERE.md)** 与 [`knowledge/00-style-invariants.md`](knowledge/00-style-invariants.md)，并先打开 [`demos/fathom/out/stills/`](demos/fathom/out/stills) 下的 4 张剧照完成视觉校准！  
> 若为角色/故事设定类 PV，请接着阅读 [`knowledge/06-character-story-pv.md`](knowledge/06-character-story-pv.md)（《故事视觉转译表》）与 [`knowledge/07-shot-playbooks.md`](knowledge/07-shot-playbooks.md)（10 套具象镜头母版），不要只读文字规则就自由发挥或另起简陋脚本。

---

## 基准演示：《FATHOM · 测深者》（33s · 1080p 30fps）

> **完整成片观看与下载：**  
> 前往 **[Releases v0.1.0 — FATHOM_final_1080p.mp4](https://github.com/cupfox-coud/kvs-dossier/releases/tag/v0.1.0)** 下载完整 1080p 成片（33.0s · 990 帧 · 120 BPM · 独立审片官 `PASS 88/100`）。

| 3D 航海罗盘与声呐海图 | Z 轴四层三明治 + 局部蓝图透视镜 |
| :---: | :---: |
| ![3D Compass & Depth Grid](demos/fathom/out/stills/01_compass.jpg) | ![Z-Axis Sandwich & Blueprint Lens](demos/fathom/out/stills/02_fathom.jpg) |
| 程序化折叠罗盘玫瑰 + 声呐水深坐标轴 + 镂空巨型数字 | 巨字 `FATHOM` 夹在背景与主角抠图之间，工程蓝图扫描带实时透视服装线稿 |

| 提灯立绘夹心排版 + 景深公式 | 7 边形舷窗数据档案卡收尾 |
| :---: | :---: |
| ![Lantern Layering & Formula Field](demos/fathom/out/stills/03_lantern.jpg) | ![7-Sided Radar Dossier Card](demos/fathom/out/stills/04_dossier.jpg) |
| 双态 AI 主角立绘 + 景深流体力学符号 + 前景视差刻度条 | 6 轴雷达 + 遥测参数网格 + 7 边形网点舷窗 + 条形码与版面脚注 |

- 完整分镜与制作清单见 [`demos/fathom/storyboard.json`](demos/fathom/storyboard.json) 与 [`demos/fathom/receipt.md`](demos/fathom/receipt.md)（真实复盘：独立只读审片官首轮打回 `FAIL 80`，修复 13 处问题后二轮 `PASS 88`；`TK66` 有机视频占比 **30.7%**，代码原生/三明治/着色器占比 **69.3%**）。
- 为保持仓库轻盈并避免历史二进制资产干扰新项目，Git 仅保留 Demo 源码、剧本/分镜蓝图与上述 4 张剧照，中间废片与 `public/` 资产已忽略。

---

## 风格边界宣言（One Repo, One Aesthetic）

为避免不同审美体系在 `CLAUDE.md` 与审片标准中互相冲突，本仓库专注打磨**单一明确流派**——**「机能平面 · 跨媒介档案 PV 风」**：

- **擅长题材**：游戏/二次元角色 PV、硬核科技/硬件发布、科考/科幻世界观图鉴、品牌宣言概念片、高能个人档案卡。
- **核心基因**：印刷网点（Ben-Day / Risograph）× 工程制图/学科公式母题 × Z 轴景深夹心排版 × 局部风格透视扫描窗 × 鼓点真空断奏与多媒介闪切 × 雷达图鉴档案卡收官。
- **反 1:1 抄袭原则**：每部新作必须从用户主题重新推导专属 **3+1 色域**与**学科/文化符号母题**（`style-dna-mixer`），借鉴语法，绝不套壳换皮。
- **不适用方向**：极简苹果风 3D 产品片、舒缓写实电影感长镜头、东方水墨留白诗意短片（此类风格更适合在独立仓库中各自固化）。

---

## 核心架构与防跑偏机制

```mermaid
flowchart LR
    U["/concept-pv 一句话想法"] --> I["1. 导演反问立项 & 3套原创方案<br/>(director-interview + style-dna-mixer)"]
    I --> B["2. 锁死单一真相源<br/>bible → theme → beats.json → storyboard"]
    B --> G{"双向配比门禁"}
    G --> P["3. 并行制片调度<br/>asset-producer + act-builder ×N"]
    P --> A["4. 总装与抽帧<br/>Remotion + frame_inspector.py"]
    A --> Q{"visual-qa-critic<br/>独立只读审片"}
    Q -- "FAIL (逐帧整改)" --> P
    Q -- "PASS (80+无红线)" --> R["5. 导出 1080p/4K MP4 + 分工回执"]
```

### 1. 防跑偏引擎：四工种牌照 × Z 轴三明治 × 双轨配比门禁 × 不毁美感 × 音乐至上
解决 AI 做混合视频时常见的**三种塌缩**（直接拿 16:9 生图丢给视频模型裸播贴字幕；因限制过死彻底不用 AI 美术；为凑代码指标往好看的画面上乱贴东西）：

- **四工种牌照**：
  - `A · HERO_CUTOUT`：纯色高反差背景完整主体 → 自动去底透明 PNG，进入 Z 轴中间层、Shader 闪切池与终章档案卡；
  - `B · PLATE_OR_TEX`：刻意剥离主角的空镜底板 / 材质肌理 / 微距特写；
  - `C · TK66_CLIP`：有机物理动态短切片（1.2–3.5s），**严禁裸播贴字幕**，以电影光学手段与全片融合（不设贴片数量指标，严禁为凑指标糊毁画面）；
  - `D · CODE_NATIVE`：局部风格透视镜、动力学排版、海报级闪切、电影镜头光学与卡点剪辑；电影级 3D 定场物与碎镜/光隧转场由 Blender 5.3 无头渲染产出。
- **Z 轴四层三明治舞台（`<SandwichStage>`）**：强制 `Z-Back` → `Z-Mid-Behind`（被主角局部遮挡的巨字/星盘） → `Z-Mid-Hero`（边缘光/2.5D/局部滤镜） → `Z-Front`（前景虚化粒子/HUD/透视镜/冲击帧），缺层直接报错。
- **双轨配比门禁 + 时长预算**：角色叙事 / 动漫 PV 轨——高质感有机动态影像 **45%–65%**、代码高光 **35%–55%**（代码是刀刃上的高光，不是灌水）；抽象 / 硬核产品 / 机能图鉴轨——代码 **50%–70%**。片长上限 = `11 + 4×短片数 + 4×抠图数 + 2×场景底图数` 秒（2 抠图 + 4 短片 ⇒ 25–35 秒）。同一套 3D 资产全片只出现一次，静态立绘站桩 ≤ 0.8 秒。
- **不毁美感铁律（First, Do No Harm）**：代码层只做电影光学融合（调色、宽银幕呼吸、人物背后的巨字、前景虚化光斑、耀斑速度线、卡点冲击、物理转场、克制的边角透视切片）。严禁遮眼糊脸、便签纸、涂鸦云朵、绑带粗线、文本墙。
- **音乐能量曲线是最高法则**：`beats.json` 带逐秒能量 / 推进力 / 乐段标签；画面密度跟随音乐；空屏真空只在音乐真正停顿处出现，全片最多 1 个、≤ 1.5 秒。
- **不是 FATHOM 模板**：`demos/fathom` 只用于校准清晰度与图层穿插；每部片从模块池自行编排镜头链，开场各不相同。

### 四引擎分工（v0.5 起的默认做法）

| 引擎 | 负责 | 工具 |
|---|---|---|
| **实拍动态 + 显卡抠像** | 一切有机运动与打斗、刀光、雨爆、水花；人物出现超过 0.8 秒必须是会动的影像 | TK66 短片 → `tools/asset_prep.py matte-video`（GPU，约 0.7 秒/帧）→ `SandwichStage heroLock` 动态三明治 |
| **Blender 5.3 无头渲染** | 金属星盘、玻璃铭牌群、镜面光隧、画面碎裂等电影级 3D | `tools/blender_render.py` + `tools/blender_scenes/`（Cycles OptiX，按片子的 3+1 配色与符号出片） |
| **Remotion 组装** | 卡点剪辑、动态三明治、`PosterFlashRun` 八款海报级闪切、`CinemaOptics` 全片一支镜头、`WhipCut` 动模糊甩切 | `engine/` |
| **克制的字** | 片名、人物背后的一个巨字、来自故事的微文案 | `ImpactTitle` / `SandwichText` |

红线：不逐拍抖屏（`Shake` 只给一两个真实撞击点）；静态立绘站桩不超过 0.8 秒；结尾按情绪选（不强行做数据卡）；打斗与物理特效严禁用代码手绘（审片 F16）；概念片先备美术底图再写代码（Art-Plate First，防止纯几何塑料感）；独立审片执行 F1–F18 全部自动判负项。

### 2. 原生多智能体团队（`.claude/agents/`）
- **主智能体（Chief Director）**：反问立项、定风格圣经、锁 `beats.json` 与 `storyboard.json`、总装与微调。
- **`asset-producer`**：按四工种执行双通道生图积分容灾路由、`asset_prep.py` 自动透明抠图、视频切片对齐。
- **`act-builder`**：按幕并行开发（文件隔离），专注编写 `ActN.tsx` 3D/GLSL/UI 演出。
- **`visual-qa-critic`**：**强制启用・只读隔离**的独立审片官，不看源码只看抽帧接触表，硬性核查“是否沦为贴字幕/是否漏用 AI 美术/Z 轴是否穿插/平面质感”。

---

## 快速上手（Quick Start）

### 环境依赖
- **Node.js**（推荐 LTS，已测试 Node 20/22+）
- **Python 3.11 – 3.12** 与 **[uv](https://docs.astral.sh/uv/)**（`tools/pyproject.toml`）
- **FFmpeg / FFprobe**（加入系统 `PATH`）
- **NVIDIA 显卡（推荐 12 GB 以上显存）**：`matte-video` 动态抠像走 `onnxruntime-gpu`（`uv sync --project tools` 自动装好 CUDA/cuDNN）；无显卡会自动退回 CPU，但每秒素材要数分钟
- **Blender 5.3**（在 `PATH`、环境变量 `KVS_BLENDER`，或 `D:/App/Blender5.3`）：电影级 3D 定场物与转场；`tools/healthcheck.py` 会报告显卡抠像与 Blender 是否就绪
- **Claude Code**（在仓库根目录打开即可自动加载 `CLAUDE.md`、Skills、Commands 与 Subagents）

### 安装与健康检查

```powershell
# 1. 克隆仓库
git clone https://github.com/cupfox-coud/kvs-dossier.git
cd kvs-dossier

# 2. 安装渲染引擎依赖（Remotion 4 + React 19 + Three.js / R3F）
npm --prefix engine ci

# 3. 同步 Python 音视频工具链依赖（librosa / pillow / opencv / rembg）
uv sync --project tools

# 4. 运行环境自检（可选加 --render 执行 1 秒中文+数学+3D 渲染验证）
uv run --project tools python tools/healthcheck.py
```

### 开始你的第一支概念短片

在仓库根目录启动 **Claude Code**，直接输入 Slash Command：

```text
/concept-pv 我想做一个关于「赛博古籍修复师」的 30 秒概念 PV，BGM 放在 D:\music\track.mp3
```

常用指令：
- `/concept-pv <想法> [音频路径]`：启动完整 8 步导演制片流水线
- `/beat-sync <音频路径>`：单独解析任意 BGM，生成精确到帧的 `beats.json`（BPM、小节、真空段、Drop 点）
- `/visual-audit <项目路径>`：抽帧生成高清审片接触表并唤起 `visual-qa-critic`

手动预览或渲染已有工程：

```powershell
# 打开 Remotion Studio 实时预览
node engine/kvs.mjs studio demos/fathom

# 导出 1080p MP4
node engine/kvs.mjs render demos/fathom Film out/fathom.mp4
```

---

## 外部 AI 生成通道配置说明（可插拔）

本环境支持三种资产运行方式：
1. **双通道图像路由（Credit-Aware Auto-Failover）**：
   - **Channel A (`codex image`)**：通过 `tools/codex_image.py` 调用本机已登录的 Codex CLI 生图（不泄露 Key，遵守单次请求张数上限）；
   - **Channel B (`image API`)**：接入你自己的云端生图技能/API；
   - 由 `tools/route_ledger.py` 自动记录额度与状态，哪个有积分/可用就自动路由哪个，限流或失败时无缝切换。
2. **云端视频切片通道（`TK66` / 任意 I2V 模型）**：
   - 默认对接 `minimax-h3-unified` 技能下的 `tk66` 通道；你也可在 `.claude/agents/asset-producer.md` 中替换为你自己的图生视频接口（只需输出 1080p MP4 交由 `tools/asset_prep.py video` 归一化即可）。
3. **无外网/无 Key 纯代码模式**：告知导演“纯抽象无图模式”，仅用 `CODE_NATIVE` 3D 与 GLSL 武器库同样可以完整出片。

> 若你从 Linux 远端镜像环境驱动本地 Windows 渲染机，可复制 `tools/remote/kvs-remote.sh.example` 为 `tools/remote/kvs-remote.sh`（已被 `.gitignore` 忽略）并设置 `KVS_ROOT_WIN`、`KVS_SSH`、`KVS_UV`。

---

## 仓库目录结构

```text
kvs-dossier/
├── AI_START_HERE.md                 # 外部工作区 AI 强制入口：视觉校准、双模式路由、故事快轨
├── CLAUDE.md                        # 总导演大脑：五铁律（含音乐至上、不毁美感）、运行时路由、四工种与双轨配比门禁
├── .claude/
│   ├── agents/                      # 3 个原生子智能体 (asset-producer / act-builder / visual-qa-critic)
│   ├── commands/                    # /concept-pv, /beat-sync, /visual-audit
│   └── skills/                      # 13 套 Skill：5 套原创制片技能 + 8 套署名整合动效技能（见 NOTICE.md）
├── knowledge/                       # 通用视觉知识库（核心不变式 + 视听语法 + 故事转译 + 镜头母版）
│   ├── 00-style-invariants.md       # 风格灵魂 6 条不变量 vs 可换世界皮肤 + 防跑偏警报
│   ├── 01-pacing-and-rhythm.md      # 能量弧、BPM 网格、音乐能量曲线最高法则（真空只在音乐真停处）、极值变速
│   ├── 02-color-type-semiotics.md   # 3+1 色域、主题符号学、Z 轴夹心排版、高密网格
│   ├── 03-dimension-style-bank.md   # 13+ 跨媒介印刷/屏幕风格词典与局部风格透视镜
│   ├── 04-transition-and-camera.md  # 24 种几何/物理转场与运镜语法，含 Blender 渲染定场物管线
│   ├── 05-hybrid-asset-bible.md     # 四工种资产圣经、抠图咒语、切片增维组合拳
│   ├── 06-character-story-pv.md     # 角色故事设定 PV 专题：故事视觉转译表与跨题材示范
│   ├── 07-shot-playbooks.md         # 无固定顺序的镜头模块池：4 种开场 + 10 个模块（每部片自行编排，禁止照搬 FATHOM 顺序）
│   └── 08-optical-motion-craft.md   # 光学印片机与动效工艺指南（v2.2 编辑印刷 / 冰晶）
├── gl_engine/                       # 主力引擎：Python + OpenGL 4.3 线性光光学印片机（手册 GL_ARSENAL.md）
├── engine/                          # Remotion 4 + R3F + GLSL 确定性渲染引擎
│   ├── ARSENAL.md                   # 全武器库零件手册（SandwichStage 动态三明治、PosterFlashRun、CinemaOptics、WhipCut、ShaderLayer 等）
│   ├── kvs.mjs                      # 统一渲染/抽帧/预览 CLI
│   └── src/arsenal/                 # core/ shaders/ three3d/ motion-ui/ 参数化可换皮组件
├── tools/                           # Python (uv) 工具链
│   ├── beat_analyzer.py             # 音频 BPM / 节拍 / Drop / 逐秒能量与乐段标签 / 真·真空段 -> beats.json（music_energy.py 提供能量曲线）
│   ├── asset_prep.py                # 工种 A 自动透明抠图、视频尺寸帧率对齐、matte-video 显卡动态前景抠像
│   ├── motion/                      # 动效工艺套件：曲线、切口交接、动态审计、明度研究、刻度回流
│   ├── blender_render.py            # Blender 5.3 无头渲染入口（blender_scenes/：金属星盘、玻璃铭牌群、棱镜光隧/画面碎裂）
│   ├── frame_inspector.py           # 抽帧审片接触表（每格印音乐能量与乐段）+ 回锅 / 空屏反剪 / 套壳 / 时长预算自动报警 + 双轨配比门禁
│   ├── bgm_synth.py                 # 临时节拍测试音轨生成器
│   ├── codex_image.py               # 本机 Codex 生图封装
│   ├── route_ledger.py              # 双通道生图积分账本与容灾路由
│   └── healthcheck.py               # 环境依赖、字体、工具与渲染一键体检
└── demos/fathom/                    # 基准 Demo《FATHOM · 测深者》完整源码、剧本、Prompts 与回执
```

---

## License

[MIT License](LICENSE) © 2026 [cupfox-coud](https://github.com/cupfox-coud)
