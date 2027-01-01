#!/usr/bin/env python3
"""Chèn bộ 2 ngôn ngữ và trợ lý AI dùng chung vào index.html của từng app (chạy lại được nhiều lần).
   python3 chung/gan.py                 -> mọi app trong repo này
   python3 chung/gan.py tien <file>     -> một app nằm ở nơi khác (repo machtech: web/tien/index.html)"""
import json, os, re, sys
G = os.path.dirname(os.path.abspath(__file__)); doc = lambda p: open(p, encoding='utf-8').read()
# app: (file, có trợ lý dùng chung, dịch cả chữ trên canvas)
APP = {'cham-cong': ('cham-cong/index.html', 1, 0), 'dan-duong': ('dan-duong/index.html', 1, 0), 'ban-hang': ('ban-hang/index.html', 0, 0),
       'khaosat': ('khaosat/index.html', 1, 1), 'chan': ('chan/index.html', 1, 1), 'thephinh': (None, 1, 1), 'tien': (None, 1, 1)}

def gan(ten, f):
    _, ai, cv = APP[ten]; h = doc(f)
    tu = json.dumps(json.load(open(f'{G}/tu-dien/{ten}.json', encoding='utf-8')), ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    i18n = '<script id="mt-i18n">\n' + ('window.I18N_CANVAS = 1;\n' if cv else '') + doc(G + '/ngon-ngu.js').replace('__TU_DIEN__', tu).rstrip() + '\n</script>\n'
    h = re.sub(r'<script id="mt-(?:i18n|ai)">.*?</script>\n?', '', h, flags=re.S)
    m = re.search(r'<meta charset[^>]*>\n', h) or re.search(r'<title>.*?</title>\n', h)
    h = h[:m.end()] + i18n + h[m.end():]
    if ten == 'chan' and 'MTAI.open' not in h:  # bản web Chấn chép từ repo machtech: thêm nút ở thanh bên
        a = '    <span class="sep"></span>\n    <button data-go="settings">'; assert h.count(a) == 1
        h = h.replace(a, '    <span class="sep"></span>\n    <button type="button" onclick="MTAI.open()"><span class="ic">✦</span>Trợ lý AI</button>\n'
            '    <button type="button" data-noi18n onclick="I18N.set(I18N.lang===\'en\'?\'vi\':\'en\')"><span class="ic">🌐</span><span>VI / EN</span></button>\n    <button data-go="settings">')
    if ai:
        k = '<script id="mt-ai">\n' + (doc(G + '/tro-ly.js').rstrip() + '\n' + doc(f'{G}/cau-hinh/{ten}.js').rstrip()).replace('</script', '<\\/script') + '\n</script>\n'
        i = h.rfind('</body>'); h = h[:i] + k + h[i:] if i >= 0 else h.rstrip('\n') + '\n' + k
        assert 'MTAI.open' in h.replace(k, ''), ten + ': chưa có nút mở trợ lý'
    open(f, 'w', encoding='utf-8', newline='').write(h); print('đã gắn', ten, round(len(h.encode()) / 1024), 'KB')

if len(sys.argv) == 3: gan(sys.argv[1], sys.argv[2])
else:
    for t, (f, _, _) in APP.items():
        if f: gan(t, os.path.join(G, '..', f))
