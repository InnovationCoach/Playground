# Skyline (every learner)

**Ages, 2026-12-30:** Skyline is the shared learner experience for all ages. It replaces the split by age between Explorer and Skyline. Coach, parent and admin screens are unchanged. Not deployed until the owner approves the release.

It replaces the front of My Dashboard (`#/dashboard`), Projects, Portfolio and Future, and its menu stays on every page.

Creative Space (`#/dashboard/creative`) holds every making tool: 3D Studio, Micro:bit Robot Lab, Canva, Portfolio maker and project evidence, with the learner's notes and the focus timer.

## What depends on age

The design does not. Access does, and it is the same as before:

| Learner | What Skyline shows |
| --- | --- |
| Secondary account, any age or age unknown | Today, Projects, Portfolio, Future and the full More menu |
| Primary account (`ageBand: 'primary'`) | A simpler Today with Junior Explorers, My Universe, Portfolio, worksheets and Messages. No secondary activities, projects library, goal setting or AI helper |

Each program still states its own age range, and a coach still assigns it. Pages keep their own guards.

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

`readDesign()` in `src/features/skyline/skylineSwitch.js`. Every student gets Skyline, also when the server is slow, fails or does not know the age. One exception: a staff override of `existing` on `GET /api/me` keeps that learner on the current dashboard. A staff override of `lower-secondary` no longer has an effect, because Explorer is replaced. No server change was needed.

Explorer's code stays for the made-up pilot accounts on the local emulators (`VITE_EXPLORER_PILOT_UIDS`).

To see the screen with made-up records and no services at all:

```
npx vite --config tests/skyline-preview/vite.config.js
```

Then open `http://127.0.0.1:5197`. Add `?learner=new`, `?learner=quiet`, `?courses=error`, `?courses=loading`, `?courses=mixed`, `?edmentum=off` or `?edmentum=failed` for the other states, and `?account=primary` for a primary account.

## Light and dark

Skyline follows the learner's own choice in Settings (Light, Dark or System). Light is the default.

- Name every surface colour: add it to the `--sky-*` list in `skyline.css` and give it a dark value in `skylineDark.css`. A test fails if one is missing.
- `--ls-purple` is for words, icons and outlines. `--sky-fill` goes under white words.
- The last part of `skylineDark.css` darkens the older pages that open under the learner menu. It applies only when that menu is on the page, so coach and parent pages don't change.
- Still light in dark mode: Course discovery (`#/courses/discover`) and the picture crop window. The activities keep their own colours.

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
| EcoCool | garden in the sun | science: the same garden as heat |
| Level Up Your Brain | study desk | science: pathways in a brain |
| Robo-Buddy | robot on a desk | studio: robot taken apart |
| Project Voyager | truck under a solar roof | studio: body lifted off |
| Invent a product | the Projects picture | studio: a bike light in three versions |
| StreetPaws | street feeding station | the same setting |
| Hex-City | floating platforms | the same setting |
| Neo-Bangkok 2040 | canal street with a temple and a long-tail boat; signs in English | the same setting |
| Genesis Engine | film stage | the same setting |
| Passion Project | adapted guitar on a workbench | the same setting |

The owner approved the last ten on 2026-12-30. Every program in the catalogue now has one. Files are in `art/places` and `art/covers`, 1600 × 1000 or 1200 × 750 WebP, made from our own 3D scenes.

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
