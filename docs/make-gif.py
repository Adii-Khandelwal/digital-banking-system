"""Assemble screenshot frames into a small GIF. Usage: make-gif.py <frames_dir> <out.gif>"""
import json, sys
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
times = json.load(open(f"{src}/times.json"))
WIDTH, STEP = 880, 2  # downscale and keep every 2nd frame to keep the file small
frames, durs = [], []
idx = list(range(0, len(times), STEP))
for k, i in enumerate(idx):
    im = Image.open(f"{src}/f{i:04d}.png").convert("RGB")
    im = im.resize((WIDTH, round(im.height * WIDTH / im.width)), Image.LANCZOS)
    frames.append(im.quantize(colors=96, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE))
    nxt = times[idx[k + 1]] if k + 1 < len(idx) else times[i] + 1500
    durs.append(max(40, nxt - times[i]))
frames[0].save(out, save_all=True, append_images=frames[1:], duration=durs, loop=0, optimize=True, disposal=1)
print(f"{len(frames)} frames, {sum(durs)/1000:.1f}s")
