# Gemini task: Nira (AI Health Officer) character sheet and portrait

Written by Claude on 2026-12-13 for Step 0 of `docs/UNIVERSE-BUILD-PLAN-2026-12-13.md`.
Read AGENTS.md first. No deploys, no production data, nothing merged.

## Why
The 7th crew role (Health Officer, `medic`) has been on main since PR #93 but has no art. In stories and on the journey she shows a badge, not a face. Every new comic story will have seven roles, so she needs a sheet before any panel is made.

## Where to work
Branch `feature/universe-nira-art`. Make your own worktree from it; don't use the shared folder:

```bash
git worktree add .gemini/worktrees/nira-art feature/universe-nira-art
```

## What to make
Follow `docs/UNIVERSE-COMIC-CHARACTER-BIBLE.md`. The house style line and Nira's **Look** text go into every prompt word for word.

1. **Sheet:** `tools/story-art/sheets/medic.webp`, 2048 × 1024. Use the same prompt structure as `sheet-envoy` in `art-manifest.json`: a turnaround on the left, four expressions on the right (happy smile, focused checking a reading, surprised wide eyes, encouraging thumbs-up). Role colour `#f43f5e` with `#fecdd3` glow. Up to five tries; keep the best. **Stop here for Mani's approval of the sheet.**
2. **Portrait (after the sheet is approved):** `public/cosmos/story/characters/medic.webp`, 384 × 384. Use the approved sheet as the reference image, following the `portrait-envoy` prompt pattern.
3. Add manifest entries `sheet-medic` and `portrait-medic` (`kind`, `character: "medic"`, `file`, `model`, `prompt`, `generatedBy`, `generatedAt`, `reviewStatus: "pending"`, `notes`). Don't fill in `approvedBy`; only Mani approves.

## Hard rules for this character
- No cross emblem of any colour, and no needles, blood, wounds or hospital beds. Health is shown by the heartbeat-light wrist band and the water flask.
- About 15 in appearance, original, not a likeness of anyone, and no franchise look-alikes.
- No text, letters or numbers anywhere in the image.
- Budget: a few cents per try. Stop and report if you would go over US$1.

## Hand back
Run `npx vitest run tests/universe-comic-story.test.js` and commit to `feature/universe-nira-art`, then tell the user. Claude then wires her in:
- `CHARACTER_ART.medic` and the `APPROVED_ART` entry in `storyArt.js`
- `medic` added to `STORY_ROLES` in `storyModel.js`
- removing the `MEDIC_ART` stand-in in `StoryPlayer.jsx`
- extending the portrait tests to cover seven roles

That wiring is done only after Mani approves the portrait on the review page (`npx vite --config tests/universe-preview/vite.config.js`, then `/story-art.html`).
