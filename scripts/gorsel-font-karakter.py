"""
Görsel Stüdyosu: maç sonucu şablonundaki fontların karakter listesini fontTools ile çıkarır ve
şablonlara gömer (mac-sonucu, haber; FONT-KARAKTER işaretleri arası). Şablon her yazıyı bu listeyle denetler; fontta olmayan
karakter (ör. Kiril) varsa "fontta olmayan karakter: X" uyarısı verir ve dosya teslim edilmez.

ARV iki dosyadır (latin + latin-ext); tarayıcı @font-face unicode-range'e göre seçtiği için her
dosyanın yalnız kendi aralığındaki karakterleri sayılır.

Font dosyası değişince yeniden çalıştır:
    python scripts/gorsel-font-karakter.py
Gerekli: pip install fonttools brotli
"""

import re
from pathlib import Path

from fontTools.ttLib import TTFont

KOK = Path(__file__).resolve().parent.parent / 'gorsel'
SABLONLAR = [KOK / 'sablonlar' / 'mac-sonucu.html', KOK / 'sablonlar' / 'haber.html', KOK / 'sablonlar' / 'karne.html']
FONT = KOK / 'ortak' / 'fontlar'

# Aile → [(dosya, unicode-range ya da None)]; @font-face tanımlarıyla aynı olmalı.
AILELER = {
    'ANT': [('anton-400.woff2', None)],
    'ARV': [
        ('archivo-latin-wdth-normal.woff2', [(0x0000, 0x00FF), (0x0131, 0x0131), (0x2000, 0x206F)]),
        ('archivo-latin-ext-wdth-normal.woff2', [(0x0100, 0x02AF)]),
    ],
    'AS': [('ArhavalSans-BoldItalic.ttf', None)],
}


def kodlar(dosya: str, aralik):
    cmap = TTFont(FONT / dosya).getBestCmap() or {}
    return {k for k in cmap if aralik is None or any(a <= k <= b for a, b in aralik)}


def araliklar(kume):
    sirali, sonuc = sorted(kume), []
    for k in sirali:
        if sonuc and k == sonuc[-1][1] + 1:
            sonuc[-1][1] = k
        else:
            sonuc.append([k, k])
    return ','.join(f'{a:X}' if a == b else f'{a:X}-{b:X}' for a, b in sonuc)


def main():
    satirlar = []
    for aile, dosyalar in AILELER.items():
        kume = set()
        for dosya, aralik in dosyalar:
            kume |= kodlar(dosya, aralik)
        satirlar.append(f"  {aile}: '{araliklar(kume)}',")
    blok = ('/* FONT-KARAKTER:BASLA — scripts/gorsel-font-karakter.py üretir, elle değiştirme. */\n'
            'const FONT_KARAKTER = {\n' + '\n'.join(satirlar) + '\n};\n/* FONT-KARAKTER:BITIR */')
    for sablon in SABLONLAR:
        metin = sablon.read_text(encoding='utf-8')
        yeni, n = re.subn(r'/\* FONT-KARAKTER:BASLA.*?/\* FONT-KARAKTER:BITIR \*/', lambda _: blok, metin, flags=re.S)
        if n != 1:
            raise SystemExit(f'{sablon.name}: FONT-KARAKTER işaretleri bulunamadı.')
        sablon.write_text(yeni, encoding='utf-8')
    print('\n'.join(satirlar))


if __name__ == '__main__':
    main()
