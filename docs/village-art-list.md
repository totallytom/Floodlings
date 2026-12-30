# Village art still needed

The game runs with placeholders for these pictures. Nothing here blocks playing.

## How to add one

1. Save the original as `art-source/village/<name>.png`, using the name below.
2. Run this in the project folder:

   ```powershell
   python scripts/prepare-art.py <name>
   ```

3. Reload the app.

## Rules for every picture

- PNG, 1024 x 1024.
- Transparent background (except the grass).
- The same viewing angle, lighting and line style as your bakery. Attach the bakery picture to your prompt.
- One item, centred, its base near the bottom.
- No smoke, ground shadow, text or scenery.

## Prompts

Start each with: *"In exactly the style, viewing angle and lighting of the attached bakery, on a transparent background:"*

| Name | Prompt |
|---|---|
| `item_roll` | A cinnamon roll with white icing. |
| `item_bun` | A soft steamed bun with a sprig of bamboo on top. |
| `item_macaron` | A pink strawberry macaron. |
| `item_tart` | A small tart full of blueberries. |
| `item_cake` | One slice of marble cake. |
| `item_cookie` | A round cookie with rainbow sprinkles. |
| `account_badge` | A golden shield-shaped badge with a plain, empty middle. |
| `house_1` | A small cosy cottage with a red roof, a wooden door and one round window. |
| `house_2` | A small cosy cottage with a blue roof and a flower box under the window. |
| `house_3` | A small cosy cottage with a green mossy roof and a little porch. |
| `bench` | A small wooden park bench. |
| `mailbox` | A small wooden mailbox on a post. |
| `picnic` | A wooden picnic table with a checked cloth. |
| `fountain` | A small round stone fountain with water. |
| `fence` | One short straight piece of wooden fence running from upper left to lower right. |
| `snowman` | A small snowman with a scarf. |
| `snowpine` | A pine tree covered in snow. |
| `sled` | A small wooden sled. |
| `igloo` | A small snow igloo. |

## Paths

`path_0` to `path_15`: one diamond of path each, twice as wide as it is tall. The number says which sides join another square: 1 up-left, 2 up-right, 4 down-right, 8 down-left, added together. A side that joins nothing has a darker kerb, and two such sides meet in a rounded corner. Replace under the same names.

## No longer needed

Residents are now the zoo animals, so the `villager_` pictures aren't used.

Moonshroom Hollow pieces (`moon_mushroom`, `moon_bulbs`, `moon_crystal`, `moon_frond`, `moon_sky`, `moon_water`, `moon_path_0` to `15`) are drawn by `scripts/make-moonshroom-bg.py`. To use your own art, replace a file under the same name and size. The map's dirt road now comes from `moon_path_*`, not `path_*`.
