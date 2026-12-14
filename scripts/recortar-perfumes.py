"""Recorta el fondo liso (blanco/gris) de las fotos de perfumes para el banner de Navidad.
Uso: marketing/reel-studio/.venv/Scripts/python.exe scripts/recortar-perfumes.py"""
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi

LISTA = {
    'million-gold': 'million-gold-elixir-rabanne.jpg',
    'hawas': 'hawas-for-him-rasasi.jpg',
    'hawas-ice': 'hawas-ice-rasasi.jpg',
    'la-vie-est-belle': 'la-vie-est-belle-lancome.jpg',
    'yara': 'yara-elixir-lattafa.jpg',
    'qaed-negro': 'qaed-al-fursan-lattafa.jpg',
    'badee-sublime': 'badee-al-oud-sublime-lattafa.jpg',
    'scandal': 'scandal-jean-paul-gaultier.jpg',
    'stronger': '27d70eaa-ec09-49e9-a6c7-35d58dad832b.jpg',
}
for out, src in LISTA.items():
    im = Image.open('uploads/' + src).convert('RGB')
    a = np.asarray(im).astype(int)
    bg = np.median(np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]]), axis=0)
    dif = np.abs(a - bg).max(axis=2)
    cerca = dif < 22
    lab, n = ndi.label(cerca)
    borde = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    fondo = np.isin(lab, list(borde))
    fondo = ndi.binary_dilation(fondo, iterations=1)  # come el halo
    obj = ~fondo
    obj = ndi.binary_opening(obj, iterations=1)
    obj = ndi.binary_fill_holes(obj)
    alfa = Image.fromarray((obj * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.1))
    r = im.convert('RGBA'); r.putalpha(alfa)
    r = r.crop(r.getbbox())
    r.thumbnail((640, 640), Image.LANCZOS)
    r.save(f'public/img/navidad/{out}.png', optimize=True)
    print(out, r.size)
