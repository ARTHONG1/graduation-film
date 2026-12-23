"""정지 화면을 한 장에 모은다. python3 tools/sheet.py 결과.jpg 열수 a.jpg b.jpg ..."""
import sys
from PIL import Image, ImageDraw
out, cols, files = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
w0, h0 = Image.open(files[0]).size
w = 1600 // cols - 4
h = w * h0 // w0
im = Image.new('RGB', (cols * (w + 4), -(-len(files) // cols) * (h + 16)), '#222')
d = ImageDraw.Draw(im)
for i, p in enumerate(files):
    x, y = i % cols * (w + 4), i // cols * (h + 16)
    im.paste(Image.open(p).convert('RGB').resize((w, h)), (x, y + 14))
    d.text((x + 4, y + 1), p.split('/')[-1], fill='white')
im.save(out, quality=88)
