"""Recon: build one contact sheet of each candidate sister's idle pose so the
roster mapping can be checked visually against the model it will represent.
"""
import os
import subprocess
import tempfile
from PIL import Image, ImageDraw

FFMPEG = r"C:\Users\Ming\.buykey\bin\ffmpeg.exe"
SRC = os.path.join(tempfile.gettempdir(), "sisters-idle")
ORDER = ["gemini", "chatgpt", "claude", "kimi", "glm", "qwen", "doubao", "nvidia"]
LABEL = {
    "gemini": "gemini -> Gemini",
    "chatgpt": "chatgpt -> GPT",
    "claude": "claude -> Claude",
    "kimi": "kimi -> Kimi",
    "glm": "glm -> GLM",
    "qwen": "qwen -> Qwen",
    "doubao": "doubao -> Doubao",
    "nvidia": "nvidia -> CUDA",
}
CELL = (220, 300)

sheet = Image.new("RGB", (CELL[0] * 4, CELL[1] * 2), (250, 250, 252))
draw = ImageDraw.Draw(sheet)

for index, key in enumerate(ORDER):
    src = os.path.join(SRC, key + ".webm")
    if not os.path.exists(src):
        continue
    frame = os.path.join(tempfile.gettempdir(), f"pose-{key}.png")
    # Mid-clip frame: the idle loop's resting pose.
    subprocess.run([FFMPEG, "-v", "error", "-y", "-c:v", "libvpx-vp9", "-i", src,
                    "-vf", "select=eq(n\\,60)", "-frames:v", "1", frame], check=True)
    im = Image.open(frame).convert("RGBA").crop((200, 30, 440, 360)).resize((CELL[0], CELL[1]))
    bg = Image.new("RGB", CELL, (255, 255, 255))
    bg.paste(im, (0, 0), im)
    x = (index % 4) * CELL[0]
    y = (index // 4) * CELL[1]
    sheet.paste(bg, (x, y))
    draw.rectangle([x, y, x + CELL[0] - 1, y + CELL[1] - 1], outline=(200, 205, 215))
    draw.text((x + 6, y + 4), LABEL[key], fill=(20, 24, 32))

out = os.path.join(os.path.dirname(__file__), "sisters-roster-sheet.png")
sheet.save(out)
print("saved", out, sheet.size)
