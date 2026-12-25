"""Сборка автономной мобильной версии: puls-mobile.html (всё в одном файле).

Работает на телефоне без интернета: шрифты, логотип и главное изображение
встроены как data: URI. Механика та же, что в mobile.html + mobile.css + mobile.js.

Использование:  python build-mobile.py
"""
import re, base64, os

DIR = os.path.dirname(os.path.abspath(__file__))


def read_text(name):
    with open(os.path.join(DIR, name), "r", encoding="utf-8") as f:
        return f.read()


def data_uri(name, mime):
    with open(os.path.join(DIR, name), "rb") as f:
        return "data:" + mime + ";base64," + base64.b64encode(f.read()).decode("ascii")


def embedded_fonts():
    """Переиспользуем уже встроенные шрифты (без сети)."""
    s = read_text("puls-mobile.html")
    start = s.index("/* cyrillic */")
    end = s.index("/* =========================================================\n   ПУЛЬС — мобильная версия")
    return s[start:end].strip()


font_css = embedded_fonts()
combined_css = font_css + "\n\n" + read_text("mobile.css")

html = read_text("mobile.html")
for pattern in [
    r'\s*<link rel="preconnect"[^>]*>',
    r'\s*<link href="https://fonts\.googleapis\.com[^>]*>',
]:
    html = re.sub(pattern, "", html)

html = html.replace('<link rel="stylesheet" href="mobile.css">', "<style>\n" + combined_css + "\n</style>")
html = html.replace('<script src="mobile.js"></script>', "<script>\n" + read_text("mobile.js") + "\n</script>")

hero_uri = data_uri("hero-mobile.webp", "image/webp")
logo_uri = data_uri("logo.png.webp", "image/webp")
html = html.replace('src="hero-mobile.webp"', 'src="' + hero_uri + '"')
html = html.replace('src="logo.png.webp"', 'src="' + logo_uri + '"')

out_path = os.path.join(DIR, "puls-mobile.html")
with open(out_path, "w", encoding="utf-8") as f:
    f.write(html)
print("puls-mobile.html:", round(os.path.getsize(out_path) / 1024), "KB")
print("external refs left:", re.findall(r'(?:src|href)="(?!data:|#)([^"]+)"', html))
