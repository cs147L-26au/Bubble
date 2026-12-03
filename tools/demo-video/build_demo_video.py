# Demo video builder (A10). Stitches the team's screen recordings into a captioned 1920x1080 video with ffmpeg.
# Inputs are the raw recordings (onboarding, Instagram block, Mac tracker, Home screenshot, duck circuit clip) and the
# duck case image from the final poster. Paths at the top point to wherever those files are; change them to rebuild.
# Made with help from Claude (Anthropic); credited per the team's AI note.
#!/usr/bin/env python3
"""Build the Bubble demo video draft (1920x1080, 30 fps, silent, captioned) from the team's screen recordings."""
import os
import subprocess
import textwrap

U = "/mnt/user-data/uploads"
ONB = f"{U}/7ca9294e-ScreenRecording_12-01-2026_02-13-13_1.mov"   # onboarding, phone
BLK = f"{U}/ff4e712a-ScreenRecording_12-02-2026_16-39-14_1.mov"   # app blocking, phone
MAC = f"{U}/Screen_Recording_2026-12-01_at_10_40_58_AM.mov"       # Mac tracker
HOME = f"{U}/f68881e4-image.png"                                   # Home with "Today on your computer"
OUT = "/home/claude/demo/out"
os.makedirs(OUT, exist_ok=True)

BG = "0xFBF3D5"          # Bubble butter
INK = "0x1C1A17"
SOFT = "0x6B655C"
BOLD = "/usr/share/fonts/opentype/inter/Inter-Bold.otf"
SEMI = "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf"
REG = "/usr/share/fonts/opentype/inter/Inter-Regular.otf"
FPS = 30


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(f"FAILED: {' '.join(cmd)}\n{r.stderr[-2000:]}")


def textfile(name, text):
    p = f"{OUT}/{name}.txt"
    with open(p, "w") as f:
        f.write(text)
    return p


def dt(name, text, font, size, color, x, y, wrap=None, spacing=14):
    if wrap:
        text = "\n".join(textwrap.wrap(text, wrap))
    p = textfile(name, text)
    return f"drawtext=fontfile={font}:textfile={p}:fontsize={size}:fontcolor={color}:x={x}:y={y}:line_spacing={spacing}"


def side_caption(name, step, title, body):
    tlines = len(textwrap.wrap(title, 26))
    blines = len(textwrap.wrap(body, 44))
    height = 44 + tlines * 82 + 36 + blines * 52
    top = (1080 - height) // 2
    return ",".join([
        dt(f"{name}_step", step, SEMI, 30, SOFT, 860, top),
        dt(f"{name}_title", title, BOLD, 64, INK, 860, top + 44, wrap=26, spacing=18),
        dt(f"{name}_body", body, REG, 36, INK, 860, top + 44 + tlines * 82 + 36, wrap=44, spacing=16),
    ])


def phone_seg(name, src, parts, speed, step, title, body):
    """Phone clip (portrait) on the left, caption on the right. parts = [(start, end), ...] in source seconds."""
    trims = "".join(
        f"[0:v]trim={a}:{b},setpts=(PTS-STARTPTS)/{speed},scale=-2:960,fps={FPS}[p{i}];" for i, (a, b) in enumerate(parts)
    )
    cat = "".join(f"[p{i}]" for i in range(len(parts))) + f"concat=n={len(parts)}:v=1:a=0[ph];"
    caption = side_caption(name, step, title, body)
    graph = (
        trims + cat +
        f"color=c={BG}:s=1920x1080:r={FPS}[bg];"
        f"[bg][ph]overlay=x=(760-overlay_w)/2+60:y=60:shortest=1,{caption}[v]"
    )
    run(["ffmpeg", "-y", "-v", "error", "-i", src, "-filter_complex", graph, "-map", "[v]", "-an",
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", f"{OUT}/{name}.mp4"])


def image_seg(name, src, secs, step, title, body):
    caption = side_caption(name, step, title, body)
    graph = (
        f"[0:v]crop=iw:ih-470:0:470,scale=-2:960,format=yuv420p[ph];"
        f"color=c={BG}:s=1920x1080:r={FPS}:d={secs}[bg];"
        f"[bg][ph]overlay=x=(760-overlay_w)/2+60:y=60,{caption}[v]"
    )
    run(["ffmpeg", "-y", "-v", "error", "-loop", "1", "-t", str(secs), "-i", src, "-filter_complex", graph,
         "-map", "[v]", "-t", str(secs), "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p",
         f"{OUT}/{name}.mp4"])


def mac_seg(name, parts, speed, step, title):
    """Mac clip: Chrome on the left, a zoomed-in view of the tracker's Terminal output on the right, caption on top.
    Each part is cut and composed on its own (the 3K source runs out of memory when two parts decode at once)."""
    files = []
    for i, (a, b) in enumerate(parts):
        f = f"{OUT}/{name}_part{i}.mp4"
        graph = (
            f"[0:v]setpts=PTS/{speed},fps={FPS},split[c][t];"
            f"[c]crop=1240:1852:0:0,scale=-2:860[chrome];"
            f"[t]crop=1210:560:1240:560,scale=1180:-2[term];"
            f"color=c={BG}:s=1920x1080:r={FPS}[bg];"
            f"[bg][chrome]overlay=x=70:y=180:shortest=1[x];"
            f"[x][term]overlay=x=680:y=180+(860-overlay_h)/2:shortest=1,"
            + dt(f"{name}_lab", "Bubble's Mac tracker, live", SEMI, 28, SOFT, 680, "180+(860-546)/2+560") + "[v]"
        )
        run(["ffmpeg", "-y", "-v", "error", "-ss", str(a), "-to", str(b), "-i", MAC, "-filter_complex", graph,
             "-map", "[v]", "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-pix_fmt", "yuv420p", f])
        files.append(f)
    ins = sum((["-i", f] for f in files), [])
    cat = "".join(f"[{i}:v]" for i in range(len(files))) + f"concat=n={len(files)}:v=1:a=0,"
    caption = ",".join([
        dt(f"{name}_step", step, SEMI, 28, SOFT, "(w-text_w)/2", 40),
        dt(f"{name}_title", title, BOLD, 50, INK, "(w-text_w)/2", 84),
    ])
    run(["ffmpeg", "-y", "-v", "error", *ins, "-filter_complex", cat + caption + "[v]", "-map", "[v]", "-an",
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", f"{OUT}/{name}.mp4"])


def card(name, secs, lines):
    """lines = [(text, font, size, color, y)] centered."""
    draws = ",".join(dt(f"{name}_{i}", t, f, s, c, "(w-text_w)/2", y) for i, (t, f, s, c, y) in enumerate(lines))
    run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", f"color=c={BG}:s=1920x1080:r={FPS}:d={secs}",
         "-vf", draws, "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", f"{OUT}/{name}.mp4"])


# 1 · title
card("s01_title", 3.5, [
    ("Bubble", BOLD, 140, INK, 380),
    ("A duck on your desk that helps you focus", REG, 48, SOFT, 560),
])

# 2 · onboarding (account, apps, focus hours, real calendar → ready)
phone_seg("s02_onboarding", ONB, [(0.5, 8.5), (16, 33.5), (55, 60), (68.5, 74)], 2.2,
          "1 · SET UP", "Set up in under a minute",
          "Pick the apps that distract you, your focus hours, and connect your calendar. "
          "Bubble reads your real calendar and plans focus blocks around your events.")

# 3 · physical duck: slot for tonight's footage
card("s03_duck_slot", 3.0, [
    ("2 · PRESS THE DUCK", SEMI, 30, SOFT, 400),
    ("Press the duck to start a 50-minute focus session", BOLD, 56, INK, 460),
    ("[ insert tonight's duck footage here: pairing + button press + light turning on ]", REG, 34, "0xB0453A", 580),
])

# 4 · phone blocking
phone_seg("s04_blocking", BLK, [(0, 18.4)], 1.0,
          "3 · STAY OFF DISTRACTIONS", "Opening Instagram during focus? Take a breath.",
          "Like One Sec, Bubble steps in through iOS Shortcuts: a 5-second breath, then back to focus. "
          "Opening it anyway costs your duck coins.")

# 5 · Mac tracking: work sites, then distracting sites
mac_seg("s05_mac", [(0, 14), (50, 72)], 2.0,
        "4 · YOUR COMPUTER TOO", "On your Mac, Bubble sorts your time: productive vs. distracting")

# 6 · back on the phone
image_seg("s06_home", HOME, 4.5,
          "5 · SEE HOW YOU'RE DOING", "It all feeds your duck's health",
          "Focus sessions, blocked apps and computer time update your duck live. "
          "Healthy habits keep your duck happy.")

# 7 · end
card("s07_end", 3.0, [
    ("Bubble", BOLD, 120, INK, 400),
    ("CS 147 · Autumn 2026", REG, 44, SOFT, 560),
])

names = ["s01_title", "s02_onboarding", "s03_duck_slot", "s04_blocking", "s05_mac", "s06_home", "s07_end"]
with open(f"{OUT}/list.txt", "w") as f:
    for n in names:
        f.write(f"file '{OUT}/{n}.mp4'\n")
run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", f"{OUT}/list.txt", "-c", "copy",
     f"{OUT}/Bubble_demo_draft.mp4"])
print("ok")
