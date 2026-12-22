# 检查工具

[返回 Skill 说明](../SKILL.md)

扫描一版成片或比较两版剪辑，从脚本标出的候选区间回到画面和声音复核。

## 准备与运行

脚本路径相对于 Skill 目录。从独立工作目录输出，避免覆盖输入。先读所选脚本开头的参数说明。常用依赖为 Python、NumPy、Pillow、OpenCV、SciPy 及可在命令行调用的 FFmpeg 和 FFprobe。按工具实际导入项安装。

```bash
python -I scripts/scan_all.py cut.mp4 cut
python -I scripts/scan_all.py edit.mp4 edit
python -I scripts/compare_clips.py cut edit 0 4
```

扫描结果默认写入当前工作目录下的 `motion_work`，可用 `MOTION_WORK` 更改。同一次比较使用不同的编号。两片要有相同的时间基和相同的剪辑起点，或明确给出偏移。静音输入可单独执行 `scan_video.py`。运行脚本前核对参数中使用的是视频文件名还是扫描编号。

## 按问题选择脚本

| 问题 | 脚本 |
| --- | --- |
| 视频、声音和节拍概览 | `scan_video.py`、`scan_audio.py`、`report.py`、`audit.py`、`audit_table.py` |
| 检查起音、速度候选和局部事件 | `acf.py`、`tempo_track.py`、`onset_at.py`、`accents.py`、`local_events.py` |
| 取帧、定位短促切换 | `vis.py`、`vis2.py`、`seq.py`、`mgrid.py`、`oneframe.py`、`ofsheet.py` |
| 构图、字高、笔画与间距 | `compose.py`、`typesize.py`、`typemetrics.py` |
| 主色和两版色差 | `palette.py`、`domcolor_seq.py`、`cmp_color.py` |
| 整体运动、区域跟踪与静帧对齐 | `motion.py`、`elemtrack.py`、`still_match.py` |
| 棋盘格出现区间与相位 | `find_checker.py`、`chk_phase.py` |

## 解读结果

脚本先给出候选区间。回到原尺寸帧检查边缘和遮挡，带声播放确认时间关系。静音或缺失的声轨无法用于音画同步判断。
