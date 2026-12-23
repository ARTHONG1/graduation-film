"""정지 화면을 밝기 격자(0~9)와 클리핑 비율로 출력한다. python3 tools/grid.py a.jpg b.jpg ..."""
import sys
import numpy as np
from PIL import Image

COLS, ROWS = 48, 15
blocks = []
for path in sys.argv[1:]:
    im = Image.open(path).convert('RGB')
    a = np.asarray(im).astype(float)
    y = a @ [.2126, .7152, .0722]
    g = np.asarray(Image.fromarray(y.astype('uint8')).resize((COLS, ROWS), Image.BOX))
    head = path.split('/')[-1][:-4]
    info = f"hi{(y > 243).mean() * 100:.0f}% lo{(y < 12).mean() * 100:.0f}%"
    rgb = 'rgb ' + ' '.join(str(int(v)) for v in a.mean((0, 1)))
    blocks.append([head.ljust(COLS), info.ljust(COLS), rgb.ljust(COLS)] + [''.join(str(min(9, int(v) // 26)) for v in r) for r in g])
for i in range(0, len(blocks), 3):
    for row in zip(*blocks[i:i + 3]):
        print('  '.join(row))
    print()
