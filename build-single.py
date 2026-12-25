"""Сборка автономного универсального сайта: puls.html (всё в одном файле).

Работает и на телефоне, и на ПК без интернета: шрифты, логотип и оба
варианта главного изображения встроены как data: URI. Механика та же,
что в index.html + mobile.css + mobile.js.

Использование:  python build-single.py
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
    """Переиспользуем уже встроенные в puls-mobile.html шрифты (без сети)."""
    s = read_text("puls-mobile.html")
    start = s.index("/* cyrillic */")
    end = s.index("/* =========================================================\n   ПУЛЬС — мобильная версия")
    return s[start:end].strip()


font_css = embedded_fonts()
combined_css = font_css + "\n\n" + read_text("mobile.css")
js = read_text("mobile.js")
html = read_text("index.html")

for pattern in [
    r'\s*<link rel="preconnect"[^>]*>',
    r'\s*<link href="https://fonts\.googleapis\.com[^>]*>',
]:
    html = re.sub(pattern, "", html)

html = html.replace('<link rel="stylesheet" href="mobile.css">', "<style>\n" + combined_css + "\n</style>")
html = html.replace('<script src="mobile.js"></script>', "<script>\n" + js + "\n</script>")

hero_mobile = data_uri("hero-mobile.webp", "image/webp")
hero_desktop = data_uri("hero-desktop.webp", "image/webp")
logo_uri = data_uri("logo.png.webp", "image/webp")

new_picture = (
    '<picture class="m-hero__media">\n'
    '            <source media="(max-width: 640px)" srcset="' + hero_mobile + '" type="image/webp">\n'
    '            <img class="m-hero__image" src="' + hero_desktop + '" '
    'alt="Тренер и подростки на функциональной тренировке в студии Пульс" '
    'width="1672" height="941" fetchpriority="high" decoding="async">\n'
    '          </picture>'
)
html, n = re.subn(r'<picture class="m-hero__media">[\s\S]*?</picture>', lambda _: new_picture, html, count=1)
assert n == 1, "блок <picture> не найден"
html = html.replace('src="logo.png.webp"', 'src="' + logo_uri + '"')

out_path = os.path.join(DIR, "puls.html")
with open(out_path, "w", encoding="utf-8") as f:
    f.write(html)
print("puls.html:", round(os.path.getsize(out_path) / 1024), "KB")
print("external refs left:", re.findall(r'(?:src|href)="(?!data:|#)([^"]+)"', html))
