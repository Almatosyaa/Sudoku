# Иконка: фон меню + надпись SUDOKU
from PIL import Image
bg = Image.open('assets/menu-clean.png').convert('RGBA').resize((1024, 1024))
t = Image.open('title.png'); h = 640; w = round(t.width * h / t.height); t = t.resize((w, h), Image.LANCZOS)
bg.alpha_composite(t, ((1024 - w) // 2, (1024 - h) // 2))
for s in (512, 192, 180): bg.convert('RGB').resize((s, s), Image.LANCZOS).save(f'dist/icon-{s}.png')
