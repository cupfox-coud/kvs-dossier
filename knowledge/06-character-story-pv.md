# 06 · Story-driven character PV guide (`按角色故事设定创作PV指南`)

This guide solves the exact gap where technical graphic rules collide with narrative character PVs. Read this whenever the user asks: *"为我们的 XX 角色按照故事设定制作一个动画 PV"*.

**Key principle:** A great character PV in **KVS · Dossier** style does **not** discard character emotion and story beats to become a cold technical manual—nor does it discard graphic precision to become a generic slide-show MV. **Every graphic layer must be a visual metaphor for the character's lore.**

---

## 1. The two traps of character-story PVs

1. **Trap A — Story swallows style ("八辈子不相干")**:
   - The AI reads the tragic or heroic backstory, falls into conventional anime-PV habits (soft gradients, full-frame moody illustrations, slow crossfades, pretty subtitle captions), and abandons 3+1 print discipline, Z-depth sandwiching, local style lenses, and multi-media flash cuts.
2. **Trap B — Style swallows story ("强行贴公式")**:
   - The AI mechanically copies technical HUD read-outs (`DEPTH`, `SONAR`, `10 994 m`, `e^{iπ}+1=0`) onto an ancient swordsman, fantasy alchemist, or cyberpunk runaway—making the graphics completely alien to who the character is.

**The solution:** Run every character brief through the **Story-to-Visual Translation Table** *before* choosing a single shot or shader.

---

## 2. Mandatory pre-storyboard step: The Story-to-Visual Translation Table (`故事视觉转译表`)

Never start storyboarding a character PV until you produce this 6-row table mapping the character's actual lore into Dossier graphic mechanisms:

| Story Ingredient (From Character Lore) | What It Becomes in KVS · Dossier Visual Grammar |
|---|---|
| **1. Core Theme / Obsession / Tragic Flaw**<br>*(e.g., 执念、救赎、背叛、谎言、守望)* | **1–2 Giant CJK Impact Keywords** + **Classical/Lore Motto** (`ImpactTitle`, bold keyword card, final lockup). Never generic English buzzwords like `POWER` or `DESTINY`. |
| **2. Worldview & Document Culture**<br>*(门派/机构/时代/魔导体系)* | **Authentic Notation, Paper & Instruments** replacing generic math/telemetry (`02 §2`):<br>• 武侠/仙侠 → 篆刻印章、星宿罗盘、剑谱招式线图、符箓朱批、宣纸折痕<br>• 赛博/科幻 → 内存地址转储、义体解剖蓝图、神经同步波形、终端指令日志<br>• 西幻/神秘学 → 古典羊皮手稿、炼金阵式、塔罗罗马数字、拉丁铭文<br>• 都市/谍战 → 绝密档案封条、行动代号条码、监听频谱、地形等高线 |
| **3. Signature Relic / Weapon / Crest**<br>*(标志性武器、信物、瞳孔、纹章)* | **A cinema-grade 3D centerpiece, shown once** (wherever the music asks for it; not always the opening) + **Signature Polygon/Cut Geometry** (e.g., 6-petal sword guard, octagonal clock gear, broken seal ring). The *shape* may return as a window or transition; the set piece itself is never replayed. |
| **4. Character Duality (Surface vs. Secret)**<br>*(表面身份 vs 真实内心 / 伪装 vs 觉醒)* | **Local Style Lens Reveal**: outside the scanning window = composed/public portrait or calm clip; **inside the scanning band/ellipse** = hidden blueprint, scar/cybernetic skeleton, blood-red halftone trauma, or true glyph code. |
| **5. Emotional Arc Across 5 Story Beats**<br>*(前尘 → 异变/冲突 → 绝境崩塌 → 破茧觉醒 → 真实档案)* | **Laid on the music's own energy curve** (`beats.json → section_by_sec`; the order below is one possibility, not a template; the vacuum exists only if the music has a true vacuum):<br>• **Act I Hook (0.2–0.4)**: Relic/emblem awakens in quiet world rules<br>• **Act II Build (0.5–0.7)**: Hero arrives in world + first conflict/duality lens<br>• **Act III Vacuum (0.0–0.1)**: The exact emotional breaking point—bars close, 1–2 beat silence + **one piercing story quote**<br>• **Act IV Drop (1.0)**: Memory flash storm (past vs present poses) → kinetic oath → climactic power unleashing<br>• **Act V Dossier (0.3–0.5)**: Final readable archive sheet sealing the character's true identity & lore stats |
| **6. Signature Palette From Lore**<br>*(材质、环境、事件火花)* | **3+1 Print Gamut**: `base` (world surface/paper), `ink` (shadow/outline), `primary` (faction/costume dominant hue), `accent` (<5% spark of magic/blade/signal). |

---

## 3. Balancing character emotion with graphic density

Character PVs live or die on **feeling**, not just layout density. Follow these 4 narrative-visual rules:

1. **Let the eyes and hands carry the story**:
   - At least one shot in **Build** or **Drop** must feature an extreme close-up or expressive gesture (eye behind veil/visor, scarred hand gripping weapon, hair/cloak whipping in wind) driven by organic motion (`TK66_CLIP` or dramatic 2.5D animated art) framed in **2.35:1 cinema letterbox**—never hide the face under heavy HUD clutter during emotional peaks.
2. **Narrative subtitles belong in two places only (never karaoke captions!)**:
   - **Giant thematic anchor (1–4 words)** integrated physically behind/through the hero via Depth-Sandwich (`SandwichText`) or as an `ImpactTitle` / Keyword Card.
   - **Micro-mono fate quote (`14–20 px`)** delivered cleanly inside the **Pre-Drop Vacuum** (near-empty frame, bars closed) or in a dedicated bordered editorial strip—never continuous bottom-center karaoke subtitles scrolling over busy animation.
3. **Use positive/negative colour flips to signal psychological shifts**:
   - When the story flips from *lie to truth*, *human to monster*, or *memory to reality*, snap `base ↔ ink` (or `base → primary`) directly on a beat cut (`ImpactTitle` flips, `PosterFlashRun` posters / `ImpactFrames` negative frames).
4. **If the film ends on a dossier card (optional, `01` §7), make it narrate the character**:
   - Never leave generic labels like `STAT 1 / 100`. Every axis on the radar, every fact row, every redaction stamp (`CLASSIFIED` / `封印` / `已销毁`), and every secondary portrait crop in the dossier card must reveal concrete story lore (e.g., `执念 100`, `因果 88`, `代价 94`, date of betrayal, relic serial).

---

## 4. Three cross-genre worked translation examples

Notice how the **exact same 6 Style Invariants** translate seamlessly into wildly different genres without looking remotely like ocean telemetry or red-haired math witches:

### Example A · 古风孤剑客《断雪》(Wuxia / Xianxia Swordsman)
- **3+1 Palette**: `base` 宣纸灰白 `#EFECE4` · `ink` 松烟墨黑 `#141518` · `primary` 靛青战袍 `#244C66` · `accent` (<5%) 朱砂剑锋 `#D93829`
- **World Notation (G1/G2)**: 古代星宿天干地支刻度、剑谱虚线招式轨迹、阴刻篆印、宣纸折痕网格（**零英文雷达词**，全中/文言短句）
- **5-Act Story Mapping**:
  - **Act I**: 程序化 3D 八角剑锷/罗盘在黑墨宣纸中逐层展开，周围浮现星宿坐标与剑气等高线。
  - **Act II**: 飞雪竹林动态背景 + 剑客纵跃切片 + 巨型竖排衬线字 **`断雪`** 夹心在剑客身后；**墨线透视扫描带**扫过人物，露出内伤裂痕红印。
  - **Act III Vacuum**: 2.35:1 黑边合拢至全黑，仅剩一滴朱砂落雪声 + 极细宋体微字：`「十年饮冰，唯余一刃」`。
  - **Act IV Drop**: 7 连媒介闪切回忆杀（黑白木刻版画 → 红黑网点血战 → 青灰剑谱蓝图 → 像素残影 → 朱红剪影）→ 朱红一字冲击卡 **`杀`** / **`破`** → 持剑破风大景深。
  - **Act V Dossier**: 宋代版刻风「宗门密卷档案卡」——六边剑阵视口 + 6 维武学雷达（内息/剑意/杀伐/守心/身法/残躯）+ 篆刻朱印。

### Example B · 赛博义体黑客少女《ZERO-DAY // 零日回响》(Cyberpunk Thriller)
- **3+1 Palette**: `base` 冷铂灰 `#E6EAEE` · `ink` 炭黑 `#0B0D12` · `primary` 高压品红 `#D42A68` · `accent` (<5%) 荧光青 `#00E5FF`
- **World Notation (G1/G2)**: Hex 内存偏移 `0x7FFF...`、神经网络拓扑线、PCB 布线网格、系统崩溃栈追踪、`KERNEL PANIC` 封条
- **5-Act Story Mapping**:
  - **Act I**: 3D 棱面神经插槽旋转展开 + 局部 ASCII 扫描带实时把金属曲面译成十六进制字节流。
  - **Act II**: 雨夜高楼俯冲动态切片（叠加 HUD 目标追踪框 + 景深内存地址）→ 主角悬浮夹心在巨字 `BREACH` 前，矩形 `blueprint` 透视镜框住她的脊柱，透视出体内机械义体结构。
  - **Act III Vacuum**: 屏幕黑掉仅余心跳单线脉冲 + 终端微字：`[PID 0000] MEMORY OVERWRITTEN.`
  - **Act IV Drop**: 8 连闪切（CRT 显示器 → 双色 Glitch 撕裂 → 工业蓝图 → 8-bit 街机残血 UI → 孔版海报）→ 正负色急切宣言 `WHO IS / THE GHOST` → 隧道穿越冲击。
  - **Act V Dossier**: 「义体通缉/神经审计档案卡」——7 边形生物特征窗 + 6 维算力/侵蚀度雷达 + 条形码与警用时间戳。

### Example C · 蒸汽朋克炼金术士《AETHER // 燃素手记》(Fantasy Alchemy)
- **3+1 Palette**: `base` 羊皮纸米黄 `#F3EAD8` · `ink` 焦褐墨 `#1C1512` · `primary` 铜绿/钴蓝 `#2F6B68` · `accent` (<5%) 熔金火光 `#F29F05`
- **World Notation (G1/G2)**: 炼金元素符号（🜂🜄🜁🜃）、天体黄道环、黄铜齿轮分度尺、手写配方比率、蜡封纹章
- **5-Act Story Mapping**:
  - **Act I**: 多层黄铜星盘/日晷在 3D 空间咬合旋转，表面刻满炼金符号。
  - **Act II**: 炼金工坊火光动态切片 + 炼金术士手持烧瓶大字夹心，椭圆 `hatch` 钢笔排线透视镜扫过手部揭示隐形法阵。
  - **Act III Vacuum**: 黑框压紧，一点熔金火星悬浮，微字：`SOLVE ET COAGULA (溶解与凝结)`。
  - **Act IV Drop**: 复古铜版画/胶片/报纸网点/热成像多媒介闪切 → **`炼`** / **`成`** 大字卡 → 黄金八角棱镜隧道冲刺。
  - **Act V Dossier**: 维多利亚「皇家学会实验记录卡」——多边形金属框立绘 + 元素配比雷达 + 实证实验编号表。
