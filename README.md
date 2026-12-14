# KVS · Dossier (`kvs-dossier`)

**机能平面 · 跨媒介档案 PV AI 概念动画工作站**  
*Editorial Tactical & Print-Meets-Code Concept PV Workstation — One Repo, One Aesthetic*

面向 **Claude Code** 的全栈混合媒介概念动画创作环境：将 **AI 视觉资产生成（人物抠图 / 有机动态切片）** 与 **确定性代码渲染（Remotion 4 + Three.js / R3F + GLSL 着色器 + 高密平面排版）** 通过 Z 轴四层三明治舞台与音画节拍锁死在一起，端到端产出 1080p/4K 概念短片。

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

### 1. 防跑偏引擎：四工种牌照 × Z 轴三明治 × 双向配比门禁
解决 AI 做混合视频时常见的**两极塌缩**（要么直接拿 16:9 生图丢给视频模型裸播贴字幕，要么因限制过死彻底不用 AI 美术）：

- **四工种牌照**：
  - `A · HERO_CUTOUT`：纯色高反差背景完整主体 → 自动去底透明 PNG，进入 Z 轴中间层、Shader 闪切池与终章档案卡；
  - `B · PLATE_OR_TEX`：刻意剥离主角的空镜底板 / 材质肌理 / 微距特写；
  - `C · TK66_CLIP`：有机物理动态短切片（1.2–3.5s），**严禁裸播贴字幕**，必须叠加 ≥2 项不同维度的代码增维层；
  - `D · CODE_NATIVE`：程序化 3D 雕塑、局部风格透视镜、隧道/体素/碎镜转场、动力学排版与高密数据卡。
- **Z 轴四层三明治舞台（`<SandwichStage>`）**：强制 `Z-Back` → `Z-Mid-Behind`（被主角局部遮挡的巨字/星盘） → `Z-Mid-Hero`（边缘光/2.5D/局部滤镜） → `Z-Front`（前景虚化粒子/HUD/透视镜/冲击帧），缺层直接报错。
- **双向配比门禁**：代码原生/三明治/Shader 占 **50%–70%**（拒绝伪混合），具象题材必须包含 **≥2 姿态透明抠图**与 **25%–45% 有机动态切片**（拒绝因噎废食）。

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
├── CLAUDE.md                        # 总导演大脑：三铁律、运行时路由、四工种与双门禁规范
├── .claude/
│   ├── agents/                      # 3 个原生子智能体 (asset-producer / act-builder / visual-qa-critic)
│   ├── commands/                    # /concept-pv, /beat-sync, /visual-audit
│   └── skills/                      # 5 个核心制片技能 (interview / style-dna / hybrid-asset / motion / qa)
├── knowledge/                       # 5 篇跨题材通用视听语法库 (节奏/色字符号/跨媒介词典/转场运镜/资产圣经)
├── engine/                          # Remotion 4 + R3F + GLSL 确定性渲染引擎
│   ├── ARSENAL.md                   # 全武器库零件手册（Stage3D, StarDial, ShaderLayer 等 13 种滤镜）
│   ├── kvs.mjs                      # 统一渲染/抽帧/预览 CLI
│   └── src/arsenal/                 # core/ shaders/ three3d/ motion-ui/ 参数化可换皮组件
├── tools/                           # Python (uv) 工具链
│   ├── beat_analyzer.py             # 音频 BPM / 节拍 / 真空段 / Drop 自动提取 -> beats.json
│   ├── asset_prep.py                # 工种 A 自动透明抠图、深度/边缘图、视频尺寸帧率对齐
│   ├── frame_inspector.py           # 自动抽帧合成高清审片接触表 + 配比门禁计算
│   ├── bgm_synth.py                 # 临时节拍测试音轨生成器
│   ├── codex_image.py               # 本机 Codex 生图封装
│   ├── route_ledger.py              # 双通道生图积分账本与容灾路由
│   └── healthcheck.py               # 环境依赖、字体、工具与渲染一键体检
└── demos/fathom/                    # 基准 Demo《FATHOM · 测深者》完整源码、剧本、Prompts 与回执
```

---

## License

[MIT License](LICENSE) © 2026 [cupfox-coud](https://github.com/cupfox-coud)
