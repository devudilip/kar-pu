#!/usr/bin/env python3
"""Crop one figure out of an original KCET question-paper page.

usage: python3 tools/crop-figure.py <year>-<subject> <question n> <page | page.png> <x0> <y0> <x1> <y1> [archive dir]
<page> is a page number of the PDF; give a .png path instead to crop from a page image (papers with no PDF).
The box is in fractions of the page (0-1, origin top-left). Writes data/pyq/fig/<paper>-q<n>.webp (what the app
shows) and a PNG copy under data/pyq/raw/<paper>/fig/ for checking by eye. The source PDFs live outside the repo.
"""
import os, subprocess, sys, tempfile
from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARCHIVE = '/Users/devudilip/projects/ideas/puc-old-delet/research/kcet-papers/archive'

def main():
    if len(sys.argv) < 8: sys.exit(__doc__)
    paper, n = sys.argv[1], int(sys.argv[2])
    png = sys.argv[3] if sys.argv[3].endswith('.png') else None  # a page image instead of a PDF page number
    page = None if png else int(sys.argv[3])
    x0, y0, x1, y1 = (float(v) for v in sys.argv[4:8])
    archive = sys.argv[8] if len(sys.argv) > 8 else ARCHIVE
    if not (0 <= x0 < x1 <= 1 and 0 <= y0 < y1 <= 1): sys.exit('box must be fractions with x0<x1 and y0<y1')
    year, subject = paper.split('-')
    pdf = f'{archive}/{year}/{subject}/question-paper.pdf'
    if png:
        im = Image.open(png).convert('L')
    else:
      with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(['/opt/homebrew/bin/pdftoppm', '-r', '200', '-png', '-f', str(page), '-l', str(page), '-singlefile', pdf, f'{tmp}/p'], check=True)
        im = Image.open(f'{tmp}/p.png').convert('L')
    w, h = im.size
    im = im.crop((round(x0 * w), round(y0 * h), round(x1 * w), round(y1 * h)))
    im = ImageOps.autocontrast(im, cutoff=1)
    if im.width > 760: im = im.resize((760, round(im.height * 760 / im.width)), Image.LANCZOS)
    os.makedirs(f'{ROOT}/data/pyq/fig', exist_ok=True); os.makedirs(f'{ROOT}/data/pyq/raw/{paper}/fig', exist_ok=True)
    out = f'{ROOT}/data/pyq/fig/{paper}-q{n}.webp'
    im.save(out, 'WEBP', quality=60, method=6)
    png = f'{ROOT}/data/pyq/raw/{paper}/fig/q{n}.png'; im.save(png)
    print(f'{out} {im.width}x{im.height} {os.path.getsize(out)} bytes; preview {png}')

main()
