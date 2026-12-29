# Skyline (ages 12–18)

**Ages, 2026-12-29:** the owner widened Skyline from 15–18 to 12–18 "for now". Explorer keeps age 11, primary accounts, classes whose range includes 11, and any learner staff set to `lower-secondary`. To go back, set `SKYLINE_MIN_AGE` to 15.

The first screen for older learners, chosen by the owner on 2026-12-28. Branch `feature/skyline-15-18`, cut from `feature/explorer-live-contract` (`ef25517`). Turned on from the server's answer on `feature/skyline-live`, after the owner's request on 2026-12-28; not deployed until the owner approves the release.

It replaces only the front of My Dashboard (`#/dashboard`). `#/dashboard/universe` and every other page keep their current design. Explorer covers age 11 and the other cases listed above.

## What each part reads

| Part | Record | When there is nothing |
| --- | --- | --- |
| Next step | `nextActionFor()`, the same answer as Home, My Dashboard and Goals | Join a class, or set a first goal |
| This week | `targetDate` on goals and `dueDate` on goal steps, plus today's undated steps | Says nothing has a date yet |
| My projects | Enrolled and class projects, their own stages | Offers Find a project, which opens search; a failed read offers a retry |
| From your coach | The newest approved or change-requested submission with written feedback | Says there is none yet |
| Ready to showcase | `readiness()` of the term project in PBL Studio, 10 parts | Invites the learner to start one |
| My courses | Edmentum courses, only when the account is linked | Hidden until linked; linked with no courses says so; a failed sync offers a retry |

**Projects and Edmentum work have no due dates in SPARK**, so the week shows only dates from the learner's goals. Nothing is estimated.

## Who gets it

`readSkylineContract()` in `src/features/skyline/skylineSwitch.js` reads `GET /api/me`, the same answer Explorer uses. It needs `reason: 'older'` or `reason: 'eligible'` on verified evidence, with a verified age of 12 to 18 or a staff-assigned class entirely in that range. No server change was needed. An error, a slow answer, an unverified age, or age 19 and over keeps the current dashboard. A staff override of `existing` keeps one learner on it too.

## The pilot switch

`skylinePilot()` in `src/features/skyline/skylineSwitch.js` needs all three: the local Firebase emulators, a build made with `VITE_SKYLINE_PILOT_UIDS` (a comma-separated list of account ids), and the signed-in student in that list. A production build has neither, so no link, coach or learner can open it.

```
VITE_API_MODE=live VITE_SKYLINE_PILOT_UIDS=<seeded learner id> npm run dev
```

Open the app with `?emulators=1`. To see the screen with made-up records and no services at all:

```
npx vite --config tests/skyline-preview/vite.config.js
```

Then open `http://127.0.0.1:5197`. Add `?learner=new`, `?learner=quiet`, `?courses=error`, `?courses=loading`, `?courses=mixed`, `?edmentum=off` or `?edmentum=failed` for the other states.

## Known gaps

1. **Projects.** `net-zero-microgrid` and `project-arachne`, the two projects drawn in the design, are outlines in the coach's planning list (`programCatalogue.js`). They have no sessions, so learners can't open them yet.
2. **Pictures.** Only those two and Biomechanics & Robotics have their own; every other project shows the campus.
3. **Language.** A fluent speaker checks the Chinese and Thai.
4. **Welcome tour.** A learner's first visit to any other page opens the current layout's tour, which describes screens they don't have. Explorer has the same gap.
5. No test with screen readers or real phones yet.

## Pictures

Rendered for SPARK from original three.js models on 2026-12-28; no outside artwork. `campus.webp` 2560 × 880, `campus-phone.webp` 780 × 1220, `microgrid.webp` and `robot.webp` 960 × 560.

## Pictures (visual mix, 2026-12-29)

The owner chose a mix of three picture styles. Today shows the active mission in its real setting. Projects uses the style that suits each mission (`view` in `src/features/skyline/missions.js`): `place`, `studio` (taken apart, parts labelled) or `science` (close-up or data picture, always captioned as an illustration).

| Mission | Today | Projects |
| --- | --- | --- |
| Kinetic | walkway with lit tiles | the same setting |
| Biomechanics | robot on concrete | science: toe hairs |
| Solar Motion | car on a road | studio: car taken apart |
| Vital Flow | blood cells | science: arteries |
| Project Exodus | crew habitat | the same setting |

The other missions keep their earlier pictures until new ones are approved. Files are in `art/places` and `art/covers`, 1600 × 1000 or 1200 × 750 WebP, made from our own 3D scenes.

When a goal step is next and a project is also waiting, the mission leads Today and the goal step sits in one row under it. With no project waiting, the goal step leads.

Preview without live services: `npx vite --config tests/skyline-preview/vite.config.js`, then `?view=projects` and `?missions=kinetic,solar`.

### Reference standard

`covers/solar.webp` and `places/kinetic.webp` set the standard for the other pictures, after the design review of 2026-12-29:
`places/exodus.webp` is the first picture rebuilt to it.

- Parts stand out from the background. The backdrop is mid-grey, with one strong light and a clear shadow.
- The picture shows what the mission is for. On the walkway: footsteps, a light line, a battery unit charging.
- Objects belong to the place. The tiles are set into the floor.
- The page never hides the subject. Check the picture in Today and Projects, on a phone too, not only as a file.
- Science pictures always say "Illustration" and never look like measured data. The battery gauge shows no numbers.
