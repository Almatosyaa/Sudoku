# Иконка: жёлтый фон и буква S из надписи SUDOKU
from PIL import Image, ImageFilter
t = Image.open('title.png')
a = t.split()[3].crop((0, 0, 142, 230))
a = a.crop(a.getbbox())
H = 600  # высота буквы на иконке 1024
W = round(a.width * H / a.height)
a = a.resize((W, H), Image.BICUBIC).filter(ImageFilter.GaussianBlur(2.2))
a = a.point(lambda v: 0 if v < 90 else 255 if v > 165 else int((v - 90) * 255 / 75))  # чёткий край
icon = Image.new('RGB', (1024, 1024), (244, 205, 72))
icon.paste((21, 17, 14), ((1024 - W) // 2 + 10, (1024 - H) // 2), a)
for s in (512, 192, 180):
    icon.resize((s, s), Image.LANCZOS).save(f'dist/icon-{s}.png')
