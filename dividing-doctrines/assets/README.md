# Dividing Doctrines visual assets

Use `manifest.json` as the authoritative mapping from question-bank category IDs to assets. Paths are relative to this directory. All 16 category IDs are taken from `../question-bank/index.json`. The folders are intentionally present even before illustrations arrive.

## Adding a production illustration

1. Upload the original selected PNG to `categories/<ID>/card.png` or `categories/<ID>/emblem.png`. Use transparent PNG for standalone emblems when available; preserve source artwork and aspect ratio.
2. Set the corresponding manifest field to the relative path (e.g. `categories/WCP/card.png`). Leave missing fields null.
3. Change the category status to `approved` only once the listed assets are approved for implementation. For mixed approval, leave unapproved paths null; only approved images belong in the manifest.
4. Run `python dividing-doctrines/assets/validate.py` from the repository root.

The application must resolve approved, non-null paths by exact category ID. If the path is missing or not approved, render a text-only fallback. Do not guess based on filenames or image appearance. Category images with baked-in typography should be treated as complete cards or design references, not cropped to extract artwork without approval. Render actual category titles as accessible HTML text.

## Other assets

- `brand/`: palette, brand guidelines, approved logo (SVG when genuinely vector; PNG otherwise).
- `references/`: selected visual and UI references, not automatically production assets.
- Exploratory alternatives belong outside this production directory.

The WCP Worn Threshold card is the designated visual reference and is registered in the manifest. Existing descriptive filenames are valid when their exact relative paths are registered. Null image paths indicate missing artwork.
