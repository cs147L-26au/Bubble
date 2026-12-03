# The physical duck

An ESP32 that pairs with the Bubble app over Wi-Fi and shows your duck's health: a color on an RGB LED and the
number on a small screen.

```
duck (ESP32) ──Wi-Fi──► Supabase Edge Function duck-signal ──► app (pairing, health)
     ▲                         │
     └──── health + mood ◄─────┘   every 60 s, right after a button press, every 5 s while pairing
```

Interactive wiring diagram (step by step): https://claude.ai/artifact/6nvuHDcB8RzTtyQBWxNhdD

## Parts

- ESP32 DevKit V1 (30 pins) and a USB cable that carries data (some only charge)
- 0.96" OLED screen, 4 pins: GND VCC SCL SDA
- RGB LED with 4 legs (the longest leg is the shared one)
- 3 × 220 Ω resistors (stripes start red-red)
- Small breadboard (30 rows) and jumper wires

## How a breadboard works

Each numbered row has two strips of 5 holes, **a–e** and **f–j**. Everything in one strip is connected; the
middle gap separates the two strips. The long columns by the red **+** and blue **–** lines are power rails.

**The one rule that fixes most problems:** a connection only exists when two things share a strip. For the LED,
a color's leg, its resistor and its wire to the ESP32 must all be in the **same row number**.

## Wiring

Hold the board so the numbers read normally (row 1 at the end, a–e on one side of the gap, f–j on the other).

| Part | Holes | ESP32 pin |
|---|---|---|
| ESP32 | rows 16–30, left pins in column **a**, right pins in column **i**, USB off the end | |
| Power | wire **j30 → + rail**, wire **j29 → – rail** | 3V3, GND |
| RGB LED | legs in **c2** red, **c3** long, **c4** green, **c5** blue | |
| Long leg | wire **a3 → – rail** (common cathode) or **+ rail** (common anode) | GND / 3V3 |
| Red | 220 Ω **e2–f2**, wire **j2 → j21** | D19 |
| Green | 220 Ω **e4–f4**, wire **j4 → j22** | D18 |
| Blue | 220 Ω **e5–f5**, wire **j5 → j26** | D4 |
| Screen | GND → – rail, VCC → + rail, SCL → **j17**, SDA → **j20** | D22, D21 |
| Pair button | the board's own **BOOT** button, nothing to wire | GPIO 0 |

The ESP32 is too wide to leave free holes on both sides, so everything uses its right-hand pins (free column j).

**Which LED do you have?** With USB plugged in, put the long leg's wire on **–** and a test wire from j2 to **+**.
Red lights: common cathode (`COMMON_ANODE 0`, the default). Dark: swap both wires to the other rails; if red lights
now, it's common anode — set `COMMON_ANODE 1` in `duck_client.ino`.

**More LEDs, no new parts:** push a 2nd LED into column **b** and a 3rd into column **d**, rows 2–5, same leg
order. They share the resistors, so you get a bigger, softer glow (not a brighter one).

## Software

One-time setup on a Mac (Homebrew):

```sh
brew install arduino-cli
arduino-cli core update-index
arduino-cli core install esp32:esp32@2.0.17          # the version this was tested on
arduino-cli lib install "Adafruit SSD1306" "Adafruit GFX Library" "ArduinoJson"
```

Copy `duck_client/secrets.example.h` to `duck_client/secrets.h` (git ignores it) and fill it in.
Wi-Fi must be **2.4 GHz with a normal password**: a phone hotspot works, eduroam doesn't. On an iPhone, turn on
**Maximize Compatibility**, and copy the network name exactly: iPhones use a curly apostrophe (`Sam’s iPhone`),
which you can write as `"Sam" "\xE2\x80\x99" "s iPhone"`.

Upload (from the repo root, duck plugged in):

```sh
arduino-cli board list                                   # find the port, e.g. /dev/cu.usbserial-0001
arduino-cli compile --upload -p /dev/cu.usbserial-0001 --fqbn esp32:esp32:esp32 hardware/duck_client
```

**Switches** at the top of `duck_client.ino` remove a part without touching the rest: `USE_WIFI`, `USE_SCREEN`,
`USE_RGB`, `USE_BUTTON`, `USE_PHONE_SENSOR` (off), `COMMON_ANODE`. Set one to `0`, or compile with
`--build-property "compiler.cpp.extra_flags=-DUSE_WIFI=0"`.

## Testing, in order

1. **Light test** — press **EN**: the LED flashes red → green → blue. A missing color means that color's leg,
   resistor and wire aren't in the same row (press the leg against its resistor: if it lights, that's the gap).
2. **USB test** — open the Serial Monitor and type a number:
   ```sh
   arduino-cli monitor -p /dev/cu.usbserial-0001 -c baudrate=115200
   ```
   `90` green (healthy, 75+) · `60` yellow (okay, 50–74) · `20` red (sick, under 50). The screen says "USB test".
   The number lasts until the duck's next check-in (within a minute when it's online).
   `rgb 255 35 0` holds any color for 30 s to tune colors for your LED. Ctrl+C quits.
   Only one program can use the port at a time.
3. **Wi-Fi** — the screen goes "Connecting to Wi-Fi" → **"Not paired / Press BOOT to pair"**, and the monitor
   shows `POST 200 {"ok":true,"paired":false,...}`.
4. **Pairing** — sign in to Bubble (Expo Go), then Settings → Duck & device → Pair a duck → Scan Again, and press
   **BOOT**. The duck shows "Pairing..." (blinking blue), the app shows "We found your duck!" → **Pair This Duck**.
   Within ~5 s the duck shows the health number in its mood color.
5. **Again** — Settings → Duck & device → **Disconnect duck**; within a minute the duck says "Not paired".

## When something's off

| The duck says / does | Do this |
|---|---|
| "Can't join Wi-Fi" (purple) | Phone: open Settings → Personal Hotspot and leave it open (iPhones hide the hotspot otherwise); check Maximize Compatibility and the exact name. The duck retries every 15 s. |
| "Can't reach Bubble" (purple) | Wi-Fi is joined but the internet isn't reachable: check the hotspot has cellular data, and `SUPABASE_URL` in `secrets.h`. The monitor shows `POST -1` or an error code. |
| "Duck ID/code wrong" (purple) | `DUCK_ID` / `DUCK_SECRET` in `secrets.h` don't match Supabase. |
| App can't find the duck | The duck must say "Not paired" (online) **before** you press BOOT. |
| `Screen not found at 0x3C` in the monitor | Check SDA → j20 and SCL → j17. The rest of the duck keeps working. |
| A color never lights | Same-row rule above. |
| Upload fails with "Wrong boot mode" | Hold BOOT while it says `Connecting...`. Never hold BOOT while plugging in. |

No hardware? `node scripts/duck-sim.mjs button` pretends to be the duck (needs `DUCK_ID`/`DUCK_SECRET` in `.env`).
