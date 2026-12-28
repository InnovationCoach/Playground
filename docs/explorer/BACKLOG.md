# Backlog

Owner of EXP-001 to EXP-006: Claude, on `feature/explorer-experience`. "Built" means built and tested on this branch only.

| ID | Status | What changed |
| --- | --- | --- |
| EXP-001 One next action | Built | Home, My Dashboard / My Day and Goals all call the existing `startHere()`. The separate suggestion on Home is removed. |
| EXP-002 Purpose, length, first step | Built | Each action shows a reason and a first step. Length appears only when the project author recorded one. |
| EXP-003 Coach help | Built | Messages is in the learner menu and All tools. Learners are told that only a coach can start a chat, and what to do meanwhile. No permission changed. |
| EXP-004 Floating controls | Built | The self-opening tracker and the floating Spark AI button are removed. One button in the top bar opens the assistant. |
| EXP-005 Wording | Built | Diagnostic assumptions, "overdue" warnings and streak pressure are reworded. The optional neurodiversity program stays. |
| EXP-006 11–14 layout | Built, switched off | My Day, My Quest, My Universe, My Progress. Creative Space is first under More. |
| EXP-006 My Day in the Horizon style | Built, switched off | One scene, one next action, one main button, and the project's own stages. Calm view leaves out the scenery and the extra suggestions. The top bar and shared components are unchanged. |
| EXP-006 Small-phone header | Built, switched off | Top-bar buttons and bottom menu labels no longer overlap from 320px up, in English, Thai and Chinese. |

## Order of the next action

A coach's revision request, today's goal step, the project session in progress, then suggestions. The design proposed the project session before the goal step. **Decided by Mani on 2026-12-27: keep the goal step first.** This is the existing order, so older learners see no change in order.

## Finishing a stage

Built, switched off. My Day marks a newly finished stage until the learner opens the next step or their work, with one marker in the scene for every finished stage. The next action keeps its agreed order. The record is kept on the device only, so a stage finished on another device may not be marked.

## Before any pilot

| Item | Owner |
| --- | --- |
| Server contract: connected on `feature/explorer-live-contract`, not released. Decide who gets Explorer first: releasing it switches on every verified learner aged 11–14 | Mani |
| Confirm the blockers in draft PR 46 are resolved by the live server | GPT and Gemini |
| Merge overlap: `codex/lower-secondary-followup` (PR 41) changes the same `src/features/lowerSecondary/` files | GPT and Claude |
| Fix the coach approval defect ([handoff](handoffs/GEMINI-COACH-APPROVAL-DEFECT.md)) | Gemini |
| A fluent speaker checks the new Thai and Chinese text | Mani to assign |
| Translate the cards in My Quest, My Universe and My Progress (still English) | Claude |
| Replace the stand-in scenes in `src/features/lowerSecondary/art/` with final artwork | ChatGPT |
| Test with VoiceOver and TalkBack, and on real phones and tablets (checked only in a 360px browser window so far) | Claude with a tester |
| Try it with learners aged 11–14, with consent | Mani |

## Later

- Learners asking a coach for a chat inside the app. This needs new messaging permissions, so it needs a security review first.
- `AdaptiveDashboard.jsx` and `SENSupportDashboard.jsx` look unused. Confirm, then remove.
- Streak and rest-day counting still runs on the server for older learners; only its wording changed.

If Explorer is not ready by January 4, its activation is deferred.

## Who owns what

Gemini: Creator, practical innovation workflows, `server/`, rules and scripts. GPT: native Mastery architecture and technical integration. This branch changes none of them. It does change wording in shared program files (`ecocoolInteractive.js`, `libraryProgramsData.js`, `pblInteractivePacks.js`), so tell Gemini before merging.
