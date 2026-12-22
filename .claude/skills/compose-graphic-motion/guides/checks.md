# 按帧检查成片

[返回 Skill 说明](../SKILL.md)

从短片中定位遮挡、运动突变、细节密度和声画偏差，回到原速播放确认问题。

## 准备与运行

在 Skill 目录调用 Python，先准备 FFmpeg、FFprobe、Pillow 与 NumPy。先用短片核对入出时刻和时间基。文件有声音时再测起音。脚本的 `--help` 提供其余参数。

```bash
python -I scripts/contact_sheet.py cut.mp4 --frames 8,9,10,11 --out four.jpg
python -I scripts/motion_check.py cut.mp4 --csv movement.csv
python -I scripts/density.py cut.mp4 --csv detail.csv
python -I scripts/av_offsets.py --help
```

## 解读结果

- `contact_sheet.py` 将帧并排。用原尺寸单帧确定第一次被挡与第一次恢复，缩图只用来找范围。
- `motion_check.py` 标出变化很小和大面积突变的位置。检查静帧是否有意保持，局部动件、相机与颗粒分开看。
- `density.py` 记录边缘面积和分区。相同画幅下关掉噪点再测，区分材料纹理和真实细节。边缘增加不保证层次变好。
- `av_offsets.py` 对比画内事件与音频起点。先查整段延迟，再看单个事件。无音轨、变速或不同剪头的文件不可直接做同帧对齐。
- [交接工具](handoff.md)按测点比较切口前后。若两个版本的屏幕路径重合，继续检查遮罩、亮度和拖影时机。

每个问题以短表交接，写明版本、帧号、对象、改动前后、未改层和原速播放结果。数据不足的格子留空并写原因。
