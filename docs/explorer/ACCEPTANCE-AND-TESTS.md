# Acceptance criteria and test results

Tested 2026-12-27 on local emulators with made-up accounts only.

## Acceptance criteria

| Criterion | Result |
| --- | --- |
| Home, My Dashboard / My Day and Goals show the same next action | Met. Compared in the browser for an older learner; same function and records everywhere |
| Reason and first step shown; a length only when recorded | Met. Tests cover missing, zero, negative and invalid lengths |
| Learners are told what coach messages can and cannot do | Met |
| Nothing opens itself or floats over the page | Met for the Spark AI Assistant. Ask Spark's floating button still appears on emulators, where that feature is on; it stays off for real learners |
| No streak pressure, "overdue" warnings or diagnostic assumptions in the changed screens | Met |
| Four sections, with Creative Space under More; old addresses still work | Met |
| Layout reaches no real learner, older learner, coach or parent | Met. Checked with a non-pilot 11–14 learner, an older learner, a coach and a parent |

## Automated tests

| Suite | Result |
| --- | --- |
| Unit and component | 1,742 passed |
| Security rules and emulator-backed | 184 passed |
| Server API | 305 passed |
| Universe | 554 passed |
| Production build | Passed. It contains no pilot account list |

Some existing tests were changed because the behaviour changed on purpose: the learner menu and All tools now include Messages, streak wording, where XP and badges appear in the Explorer layout, and removal of the second suggestion engine.

## Browser checks

| Check | Result |
| --- | --- |
| Learner states | Seen live: no class, waiting for coach, project not started, revision requested, no goal yet. Tested in code only: session in progress, everything done, records unavailable |
| Phone (385 px), tablet (820 px), laptop (1280 px) | No sideways scrolling. On phone and tablet, text contrast is at least 4.5:1 (3:1 for large text) and controls are at least 44 px |
| My Day before scrolling, on a phone | 10 controls, one main button |
| Keyboard | The main controls on My Day are reached in order with a visible focus ring; Escape closes help and Spark AI and returns focus |
| English, Thai, Chinese | My Day, menu and help are translated. Cards in the other three sections are still English |
| Reduced motion | Style rules stop movement in the layout. **Not run with the system setting on** |
| Screen readers | Names, headings and roles checked. **Not tested with VoiceOver or TalkBack** |
| Real phones and tablets | **Not tested** |
