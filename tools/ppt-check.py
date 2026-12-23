"""저장한 PPT의 구조 검사. python3 tools/ppt-check.py .shots/export.pptx"""
import re, sys, zipfile
import xml.etree.ElementTree as ET

z = zipfile.ZipFile(sys.argv[1])
bad = z.testzip()
names = z.namelist()
for n in names:
    if n.endswith(('.xml', '.rels')):
        ET.fromstring(z.read(n))
print('XML 정상', '| 손상 파일', bad, '| 중복 이름', len(names) - len(set(names)))
types = z.read('[Content_Types].xml').decode()
for p in re.findall(r'PartName="/([^"]+)"', types):
    if p not in names:
        print('목록에만 있는 파일:', p)
W, H = 12192000, 6858000
slides = sorted((n for n in names if re.match(r'ppt/slides/slide\d+\.xml$', n)), key=lambda n: int(re.search(r'\d+', n)[0]))
for n in slides:
    x = z.read(n).decode()
    rel = z.read(n.replace('slides/', 'slides/_rels/') + '.rels').decode()
    ids = re.findall(r'<p:cNvPr id="(\d+)"', x)
    rids = set(re.findall(r'r:(?:embed|link)="(\w+)"', x)) - set(re.findall(r'Id="(\w+)"', rel))
    text = [''.join(re.findall(r'<a:t>([^<]*)', s)) for s in re.findall(r'<p:sp>.*?</p:sp>', x, re.S)]
    out = [m for m in re.findall(r'<a:off x="(-?\d+)" y="(-?\d+)"/>\s*<a:ext cx="(\d+)" cy="(\d+)"', x) if int(m[0]) > W or int(m[1]) > H or int(m[0]) + int(m[2]) < 0 or int(m[1]) + int(m[3]) < 0]
    print(n.split('/')[-1], '사진', x.count('<p:pic>'), '묶음', x.count('<p:grpSp>'), '전환', '<p:transition' in x, '중복ID', len(ids) - len(set(ids)), '끊긴 연결', rids or 0, '화면 밖', len(out), [t for t in text if t.strip()])
