# Physical duck: Wi-Fi pairing, RGB light, OLED health number — design

Date: 2026-11-30 · Branch: `aditi/duck-hardware` (from `quynh/phone-features`)

## Why
For the CS147 prototype, the physical duck should really pair with a user's account in the app and show the
duck's health: a color on an RGB LED and the number on a small screen. Being plugged in by USB is fine.

## Goals
- Real pairing: on the app's "Looking for your duck…" screen, pressing the duck's button makes the app find
  that duck and link it to the signed-in account (Quynh's existing flow: `duck-signal` → `find_pressed_duck`
  → `claim_pressed_duck`, all already live on Supabase).
- RGB LED shows the duck's mood; 0.96" OLED shows the health number and what the duck is doing.
- Each part can be switched on/off with one line at the top of the sketch.
- Testable in steps without a new app build (works in Expo Go).

## Non-goals
- Bluetooth pairing (needs a new development build and new app screens).
- Battery, phone-dock sensor, squeeze sensor (code stays, switched off).
- App changes. (Optional later: the pair screen still has a "Bluetooth is needed" step from the Figma.)
- Merging Sofia's `sofia/physical-duck` branch (her pair-screen change conflicts with Quynh's; team decision).

## Approaches considered
| | How | Trade-off |
|---|---|---|
| **A. Wi-Fi duck — chosen** | ESP32 joins Wi-Fi, talks to `duck-signal` itself | Real pairing, no new app build; needs a 2.4 GHz Wi-Fi with a normal password (phone hotspot; not eduroam) |
| B. USB duck | Laptop script relays health over the cable | No Wi-Fi; pairing is fake (hard-coded duck ID) unless the script also forwards presses |
| C. Bluetooth | Phone finds the duck over the air | Matches the Figma; needs a new dev build, BLE code in app + firmware, real-phone-only testing |

Aditi picked A. B is kept as a fallback inside A (see "USB mode").

## Hardware
ESP32 DevKit V1 (30-pin), 0.96" 128×64 white I2C OLED (SSD1306-compatible, "CMF12864"), one 4-leg RGB LED,
220 Ω resistors. Everything is rebuilt on the **small 400-hole breadboard** (rows 1–30, columns a–e | f–j,
a +/– power rail pair on each side). The ESP32 is 1.0" wide, so on this board only one side of it gets free
holes; all the pins we use are on its right-side header (3V3, GND, D21, D22 and three free pins for the LED).

| Part | Connects to |
|---|---|
| OLED VCC / GND | 3V3 / GND |
| OLED SDA / SCL | D21 / D22 |
| RGB red / green / blue leg | 220 Ω → D19 / D18 / D4 (one resistor per color) |
| RGB shared (longest) leg | GND if common cathode, 3V3 if common anode (found with a 1-minute test) |
| Pairing button | Built-in **BOOT** button (GPIO 0) — nothing to wire |

### Layout on the small breadboard
Hold the board so the numbers read normally: row 1 at the top, columns a–e left of the middle gap, f–j right.
```
 rows 1–12  : free area → RGB LED (left half, column c, rows 2–5) + its 3 resistors across the gap
 rows 16–30 : ESP32, USB port hanging off the bottom edge, pins in column a (left) and column i (right)
              → one free hole per right-side pin, in column j; left-side pins are not reachable
 right rails: + = 3V3, – = GND
```
| Item | Holes |
|---|---|
| ESP32 3V3 → right + rail | j30 → + |
| ESP32 GND → right – rail | j29 → – |
| RGB legs (red, long, green, blue) | c2, c3, c4, c5 |
| RGB long leg → rail | a3 → – (common cathode) or + (common anode) |
| 220 Ω resistors across the gap | e2–f2 (red), e4–f4 (green), e5–f5 (blue) |
| Jumpers to the ESP32 | j2 → j21 (D19), j4 → j22 (D18), j5 → j26 (D4) |
| OLED | GND → –, VCC → +, SCL → j17 (D22), SDA → j20 (D21) |

Interactive version of this layout: https://claude.ai/artifact/6nvuHDcB8RzTtyQBWxNhdD

Row numbers for ESP32 pins assume the standard DevKit V1 pin order (EN top-left … VIN bottom-left,
D23 top-right … 3V3 bottom-right); the guide tells Aditi to confirm each by the printed label.
OLED: preferred on female-to-male jumper wires so it can sit anywhere (and later inside the duck); if only
male-to-male wires exist, it plugs into the free left half, pins down one column (never across one row —
that would join all 4 pins together). The common leg's position (2nd leg, longest) is typical; the LED test
confirms it, and pin numbers in code can be swapped if colors come out wrong.

## Behavior
| Duck state | LED | OLED |
|---|---|---|
| Starting / joining Wi-Fi | blue, dim | "Connecting to <wifi>…" |
| Not paired | blue | "Not paired · Press BOOT to pair" |
| Button pressed, unpaired | blue blinking | "Pairing… finish in the app" |
| Paired | green 75+, yellow 50–74, red <50 (the app's own bands; color follows the server's `mood`) | big health number + mood word |
| Wi-Fi lost | keeps last color | last number + "offline" on the top line |
| Paired, no health saved yet (`duck: null`) | dim white | "--" + "no health yet" |
| Can't join Wi-Fi after 20 s (keeps retrying) | purple | "Can't join Wi-Fi" + network name |
| Server says wrong ID/code (HTTP 401) | purple | "Duck ID/code wrong" + "check secrets.h" |
| Wi-Fi joined but check-ins fail (no data, wrong URL, server error), not paired | purple | "Can't reach Bubble" + "check hotspot data" |
| Number typed over USB | mood color for that number | "USB test" + number + mood word |

Sketch of the paired screen (128×64):
```
┌──────────────────────┐
│ Bubble        wifi ✓ │
│         82           │
│       healthy        │
└──────────────────────┘
```
Once paired, a BOOT press starts/ends a focus session (Quynh's existing server behavior).
Check-ins: every 60 s, and immediately after a press, so pairing feels instant. For the 2 minutes after a press
that the server answers with `"pairing": true`, the duck checks in every 5 s, so the screen flips to the health
number within seconds of tapping "Pair This Duck". If the screen isn't found at startup, the duck says so on
Serial and keeps running (LED, Wi-Fi, button).

## Added during bring-up
- Startup light test: red, green, blue for 0.5 s each, so a wiring fault shows at every restart.
- `rgb R G B` over USB holds any LED color for 30 s (screen shows the numbers) to tune colors to a real LED.
  "Okay" yellow is (255, 35, 0) on Aditi's LED: its green is much stronger than its red at 3.3 V.
- Screen text is converted to plain ASCII (iPhone hotspot names use a curly apostrophe).

## Switches (top of the sketch)
`USE_WIFI`, `USE_SCREEN`, `USE_RGB`, `USE_BUTTON`, `USE_PHONE_SENSOR` (off), `COMMON_ANODE`.
Turning one off removes that part's code path without touching the others.

## USB mode / test mode
Whatever the Wi-Fi setting, typing a number 0–100 in the Serial Monitor (115200 baud) shows it on the LED and
screen. That is (1) the first wiring test, before Wi-Fi or the backend are involved, and (2) compatible with
Sofia's `scripts/duck-usb.mjs` (on `sofia/physical-duck`), which sends `"<health>\n"` over the same port — a demo fallback if Wi-Fi fails.

## Testing ladder
1. Upload a blank sketch (board + cable + driver work).
2. LED type test → set `COMMON_ANODE`.
3. Test mode: type `20`, `60`, `90` → red/yellow/green and the number on the OLED.
4. Wi-Fi + backend: Serial Monitor shows `POST 200 {"paired":false…}` and the OLED says "Not paired".
5. Full pairing in Expo Go: sign in → Setup → pair → press BOOT → "We found your duck!" → Pair → OLED shows
   the number. Unlink in Settings → Duck & device to repeat.

## Needs from the team — resolved
- `duck-001`'s secret: received; saved in `.env` (git-ignored) and goes in `hardware/duck_client/secrets.h`
  (git-ignored). Checked against `duck-signal`: valid.
- `duck-001` is currently **unpaired** (`{"paired":false}`), so press-to-pair can find it.

## Calls made by Claude (correct any)
- Pins D19/D18/D4 for the RGB LED (right-side header, no boot-strapping pins); BOOT as the button.
- Traffic-light colors (Sofia's sketch had yellow as the healthiest).
- Tools: `arduino-cli` with ESP32 core **2.0.17** (core 3.x needs ~6–8 GB; the Mac had too little free disk).
  No Arduino IDE (also disk): Aditi's Serial Monitor is `arduino-cli monitor` in Terminal.
  Libraries: Adafruit SSD1306, Adafruit GFX, ArduinoJson v7.
- Deliverables: new `hardware/duck_client/duck_client.ino` (replaces the current one on this branch) and
  `hardware/README.md` (wiring + testing guide, written for someone new to breadboards).
