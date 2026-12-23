# The Hearth & Harvest

A static cookbook, live at https://cookbook.mark-bolding.workers.dev. There is no
build step: merging to `main` puts the files on the site through Cloudflare.

## Adding a recipe

1. Copy `recipes/template.html` to `recipes/recipe-name.html` and fill it in.
2. Add a card for it in `index.html`, under its category.
3. If it has a photo, save it as `assets/images/recipes/recipe-name.jpg`. The card
   uses `card/recipe-name.webp` and the recipe page uses `page/recipe-name.webp`.
4. Run `python3 update_site.py`. It makes those two smaller photos and copies the
   ingredients onto the card, so the search can find them.

Start each ingredient with its amount (`2 tbsp butter`), so the servings buttons
can change it.
