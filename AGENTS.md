# Repository guidance

Dividing Doctrines is the immediate prototype priority. Read `docs/product-vision.md` and `dividing-doctrines/question-bank/README.md` before implementing changes.

- Preserve authored question text, choice order, stable IDs, and routing semantics. Do not invent theological or denominational associations, scores, or content.
- Load category and question data from the existing JSON question bank; do not duplicate it.
- Use `dividing-doctrines/assets/manifest.json` as the authoritative visual asset mapping. Match its keys to the question bank's exact category IDs. Resolve relative asset paths from the manifest directory. Only use non-null, approved category assets. Never guess an association from image appearance or filename.
- Missing artwork must render gracefully without a broken image. Do not generate replacement illustrations. Preserve approved artwork and its proportions.
- Use `dividing-doctrines/assets/brand/guidelines.md` for visual direction. Palette values are provisional until verified. The WCP Worn Threshold reference is registered under WCP in the manifest.
- Run the existing question-bank validator when changing content and `python dividing-doctrines/assets/validate.py` when changing visual assets. Report unresolved dependencies rather than silently inventing them.
