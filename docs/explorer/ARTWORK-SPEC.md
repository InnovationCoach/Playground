# Explorer artwork: final specification

For ChatGPT, who draws the pictures, and Claude, who adds them to the app. It covers the wide scene on My Day. The measurements come from the built screen at commit `bf53f49`, from 320px phones to 1600px computers. If that screen's layout changes, check them again.

**Style:** cinematic, stylized 3D. Mani approved the Neo-Bangkok 3D concept as the style reference on 2026-12-27. Give ChatGPT that picture along with each prompt. This replaces the earlier flat vector style.

The prompt wording describes that picture. Where the two differ, follow the picture.

## Neo-Bangkok results

| Check | Result |
| --- | --- |
| Received | Original PNG, 1774 × 887 pixels, already 2:1, so nothing was cropped |
| Exported | 2400 × 1200 pixels, WebP at quality 87, 214 KB. Made from the original PNG, which replaced an earlier compressed copy. |
| Enlarged | 1.35 times. This adds no new detail. It looks clean at normal size but slightly soft on high-resolution screens. No larger original exists. |
| Compression | No visible loss beside the enlarged original |
| Text on the picture | At least 8.1 to 1 in 30 views: 10 widths from 320 to 1600 pixels, short and long titles, English and Thai |
| Cropping | Sails, pavilions and spire stay visible at every width. Tablets lose only sky. The narrowest phones lose a little of the building at the right edge. |
| Calm view | Downloaded no picture in tests, including after a reload and on a new device |
| Still needed | A check of the Thai details by someone who knows them |


## Shared scene results

| Check | Result |
| --- | --- |
| Status | Candidate. Waiting for Mani to approve it, and not in the app. |
| Received | Original PNG, 1774 × 887 pixels, already 2:1 |
| Test export | 2400 × 1200 pixels, WebP at quality 90, 219 KB, enlarged 1.35 times. No visible compression loss. |
| Text on the picture | At least 8.5 to 1 in the same 30 views, tested with EcoCool |
| Cropping | Flag, hill and path stay visible at every width |
| Calm view | Downloaded no picture in tests, including after a reload and on a new device |


## Where the pictures came from

Both were made with ChatGPT image generation. The tool doesn't show its model version. Neo-Bangkok was made on 2026-12-27. The shared scene was made on 2026-12-28 with Neo-Bangkok as its style reference.

**Neo-Bangkok prompt:** Create original SPARK Horizon Neo-Bangkok 2040 mission hero artwork, a premium stylized 3D architectural miniature render, wide panoramic 2:1 composition. NOT flat vector art. Soft realistic materials, subtle depth, beautiful restrained dawn lighting, calm educational environment for teens. Strict composition for UI overlay: left 52 percent is almost empty pale sky with only simple low river along bottom 28 percent; no text or UI. Top 44 percent is plain pale blue sky, top edge approximately #D6ECFF, sky behind left text area never darker than #B9CFE6. All main architecture landmark concentrated inside x56%-92%, y48%-92%, comfortably clear of edges. A compact riverside Bangkok district of Thai inspired low buildings with green roofs, purple #8250A0 solar shade sails clustered below an original modest temple-inspired spire, raised flood-resilient pedestrian walkway, calm river along bottom, one bare unshaded street warm apricot indicating urban heat. Restrained navy #003C69 accents, natural leaf greens, soft cream architectural surfaces. Original architecture rather than copying existing landmarks. Keep entire city low in composition so removing upper 44 percent still leaves a coherent scene. Avoid big sun, avoid large lime areas (reserved for UI button), avoid crowds, signage, any letters numbers logos watermarks. Enough clear large forms to read on a 320px display; beautiful sophisticated crafted 3D world, not childish toy, not busy futuristic skyline. Output widest possible 2:1 image. This is the image only, not a dashboard mockup.

**Shared scene prompt:** Use the attached approved Neo-Bangkok picture as the STYLE reference only. Create a new SPARK Horizon shared fallback landscape, not a city. Match reference's cinematic stylized 3D rendering, believable slightly simplified surfaces, warm low dawn lighting, clean fine detail and pale blue-lavender-pink sky. Wide panoramic 2:1 image at highest available native resolution, ideally at least 2400x1200. Scene: rounded green hills, hazy pale blue distant mountains, a cream path winding from bottom center toward a small purple #8250A0 flag on a hill in the right half; a few rounded leafy trees and sparse purple flowers. Flag and hill are the clear focal landmark. No buildings, no people. Composition for overlaid interface: left 52% almost entirely plain bright sky, simple low land only along bottom 28%; all important flag and hill details inside x56%-92%, y48%-92%. Keep flag fully below upper 44% boundary so cropping away upper sky retains it. Upper 44% plain pale sky, no sun disc or strong clouds, top edge near #D6ECFF; sky behind left text no darker than #B9CFE6. Keep left 18% and right 5% free of important subjects. Restrained navy #003C69 accents if needed. Do not use bright lime for big areas. Calm, premium, inviting adventure for teenagers, not cartoonish. Smooth sky without banding; crisp landmark. No writing, text, letters, numbers, signs, logos, watermark or UI. Render only the new countryside image, preserve the original reference unchanged.

## Prompt

Join three parts: the opening, one scene, then the ending.

**Opening:** Cinematic, stylized 3D illustration, very wide 2:1 format, like a frame from an animated film. Soft, low, warm light with a pastel sky: pale blue at the top, lavender lower down, a touch of pink at the horizon. Believable materials such as pale stone, warm wood and green roof tiles, kept clean and slightly simplified, not photorealistic. Lush green planting with small purple flowers. Purple #8250A0 for the one feature that matters most, navy #003C69 for small structural details. Crisp landmark, faint and hazy far background, calm open space.

**Ending:** The left half is calm: only pale open sky above, with a low, simple strip of land or water along the very bottom. The landmark stands in the right half, in the lower half of the picture, and stays clear of the right edge. The top of the picture is plain pale blue sky with no strong clouds. Original artwork. No text, letters, numbers or logos. No real people or existing characters. Anyone shown is a teenager, not a small child.

## Scenes

| Program | Scene | Landmark | When |
| --- | --- | --- | --- |
| Neo-Bangkok 2040 | Approved. A riverside deck with green-roofed Thai-inspired pavilions, purple shade sails, a raised walkway and a small temple-inspired tower with a gold spire. Calm river in front and open sky on the left. | Purple sails below the spire | Done, waiting for review |
| Shared scene | Rounded green hills and pale blue mountains. A cream path winds from the bottom centre up to a small purple flag on a hill. A few round trees. | Purple flag at the end of the path | Candidate, waiting for approval |
| EcoCool | A community garden in strong heat. A purple shade sail protects thriving seedlings beside a post with a small sensor box. The unshaded row next to it droops. Low Bangkok shop-houses in the distance. | Shade sail over the seedlings | Now |
| Hex-City Thailand | Five hexagon platforms float on wide calm flood water, joined by flexible bridges. Each holds a small Thai-inspired house with a purple or apricot roof and a garden. One platform rides slightly higher. Nobody is in danger. | The linked hexagons | Now |
| Level Up Your Brain | A teenager seen from behind at a wide desk by a large window, adjusting three big dials for light, sound and time, like a studio engineer. Headphones, a plant and an open notebook. Quiet morning city outside. No brain pictures and nothing that suggests a diagnosis. | The three dials | Now |
| Solar Motion | A small student-built solar car with a tilted purple solar panel on a quiet test road. One strip of the panel is in the shadow of a single tree. Rounded green hills and blue mountains behind. | Tilted panel | When the program joins main |
| Mission Academy | A calm training deck on a small moon, open to a very pale dawn sky. Four open bays hold a star chart, a pendulum, a drafting table and a plant with a water filter. One crew seat is empty. | Empty crew seat | When the program joins main |
| My Creative Space | A long open worktop with a half-drawn comic page, a small architectural model, a camera and a sound recorder, each clearly mid-project. Tall windows and a soft apricot sky. | Half-built model | Hold: no Horizon screen uses it yet |
| App Development Studio | No scene until Mani describes the program. | To be decided | Hold: needs a description |

## File names

All files go in `src/features/lowerSecondary/`.

| Program | Program ID | File |
| --- | --- | --- |
| Neo-Bangkok 2040 | `neo-bangkok-2040-2026` | `art/neo-bangkok-2040-2026.webp` |
| Shared scene | (any program without its own) | `art/shared.webp` |
| EcoCool | `ecocool-smart-garden-2026` | `art/ecocool-smart-garden-2026.webp` |
| Hex-City Thailand | `hex-city-thailand-2026` | `art/hex-city-thailand-2026.webp` |
| Level Up Your Brain | `level-up-your-brain-2026` | `art/level-up-your-brain-2026.webp` |
| Solar Motion | `solar-motion-solar-car-2026` | `art/solar-motion-solar-car-2026.webp` |
| Mission Academy | No program ID yet | None yet |
| My Creative Space | Not a program | None yet |
| App Development Studio | Not found in SPARK | None yet |

Every other program shows the shared scene, never another program's picture.

## Where things go

| Part | Area | Rule | Why |
| --- | --- | --- | --- |
| Words | Left 52% | Only pale sky above the bottom 28%. From 35% across, a building may rise to 38%. Low, simple land or water is fine below that. No bright glare, dark cloud or fine detail. | Titles and the button sit here on computers. |
| Landmark | 56% to 92% across, 48% to 92% down | The whole landmark fits inside. | This part shows at every screen size. |
| Top | Upper 44% | Plain sky. A tall tip, such as a spire, may reach into it. | Tablets cut this part off. |
| Top edge | Full width | Plain pale blue, close to #D6ECFF. | On phones and tablets the app fades it into a panel of that colour. |
| Left and right edges | Left 18%, right 5% | Nothing important. | The narrowest phones cut these off. |

Sky colours behind the words must be no darker than #B9CFE6. That keeps the navy text at about 8 to 1 contrast.

## File

| Item | Rule |
| --- | --- |
| Finished size | 2400 × 1200 pixels, 2:1. Make it as wide as the tool allows, then crop. |
| Format | WebP, sRGB, no transparency |
| File size | 220 KB or less. If that visibly harms the picture, Claude reports it instead of lowering the quality. |
| Name | The program ID, as in the table |
| Send to Claude | The original file at its largest size, not a screenshot or a chat preview. Add the exact prompt, the tool and the date. |
| Enlarging | An original narrower than 2400 pixels has to be enlarged, which softens it. Claude reports by how much. |

## Check before accepting

- Shrink it to 320 pixels wide. The landmark is still clear.
- Cut off the top 44%. The scene still makes sense.
- Cover the left half. Nothing important is lost.
- Squint. The landmark stands out, not the sky or the sun.
- There are no stray letters, extra fingers or copied buildings.
- Lime #96D700 isn’t used for anything big. It belongs to the main button.
- It looks like the same world as Neo-Bangkok: same light, materials and amount of detail.
- The sky has no visible bands or blocks after compression.
- Edges on the landmark stay crisp at full size.
- Someone who knows Thailand has checked the Thai details.

## Not needed now

- Dark versions. Explorer only has a light look today.
- A separate phone picture. Phones use the same file, cropped.
- Alt text. On this screen the picture is decoration, so screen readers skip it. A picture used anywhere else needs alt text in all three languages.
- Mission cards and achievement marks. No built screen uses them yet.

## Adding a picture

1. ChatGPT sends the files and details above to Mani.
2. Mani accepts or returns each picture.
3. Claude adds the file and one line in `missionScene.js`, then checks it on phone, tablet and computer sizes, in calm view and in three languages.

Calm view never loads the picture.
