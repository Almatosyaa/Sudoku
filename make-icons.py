# Иконка Алмата (assets/icon-full.png: увеличена на 3%, белые уголки закрашены, чтобы не вылезали из-под скругления iOS)
from PIL import Image
icon = Image.open('assets/icon-full.png').convert('RGB')
for s in (512, 192, 180):
    icon.resize((s, s), Image.LANCZOS).save(f'dist/icon-{s}.png')
