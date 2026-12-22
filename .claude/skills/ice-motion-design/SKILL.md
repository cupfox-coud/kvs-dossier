---
name: ice-motion-design
description: >-
  为音乐影像、歌词短片、专辑视觉和二维三维混合画面设计冰晶质感、渐进霜纹、空间装饰与动态文字。
  用于调整字组速度、固定横窗内的运镜、人物遮挡、节奏单帧、FUI 和调色。
  可导出逐帧 CSV 与 After Effects 空对象，提供六套运动控制器、28 条缓动曲线和五套 LUT。
---

# 冰晶动态设计

围绕一个乐句安排文字、运镜与霜纹的变化。先用没有纹理的画面确认方向和遮挡，再交付可调整的轨迹、AE 空对象或调色方案。

## 工作步骤

例如要表现下沉，镜头可以同时拉远。人物继续向下，圆环从脚边退到衣摆后面。先确认观众能看出谁在下沉，再决定霜纹从哪里开始出现。

1. **确定剪辑时钟。** 记录帧率、画幅、拍点秒数、镜头起止和主读区。用绝对时间换算帧号，镜头按左闭右开记录。重音先标在音频瞬态上，再按语义分配给翻色、字形变换或景别变化。需要高反差闪帧时，同一切点最多安排一次。
2. **排一张能读的静帧。** 只用三档明度区分焦点、运动平面与远景。选一条视线和一个主轴。让标题与主体通过穿插、共轴、负形或截断形成关系。在 [构图与文字](references/design.md) 选择结构，再以 [镜头模板](templates/shot.json) 写下镜头意图和遮挡顺序。
3. **搭父子控制。** 分开相机平移、变焦、字组、蒙版和装饰。按 [曲线手册](references/motion.md) 选一套轨迹。以画面中的实际锚点测速度和二阶差分。父级接续进出场，子级只做必要的局部偏移。
4. **按景深合成。** 在人物透明层下方绘制空间装饰。做一次开关前后差分。先检查视觉重心附近的字腔和肤色，再加入 [光学与质感](references/texture.md) 中的一种主材质、一组光学效果和一层统一颗粒。
5. **做对照。** 分别保存静帧、无特效动态和最终编码。每次只改一个变量。按 [三轮验收](evaluation/checklist.md) 复核。交付时写明画幅、时间、变速位置、可调参数和仍需人工确认的项目。

## 按任务查阅

| 任务 | 指南 |
| --- | --- |
| 排版与遮挡 | 参考[构图、字体和空间装饰](references/design.md)，用[镜头模板](templates/shot.json)和[切点示例](templates/sequence.json)记录读数与层次。 |
| 选择运镜 | 按[运镜与字组](references/motion.md)选择控制器。用浏览器在本地打开[曲线查看页](curves.html)，逐帧比较六种轨迹、速度和加速度。 |
| 调整速度 | 查阅[贝塞尔控制点索引](references/curves.md)与[曲线数据](libraries/curves.json)，用 [motion.py](scripts/motion.py) 导出 CSV 或 JSX。 |
| 合成与调色 | 按[霜纹、印刷与光学质感](references/texture.md)检查遮挡和字腔。可直接使用[五套 LUT](libraries/looks/)或查看[参数](libraries/looks.json)、[排版脚本](scripts/layout.py)和[质感脚本](scripts/texture.py)。 |
| 复核画面 | 按[三轮审查](evaluation/checklist.md)比较静帧、无特效动态与最终编码。 |

### 在本地导出

在本目录运行以下命令。导出轨迹与 AE 空对象需要 Python 3.10 或更新版本。已有同名输出时请先改用其他文件名。

```bash
python3 scripts/motion.py type --csv type.csv --jsx type.jsx
python3 scripts/motion.py window --frames 97 --fps 60 --width 3840 --csv eye.csv
```

完整自检另需 Linux、g++、NumPy 和 OpenCV。在已启用的虚拟环境中执行以下命令。

```bash
python3 -m pip install -r requirements.txt
python3 scripts/check.py
```

## 交付检查

每次只改一个变量。交付时写明画幅、时间、变速位置、可调参数和仍需人工确认的项目。标明实测条件，未实测的结果列为建议。

只使用当前任务所需的授权素材。更换文案、轮廓、比例、色温和主运动方向时，保留控制关系，按新构图重新放置锚点。导出前检查本机路径、无关外链、身份信息、隐藏元数据和执行日志。
