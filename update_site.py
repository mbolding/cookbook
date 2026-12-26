#!/usr/bin/env python3
"""Run this after adding or changing a recipe or a photo: python3 update_site.py

It copies each recipe's ingredients into its card in index.html, so the search
box can find them, and makes the smaller photos the pages load. The originals in
assets/images/recipes/ are left alone. Needs Pillow (pip install pillow).
"""
import html
import re
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent
PHOTOS = ROOT / 'assets/images/recipes'
# Folder, widest side in pixels, WebP quality.
SIZES = [('tile', 360, 70), ('card', 640, 76), ('page', 1024, 80)]


def ingredients(recipe):
    """The ingredient list as plain lowercase words, without the amounts."""
    page = recipe.read_text(encoding='utf-8')
    section = re.search(r'<h2>Ingredients</h2>\s*<ul>(.*?)</ul>', page, re.S)
    if not section:
        raise SystemExit(f'{recipe.name}: no ingredients list found')
    text = html.unescape(re.sub(r'<[^>]+>', ' ', section.group(1))).lower()
    text = re.sub(r'\d[\d./–-]*\s*(?:(?:g|kg|ml|liters?|cups?|tbsp|tsp|oz)\b)?', ' ', text)
    return ' '.join(re.sub(r'[^\w\s\'’-]', ' ', text).split())


def update_cards():
    index = ROOT / 'index.html'
    page = index.read_text(encoding='utf-8')

    def update(card):
        text = card.group(0)
        recipe = re.search(r'href="(recipes/[^"]+)"', text).group(1)
        words = html.escape(ingredients(ROOT / recipe))
        text = re.sub(r' data-ingredients="[^"]*"', '', text, count=1)
        return re.sub(r'(<article [^>]*)>', lambda m: f'{m.group(1)} data-ingredients="{words}">', text, count=1)

    page, count = re.subn(r'<article class="recipe-card".*?</article>', update, page, flags=re.S)
    index.write_text(page, encoding='utf-8')
    linked = set(re.findall(r'href="recipes/([^"]+)"', page))
    for recipe in sorted((ROOT / 'recipes').glob('*.html')):
        if recipe.name not in linked and recipe.name != 'template.html':
            print(f'{recipe.name} has no card in index.html')
    print(f'{count} cards updated')


def shrink_photos():
    made = 0
    for photo in sorted(PHOTOS.glob('*.jpg')):
        for folder, size, quality in SIZES:
            small = PHOTOS / folder / (photo.stem + '.webp')
            if small.exists() and small.stat().st_mtime >= photo.stat().st_mtime:
                continue
            small.parent.mkdir(exist_ok=True)
            with Image.open(photo) as image:
                image = ImageOps.exif_transpose(image).convert('RGB')
                image.thumbnail((size, size), Image.LANCZOS)
                image.save(small, 'WEBP', quality=quality, method=6)
            made += 1
    print(f'{made} smaller photos made')


if __name__ == '__main__':
    update_cards()
    shrink_photos()
