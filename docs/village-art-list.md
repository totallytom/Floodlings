# Village art still needed

The game runs with placeholders for these 15 pictures. The river already uses your water tile.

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
| `ground_grass` | A flat square of soft meadow grass seen from above, evenly lit, that repeats seamlessly on all four edges. No objects. (Not transparent.) |
| `house_1` | A small cosy cottage with a red roof, a wooden door and one round window. |
| `house_2` | A small cosy cottage with a blue roof and a flower box under the window. |
| `house_3` | A small cosy cottage with a green mossy roof and a little porch. |
| `bench` | A small wooden park bench. |
| `mailbox` | A small wooden mailbox on a post. |
| `picnic` | A wooden picnic table with a checked cloth. |
| `fountain` | A small round stone fountain with water. |
| `fence` | One short straight piece of wooden fence running from upper left to lower right. |

## Residents

Use the same style as your three Floodlings (attach one of them): a round animal head, facing forward.

| Name | Resident | Suggested animal |
|---|---|---|
| `villager_1` | Pip | hamster |
| `villager_2` | Mo | frog |
| `villager_3` | Juniper | fox |
| `villager_4` | Biscuit | puppy |
| `villager_5` | Nori | otter |
| `villager_6` | Clover | rabbit |
