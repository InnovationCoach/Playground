# Gemini task: comic stories Phase 2, character sheets and Storm Shelter art

Written by Claude on 2026-12-04. Mani approved Phase 2 in chat ("lets go phase 2").
Read AGENTS.md first. No deploys, no production data, nothing merged.

**Read `docs/UNIVERSE-COMIC-CHARACTER-BIBLE.md` before making any image.** It has the house style
line, the cast, the formats, the panel list and the review checklist. Every prompt repeats the house
style line and the character's look text word for word.

## Mani's decisions so far

- Every crew role shows its hero portrait, **including roles held by learners and classmates** (they
  keep their own names). The heroes are original characters, never likenesses of real children.
- No franchise names or look-alikes anywhere: not in prompts, file names, code, comments or tests.
  The tests reject manifest prompts that name one.
- Budget for Phase 2: about US$5 of image generation (the proposal's estimate). Stop and report if
  you would go over US$8.

## Where to work

Claude's Phase 2 groundwork is on `feature/universe-comic-art`. **Start only once the user tells you
it is committed.** Then make your own worktree and branch, and leave the shared folder alone:

```bash
cd /Users/admin/Desktop/Saving_app/HearIsland
git worktree add -b feature/universe-comic-art-phase2 .gemini/worktrees/comic-art-phase2 feature/universe-comic-art
cd .gemini/worktrees/comic-art-phase2
npm ci
```

## What Claude already built (do not rewrite it)

- `src/features/universe/playground/story/art-manifest.json`: one entry per image with `model`,
  `prompt`, `generatedBy`, `generatedAt`, `reviewStatus` (`pending`, `approved` or `rejected`),
  `approvedBy`, `approvedAt` and `notes`. The 12 images you made on 2026-12-03 are listed as
  `pending`, with `model` and `prompt` empty.
- `artManifest.js`: the checks. Tests fail if an image on disk is not in the manifest, a listed file is
  missing, an approved entry has no approver, model or prompt, or a prompt names a franchise.
- `storyArt.js` `PANEL_ART`: panel illustrations by story, keyed `<sceneId>-<n>` (n counts the
  scene's panels from 1 in the story file, including panels with `when`). Empty for now. A panel with
  no entry shows its mood background.
- Review page: run `npx vite --config tests/universe-preview/vite.config.js` (port 5192) and open
  `/story-art.html`. It shows
  every image with its provenance and status. That is where Mani reviews.

## Step 1: provenance for the existing 12 images

Fill in `model` and `prompt` for each existing portrait and mood background in the manifest, exactly
as you made them. If you do not know one, leave it `null` and say so in `notes`; do not guess. Leave
`reviewStatus` as `pending`. If any prompt you used named a franchise, say which, and plan to
regenerate that image in step 3.

## Step 2: character sheets, then stop for Mani

For the six AI crew and Thalassa Control, make one sheet each as the bible describes (turnaround and
four expressions, 2:1, plain light background, up to five tries each, best one kept). Save them to
`tools/story-art/sheets/<id>.webp` and add manifest entries with `kind: "sheet"`, `reviewStatus:
"pending"`.

Run the tests, commit, and **stop**. Report to the user that the sheets are ready for Mani in the
review page. Do not start step 3 until the user tells you Mani approved the sheets (they will say
which, if any, to redo). Approval is recorded in the manifest as `approvedBy: "Mani"` with the date,
and only when the user tells you he approved.

## Step 3: portraits and Storm Shelter panels (after sheet approval)

1. Regenerate any portrait that does not match its approved sheet (with the sheet as the reference).
   Keep the file names. Update the manifest entry and set it back to `pending`.
2. Make the 19 Storm Shelter panels in the bible's panel list: 960 × 540 WebP, sheets attached as
   references, at most 3 characters, no text in the image, bottom third calm for speech bubbles.
   Save them to `public/cosmos/story/panels/crew-storm-shelter/<sceneId>-<n>.webp`.
3. Add each panel to the manifest (`kind: "panel"`, `storyId`, `panel: "<sceneId>-<n>"`,
   `pending`) and to `PANEL_ART['crew-storm-shelter']` in `storyArt.js`. That one map is the only
   client code you change.
4. Check the alt text of each panel in `stories/crew-storm-shelter.json` still describes your image.
   If one does not, list it in your report; do not edit the story yourself.
5. Keep each mission's art under 2 MB in total.

## Checks before you report

```bash
npx vitest run --config tests/universe-preview/vitest.config.js
npm run build
```

Then open `http://localhost:5192/story-art.html` and `http://localhost:5192/playground.html?crew=1`
(Lyra Spiral → any role → Start the mission) and look at every panel at phone width.

## Report

- Files added and changed, total art size, and image spend so far.
- For each image: its manifest id and whether it needed retries.
- Anything that drifted from a sheet, broke a rule, or that you could not do.
- Commit on `feature/universe-comic-art-phase2`. **Do not push** until the user says so.
- Leave your worktree in place and say where it is.
