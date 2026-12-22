# 本地工具

[返回 Skill 说明](../SKILL.md)

按需要定位音乐事件、比较镜头运动或检查印色叠层，选择相应脚本和输入文件。

从 Skill 目录运行。通用脚本使用 Python 3.11 或更新版本。图像、音频和视频工具按需使用 NumPy、Pillow、OpenCV、PyAV、SciPy、SoundFile 与命令行 FFmpeg。先阅读脚本顶部说明和 `--help`。输入、报告和渲染目录分开。

## 定位事件

```bash
python -I scripts/scan_frames.py cut.mp4 scan
python -I scripts/check_sound.py tone.mp4 --out-wav local.wav
python -I scripts/score_audio.py local.wav score --fps 30
```

`scan_frames.py` 读取显示顺序，列出逐帧变化和短促回落候选。用 `pv_events.py` 的字段约定在工具之间传递事件。`check_sound.py` 可以检查音轨对齐，静音文件跳过声音步骤。`score_audio.py` 给出起音候选和频谱，速度变化处需局部核对。

## 对比运动

- `rhythm_clock.py` 提供速度积分、位置衔接与局部修正。`view_math.py` 处理三维投影和机位计算。声音和明确指定的单帧事件保留原始时间。
- `track_patch.py` 跟踪一个清晰的小区域。遇到旋转、遮挡或重复纹理时检查置信度，失去目标应断段。`audit_motion.py` 审核屏幕轨迹。
- `flow_probe.py` 比较区域内的特征运动。`compare_hits.py` 对齐两次输出，核对特定事件附近的变化。用同一分辨率、区域、时钟和排除区间。
- [局部速度对比](compare-entry.md)测同一动作两次入场。[交接检查](handoff.md)测每一镜内部的逐步变化和切口两侧的运动方向。

## 检查叠印

```bash
python -I scripts/plate_diff.py enabled.png disabled.png --json diff.json
python -I scripts/plate_cross.py both.png only-a.png only-b.png neither.png --json cross.json
```

按[印色说明](print.md)准备同帧、不带透明通道的无损 RGB PNG。细刻度另外用[缩放检查](ticks.md)。看问题落在哪一层、哪条边、哪些帧，保留开关前后的同尺寸裁片。
