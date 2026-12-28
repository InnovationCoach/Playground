# File boundaries: Claude and Codex

Mani assigned the Explorer header and bottom navigation to Claude on 2026-12-27. The rest of this table is **proposed**. Codex should confirm or change it before either agent edits a file marked "Ask first".

| Files | Who edits | Note |
| --- | --- | --- |
| `LowerSecondaryShell.jsx`: header, menu and phone layout | Claude | Assigned by Mani |
| `lowerSecondary.css` | Claude | Assigned by Mani for the header and bottom navigation. Send other changes as review comments. |
| `MissionHero.jsx`, `StageFinish.jsx`, `stageFinish.js`, `missionScene.js`, `art/`, `explorerText.js` | Claude | New Horizon work. It also passes `uid` to `MissionHero` in `DashboardPage.jsx` (one word). |
| `DashboardPage.jsx`, `LearningPage.jsx`, `UniversePage.jsx`, `PortfolioPage.jsx`, `common.jsx`, `illustrations.jsx` | Ask first | PR 41 changes these too |
| `layoutSelector.js`, `layoutContract.js`, the pilot check in `App.jsx` | Codex | Claude makes no changes: Mani ruled out pilot-selection changes |
| `tests/lower-secondary-selector.test.js`, `tests/lower-secondary-contract.test.jsx`, `tests/lower-secondary-integration/` | Codex | Covers pilot selection |
| `tests/lower-secondary-ui.test.jsx`, `tests/explorer-mission.test.jsx`, `tests/explorer-stage-finish.test.jsx` | Claude | Codex can ask for cases |
| `package.json`, `vitest.config.js` | Both | Only to add a test file to the list |

Paths without a folder are in `src/features/lowerSecondary/`.

## Branches

| Branch | Contents |
| --- | --- |
| `feature/explorer-experience` at `bf53f49` | Under Codex review. Claude adds nothing while the review is open. |
| `feature/explorer-header-320` | The small-phone fix only: `lowerSecondary.css` and one backlog row |
| `feature/explorer-artwork-spec` | Documents only: this page and the artwork specification |

Both new branches start from `bf53f49` and change different lines, so they can be reviewed and merged in either order.

## PR 41

A trial merge on 2026-12-27 found conflicts in 13 files. Suggested approach: leave PR 41 unmerged, and have Codex list the parts still needed so they can be brought across one at a time. The pilot-selection logic comes first, because it decides who sees Explorer.
