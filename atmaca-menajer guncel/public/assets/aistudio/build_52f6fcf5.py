"""Tüm css/js dosyalarını tek HTML'e birleştirir: python build.py -> dist/atmaca-menajer.html"""
import re, pathlib
r = pathlib.Path(__file__).parent
h = (r / 'index.html').read_text(encoding='utf-8')
h = re.sub(r'<link rel="stylesheet" href="([^"]+)">', lambda m: '<style>\n' + (r / m[1]).read_text(encoding='utf-8') + '</style>', h)
h = re.sub(r'<script src="([^"]+)"></script>', lambda m: '<script>\n' + (r / m[1]).read_text(encoding='utf-8') + '</script>', h)
(r / 'dist').mkdir(exist_ok=True)
(r / 'dist' / 'atmaca-menajer.html').write_text(h, encoding='utf-8')
print('ok')
