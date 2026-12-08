# Scene thumbnail sheet taken from a finished video.  python3 tools/sheet.py VIDEO OUT.jpg
import io, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

SCENES = [(1.0, '보리랑 나'), (7.9, '밤마다 곁에'), (11.4, '창밖의 악몽'), (16.3, '일어서다'), (18.42, '각성'), (22.4, '하울링'),
          (26.0, '밤지기'), (29.3, '대치'), (31.0, '질주'), (34.9, '촉수를 피해'), (38.3, '달 앞의 일격'), (43.0, '뱀의 몸을 타고'),
          (44.65, '직격'), (47.8, '기억: 첫 만남'), (50.2, '기억: 천둥 치던 밤'), (51.4, '“보리야…”'), (53.9, '혜성'), (56.0, '마지막 일격'),
          (57.0, '악몽이 흩어지다'), (63.0, '이마를 맞대고'), (69.0, '아침'), (74.8, '깨지 않는 보리'), (79.0, '돌아보는 보리'), (86.0, '별자리')]
W, H, COLS, GAP, LABEL = 480, 270, 4, 6, 34
font = ImageFont.truetype('/System/Library/Fonts/AppleSDGothicNeo.ttc', 20)
rows = (len(SCENES) + COLS - 1) // COLS
sheet = Image.new('RGB', (COLS * W + (COLS + 1) * GAP, rows * (H + LABEL) + (rows + 1) * GAP), (12, 10, 22))
d = ImageDraw.Draw(sheet)
for i, (t, name) in enumerate(SCENES):
    png = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{t:.3f}', '-i', sys.argv[1], '-frames:v', '1', '-vf', f'scale={W}:{H}', '-f', 'image2pipe', '-c:v', 'png', '-'], capture_output=True, check=True).stdout
    x, y = GAP + (i % COLS) * (W + GAP), GAP + (i // COLS) * (H + LABEL + GAP)
    sheet.paste(Image.open(io.BytesIO(png)).convert('RGB'), (x, y))
    d.text((x + 6, y + H + 5), f'{int(t // 60)}:{int(t % 60):02d}  {name}', font=font, fill=(238, 232, 246))
sheet.save(sys.argv[2], quality=90)
print(sys.argv[2], sheet.size)
