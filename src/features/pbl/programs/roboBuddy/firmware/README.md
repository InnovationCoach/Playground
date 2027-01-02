# Robo-Buddy programs for the micro:bit V2

- `robobuddy.py`: runs on the robot. Holds every servo inside its saved limits. Stops for button B, for Stop from SPARK, and after one second without a signal in live control.
- `link.py`: runs on the second micro:bit, which stays on USB and passes messages by radio.
- `micropython-microbit-v2.1.1.hex`: MicroPython for the micro:bit V2, unchanged from
  https://github.com/microbit-foundation/micropython-microbit-v2/releases/tag/v2.1.1
  (sha256 `5bd5d4584a5caae740a66d38f93651968569dd4b52f4bc132ebf3c6fdf3847ac`). MIT licence, Copyright (c) 2013-2020 Damien P. George and contributors.

Try the screens offline with a pretend robot: `npx vite --config tests/robo-buddy-preview/vite.config.js`, then open http://127.0.0.1:5231/?phase=prototype
Use a real micro:bit in the same preview: put `REAL_MICROBIT=1` in front of that command and open it in Chrome or Edge.
