---
name: design-constructed-collage
description: >-
  设计以物件、剪影和负形为主的平面拼贴、唱片封面、海报、PV 关键画面和多比例版式。
  适合改善视觉层级、局部堆叠、字体、印刷质感、角色姿势与微型图示，也可把定稿整理成动效分层。
---

# 构造式拼贴设计

为海报、唱片封面和 PV 关键画面设计平面拼贴。按画幅分别交付成图和缩略预览，进入动画制作时再补充分层稿。

## 工作步骤

先把题意变成一个可以画出来的动作。让第一次看图的人能从轮廓、接触点和空白判断发生了什么。除非文字本身就是主角，先关掉大标题排版。

### 确定画面的情绪和秩序

1. 写下主物件、动作、作用对象、需要看清的细节、输出画幅和显示尺寸。用一个动词决定构图，例如托住、刺穿、折起、散开。
2. 同一个动作做两个景别。远景把动作放进大块空白，留下尺度关系。极近景截去不必要的完整轮廓，把受力边、纹理或缺口作为主形。选择更容易认出动作、也更能传达情绪的一张。
3. 用暗部、中间调和亮部组成小稿，找出最大的负形、视觉落点和次要路径。缩小时看不清的地方先调整形与间距。
4. 定一条主轴。让细标记、文字与连线各有依附处。轴可以是弧、折线、装订缝或一条穿过前后的带子。次轴只在需要解释深度和方向时加入。
5. 排好谁压谁。至少在关键搭接处看清轮廓在何处断开、又从哪里露出。最后叠加印色、颗粒、局部网点与细小文字。

## 按任务查阅

| 任务 | 指南 |
| --- | --- |
| 画面空散或材料过多 | [把细节收进形里](guides/construction.md) |
| 调托举、手臂、眼睛或剪影 | [从受力点检查造型](guides/pose.md) |
| 把最后一个镜头做成两种封面 | [按画幅重新排版](guides/cover-reflow.md) |
| 线条缩小就断、刻度发灰 | [测局部反差](guides/ticks.md) |
| 静帧要接下一镜 | [检查两侧的运动](guides/handoff.md) |

## 交付检查

同一改动保留前后两份。先缩到交付宽度，再以原尺寸看眼睛、指尖、切口、小字和网点。合成中检查不透明底、透明边、印色版与合成后的实际文件。

```bash
python -I scripts/contact_sheet.py proof.jpg wide.png=Wide compact.png=Compact --高 540 --等面积
python -I scripts/color_area.py A=before.png B=after.png
python -I scripts/neutral_check.py before.png after.png
python -I scripts/fragment_measure.py before.png after.png
python -I scripts/diff_check.py before.png after.png
```

命令从 Skill 目录运行，图像工具按需安装 Pillow、NumPy 和 OpenCV。`diff_check.py` 需要同尺寸输入。像素裁片用 `crop_window.py`，空间曲线的带面与管线可用 `ribbon_render.py`。粒子会推高边缘统计，去掉颗粒再核对物件的分组。

输出一张干净成图、一张缩小预览和所需比例的独立版面。用于动画时再交付分层、转轴、遮挡关系、需要延展的区域与固定文字安全区。
