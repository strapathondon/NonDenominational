# Curiosity · Dividing Doctrines

Curiosity is the locally runnable Dividing Doctrines editorial prototype. Begin a guided exploration, or open a category or doctrinal dimension from the searchable topic index. Select an answer, save it, and open the available reading or vocabulary. The category reflection lets you revisit answers and see where you have expressed uncertainty or left a question open.

## Run locally

The prepared distribution opens directly in a current Chrome, Edge, Firefox or Safari browser with ES module and import-map support. Extract the entire distribution to one folder and open `open.html`. Keep its adjacent `src` and `assets` folders with it. Chrome was tested. This route requires no installation.

To build from a checkout, install Node.js 20 or newer. From the repository root run the following commands.

```sh
cd dividing-doctrines/curiosity
node scripts/serve.mjs
```

Open the local address printed by the server, usually `http://127.0.0.1:4173/`. The server listens on loopback. Set the `PORT` environment variable to choose another port. Restart after a source or question-bank edit. With npm available, `npm run dev` runs the same command. No package installation is required.

```sh
node scripts/build.mjs
node --test tests/curiosity.test.mjs
```

The production output is `dist/`. Its `index.html` serves from a static web server. Its `open.html` opens directly from disk. Both run the same modules. The build reads the adjacent question bank and manifest, copies the approved artwork at its registered paths, and generates the offline entry. Keep generated output outside version control.

## Implementation

| Location | Responsibility |
| --- | --- |
| `src/content.js` | Load and index the authored categories, questions, vocabulary, sources and manifest. Resolve exact inline anchors and approved artwork. |
| `src/engine.js` | Evaluate rules in source order, track active answers, apply selection rules and confirmations, and compute reflections. |
| `src/state.js` | Store responses, revisions, skips, asked history, variant choices and a guided bookmark in versioned browser storage. |
| `src/pages.js` | Build the field guide, topic index, category introductions, dimension links and reflections. |
| `src/reader.js`, `src/vocabulary.js` | Render authored prompts, choices, prior answers, explicit submission, clarifications, reading and definitions. |
| `src/app.js`, `src/ui.js`, `src/style.css` | Route and render views, handle interactions, provide accessible controls and apply the Contemplative Garden palette. |

The repository had no installed application framework. Native browser ES modules and a Node build were chosen because the development environment could run and verify them offline. Navigation uses URL fragments, including stable question IDs, so both editions can open or bookmark an individual question. Participant answers stay in local browser storage. File and web editions can have separate progress, as can different browsers, file locations and server ports. Private browsing or clearing browser data can remove it.

## Editorial dependencies and decisions

- All spotlight IDs are currently empty. Each set opens in authored order. The homepage showcases the Worn Threshold artwork registered as the visual reference. Selecting its plate opens Worship & Christian Practice.
- The manifest currently registers nine approved category illustrations. Seven category introductions use text. Adding a registered image and rebuilding integrates it automatically.
- The category vocabulary arrays have no separate ranked Vital Vocabulary subset. Their disclosures present the authored terms in bank order. Status, expanded notes and source references appear with definitions. Same-anchor annotations appear once.
- Sacramentology offers a local editor preview selector for SAC-11 and SAC-11B. Its default selects neither. HAM-12 displays the current bank prompt with the older wording in its editorial note. Soteriology retains its reconstructed SOT-R identifiers.
- Eschatology's future-tribulation clarification and Prolegomena's rational-justification follow-up require explicit input. The criterion for a meaningful creed selection at P5.4 is unresolved. That confirmation stays unset. Other authored routes into P5.5 continue to work.
- Optional questions are offered individually. Skipping records a separate action. Revising a prerequisite can move an answer into history. Only currently applicable responses participate in routing. Returning to an eligible question restores the last recorded response. Revising support clears the affected clarification.
- The bank has no semantic uncertainty flag on answer choices. The reflection recognizes explicit uncertainty phrases in the selected wording, including qualified affirmations, and displays the complete response. This display convention has no effect on routing. An editor-reviewed choice annotation would provide more precise coverage in future editions.
- Vocabulary readings are question-level. Response-specific tradition mappings, confessional explanations and camp badges await authored material. Conversion decisions and other content-review flags are recorded in the question bank. [Conversion record](../question-bank/CONVERSION.md)

## Verification

Run the original validators from the repository root. The question-bank validator requires Python 3.10+ and `jsonschema>=4.18,<5`.

```sh
python -m pip install "jsonschema>=4.18,<5"
python dividing-doctrines/question-bank/validate.py
python dividing-doctrines/assets/validate.py
```

The Node suite exercises routing, selections, answer revision, confirmations, optional and conditional displays, uncertain and skipped responses, persistence, navigation, vocabulary, artwork, and a guided pass across all categories.

For the optional browser suite, install Playwright and Chromium in a development environment. Set `CHROMIUM_PATH` to an existing Chrome or Chromium executable if needed. From this directory run `node tests/browser.cjs --screenshots` after building. It opens the real offline entry, then supplies the production files directly to Chromium with Playwright request interception to test the web entry without a network dependency. The build host could start the HTTP server, but its network policy prevented a live loopback preview. Browser checks covered 1440, 390 and 320 pixel widths. They included keyboard access to definitions, exclusive choice behavior, editing a Soteriology branch, long response layouts, reload persistence, category reflection and reset.

[Desktop landing](screenshots/landing-desktop.png) · [Topic index](screenshots/directory-desktop.png) · [Soteriology](screenshots/soteriology-desktop.png) · [After answering](screenshots/after-answer-desktop.png) · [Mobile landing](screenshots/landing-mobile.png) · [Mobile reader](screenshots/question-mobile.png)
