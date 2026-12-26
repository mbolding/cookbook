# The Hearth & Harvest

A static cookbook, live at https://cookbook.mark-bolding.workers.dev. There is no
build step: merging to `main` puts the files on the site through Cloudflare.

## Adding a recipe

1. Copy `recipes/template.html` to `recipes/recipe-name.html` and fill it in.
2. Add a card for it in `index.html`, under its category.
3. If it has a photo, save it as `assets/images/recipes/recipe-name.jpg`. The card
   uses `card/recipe-name.webp` and the recipe page uses `page/recipe-name.webp`.
4. Run `python3 update_site.py`. It makes the smaller photos and copies the
   ingredients onto the card, so the search can find them.

The front page opens on the categories. Each is a tile in `index.html` with one photo
from `tile/`, so to change a category's photo, change the file name there. The recipe
counts fill themselves in. A new category needs a tile and a button in the filter bar.
The address picks the view: `#bread` opens Bread, and `#all` opens every recipe.

Start each ingredient with its amount (`2 tbsp butter`), so the servings buttons
can change it.

The times in the steps get timer buttons by themselves, as long as they are written
like `25–30 minutes` or `1 1/2 hours`. A range starts at its short end.

For a bread machine loaf that comes in several sizes, list the sizes on the
`recipe-meta` line (`data-sizes="1 lb|1.5 lb|2 lb" data-size="1.5 lb"`) and give the
amount for each: `<span data-amounts="1 cup|2 cups|3 cups">2 cups</span> flour`.
`recipes/bread-machine-white-loaf.html` is an example.
