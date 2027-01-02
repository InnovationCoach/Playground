# My Universe live Gemini verification

[Results for all 119 combinations](live-gemini-119.csv)

The first run returned 115 Gemini missions. Aurelia technologist and the navigator on Boreas, Obsidian Reach and Tempestra received the reviewed fallback. A second pass produced 117 Gemini missions. Live diagnostics reproduced a rejected navigator greeting on Ignis. The final full pass returned 119 Gemini missions. The CSV uses the latest seven Boreas results after clarifying energy units and the navigator task. Two of the final 119 missions needed one automatic retry. Median generation latency was 859 ms and the 95th percentile was 1,042 ms.

Each pass used a fresh synthetic learner per role. For every planet the test assigned stewardship, selected the galaxy role, gave access to the solar blueprint and submitted a connected Field Lab through the My Universe client and API. It checked the planet, role, original shortfall, Gemini source and model, saved a working design, submitted evidence, reloaded the investigation and verified one completion and a 60-credit gain. All seven roles produced distinct challenge text on each planet.

Google Gemini was live. Authentication and storage used local Firebase emulators. These checks cover the client and API workflow with one initial layout per combination. They do not exercise every layout or render 119 browser sessions. Model responses can vary. The reviewed fallback remains available after an unavailable or invalid response. No changes were deployed.
