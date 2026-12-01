# Physical Duck Hardware Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the duck on the small breadboard with an RGB LED and a 0.96" OLED, and give it firmware that pairs for real over Wi-Fi (press BOOT → app finds and links it) and shows the duck's health as a color and a number.

**Architecture:** All decisions that don't need hardware live in one header-only file (`duck_logic.h`: parse a typed number, mood bands, LED color, screen text), unit-tested on the Mac with plain C++. The sketch (`duck_client.ino`) is thin glue: Wi-Fi + HTTPS to the existing `duck-signal` Edge Function (Quynh's queue/send code), BOOT button, Serial test mode, LED PWM and OLED drawing, each behind an on/off switch. No backend or app changes.

**Tech Stack:** ESP32 DevKit V1, Arduino-ESP32 core 2.0.17 (FQBN `esp32:esp32:esp32`; 3.x too big for the free disk), ArduinoJson v7, Adafruit SSD1306 + Adafruit GFX, `arduino-cli` (compile/upload, and `arduino-cli monitor` as Aditi's Serial Monitor), host `c++ -std=c++17` for logic tests.

**Spec:** `docs/superpowers/specs/2026-11-30-duck-hardware-design.md`

## Global Constraints

- Pins: RGB red/green/blue = GPIO 19/18/4 (each through 220 Ω; right-side header); button = GPIO 0 (built-in BOOT, `INPUT_PULLUP`, LOW = pressed); OLED I2C SDA 21 / SCL 22, address `0x3C`, 128×64; phone sensor GPIO 14 (switched off).
- Switches, each `#ifndef`-guarded so a compile flag can override: `USE_WIFI 1`, `USE_SCREEN 1`, `USE_RGB 1`, `USE_BUTTON 1`, `USE_PHONE_SENSOR 0`, `COMMON_ANODE 0`.
- Server contract unchanged: `POST {SUPABASE_URL}/functions/v1/duck-signal`, body `{device_id, secret, firmware, signals:[{type, age_s, id}]}`; replies `{ok, paired, pairing?, stored, duck:{mood,score}|null}`, 401 = wrong ID/secret.
- Mood bands (the app's): score ≥ 75 healthy, ≥ 50 okay, else sick. Color follows the server's `mood` string when present.
- LED colors (0–255): healthy (0,180,0) · okay (255,35,0) — tuned on the real LED, whose green is much stronger than red · sick (220,0,0) · paired/unknown (40,40,40) · unpaired & pairing (0,0,120) · booting & connecting (0,0,30) · Wi-Fi failed & bad secret (120,0,120). Pairing blinks every 500 ms.
- Timing: heartbeat 60 000 ms; after a press answered `pairing:true`, check in every 5 000 ms for 120 000 ms; Wi-Fi gives up (shows failure, keeps retrying) after 20 000 ms.
- Serial: 115200 baud; a line `"<0-100>"` (with or without `\r`/`\n`) shows that number — same protocol as Sofia's `scripts/duck-usb.mjs` (on `sofia/physical-duck`).
- OLED text: ASCII only (default GFX font), small lines ≤ 21 characters; big number at text size 4.
- Secrets only in git-ignored files: `.env`, `hardware/duck_client/secrets.h`. `FIRMWARE = "0.2.0"`.

## Review Focus

1. Arduino Serial Monitor line-ending setting ("No line ending" / "Newline" / "Both NL & CR") — typing `42` must work in every mode. → Task 2 parse tests for `"42"`, `"42\r"`; Task 3 Step 10b checks two modes.
2. A Wi-Fi the ESP32 can't join (wrong password, 5 GHz-only, eduroam) — must show "Can't join Wi-Fi" within 20 s, not hang on "Connecting", and USB test mode must still work. → Task 2 `screenFor` test; Task 3 Step 10d.
3. Wrong `DUCK_ID`/`DUCK_SECRET` — must say "Duck ID/code wrong", not silently look unpaired. → Task 2 `screenFor` test; Task 3 Step 10e.
4. OLED missing or miswired — firmware must keep running LED, Wi-Fi and button and say so on Serial (the Adafruit example hangs forever). → Task 3 Step 10c.
5. Paired account with no health row yet (`duck: null`) — must show "--" / "no health yet", never 0 or "sick". → Task 2 `screenFor` + `colorFor` tests.

---

### Task 1: Wire the small breadboard

Aditi builds the circuit while Claude explains; the guide is written for someone new to breadboards.

**Files:**
- Create: `hardware/README.md` (sections: Parts · How a breadboard works · Step 1 LED type test · Step 2 Build it; Task 3 appends "Step 3 onward: Testing")

**Interfaces:**
- Produces: the physical circuit in the spec's "Layout on the small breadboard" table; the answer **common cathode** or **common anode** (sets `COMMON_ANODE` in Task 3).

- [ ] **Step 1: Write `hardware/README.md` parts + breadboard + LED-test + build sections**
  Copy the spec's layout table verbatim. Explain: rows a–e connect, f–j connect, the middle gap separates them; rails run lengthwise; why each LED color needs a resistor; never put the OLED's 4 pins across one row; reading resistor stripes (starts red-red = 220 Ω).

- [ ] **Step 2: Aditi moves the ESP32 to the small board**
  Rows 16–30, USB hanging off the bottom edge, pins in columns a and i (the board is 1.0" wide). Check: one free hole in column j beside every right-side pin; D22 row 17, D21 row 20, D19 row 21, D18 row 22, D4 row 26, GND row 29, 3V3 row 30. If the rows differ, use the printed label rows instead and note them in the README. Then add the two power jumpers: j30 → right + rail, j29 → right – rail.

- [ ] **Step 3: LED type test (USB plugged in for power)**
  LED legs in c2 (red), c3 (long), c4 (green), c5 (blue). Long leg: jumper `a3` → – rail. Red: 220 Ω e2–f2, then jumper j2 → + rail.
  Expected: red lights → **common cathode**. If dark, move the long leg's wire to + and the a2 jumper to – ; red lights → **common anode**. Record the answer in the README.

- [ ] **Step 4: Finish the build per the table**
  Move the rail end of the j2 jumper to j21 (D19); add e4–f4 + j4→j22 (D18), e5–f5 + j5→j26 (D4); the long leg's a3 jumper stays on whichever rail lit the LED; OLED GND→–, VCC→+, SCL→j17, SDA→j20 (female-to-male wires preferred; otherwise pins down column a, rows 7–10, screen hanging off the left edge).
  Check: a photo matches the table; nothing gets warm; the ESP32's power LED stays on.

- [ ] **Step 5: Commit**
```bash
git add hardware/README.md
git commit -m "Duck hardware: small-breadboard wiring guide"
```

---

### Task 2: Duck logic, tested on the Mac

**Files:**
- Create: `hardware/duck_client/duck_logic.h` (header-only, `inline`; only `<stdint.h> <string.h> <ctype.h> <stdio.h>` — no Arduino headers, so it compiles on both the Mac and the ESP32)
- Test: `hardware/test/test_duck_logic.cpp` (plain `assert`, prints `all duck logic tests passed`)

**Interfaces:**
- Produces:
```cpp
enum class Mood { Healthy, Okay, Sick, Unknown };
enum class DuckState { Booting, Connecting, WifiFailed, BadSecret, Unpaired, Pairing, Paired, UsbTest };
struct Rgb { uint8_t r, g, b; };
struct DuckStatus { DuckState state; int score /* -1 = none */; Mood mood; bool offline; const char* ssid; };
struct ScreenText { const char* line1; char big[4]; const char* line3; };

bool parseHealthLine(const char* line, int* out);   // trims spaces/\r/\n; digits only; 0..100
Mood moodForScore(int score);                         // -1 or below -> Unknown
Mood moodFromName(const char* name);                  // "healthy"/"okay"/"sick", else/nullptr -> Unknown
const char* moodWord(Mood m);                         // "healthy" "okay" "sick" "no health yet"
Rgb colorFor(const DuckStatus& s);                    // per Global Constraints colors
Rgb toPinLevels(Rgb c, bool commonAnode);             // anode: 255 - each channel
ScreenText screenFor(const DuckStatus& s);
```

- [ ] **Step 1: Write the failing tests** in `hardware/test/test_duck_logic.cpp`
```cpp
int v;
assert(parseHealthLine("42", &v) && v == 42);
assert(parseHealthLine("42\r", &v) && v == 42);
assert(parseHealthLine("  7 \n", &v) && v == 7);
assert(parseHealthLine("0", &v) && v == 0);
assert(parseHealthLine("100", &v) && v == 100);
for (const char* bad : {"101", "-5", "abc", "", "4 2", "42abc"}) assert(!parseHealthLine(bad, &v));

assert(moodForScore(100) == Mood::Healthy && moodForScore(75) == Mood::Healthy);
assert(moodForScore(74) == Mood::Okay && moodForScore(50) == Mood::Okay);
assert(moodForScore(49) == Mood::Sick && moodForScore(0) == Mood::Sick);
assert(moodForScore(-1) == Mood::Unknown);
assert(moodFromName("healthy") == Mood::Healthy && moodFromName("okay") == Mood::Okay);
assert(moodFromName("sick") == Mood::Sick && moodFromName("weird") == Mood::Unknown && moodFromName(nullptr) == Mood::Unknown);

auto st = [](DuckState s, int score = -1, Mood m = Mood::Unknown, bool off = false) { return DuckStatus{s, score, m, off, "Pixel"}; };
auto eq = [](Rgb a, Rgb b) { return a.r == b.r && a.g == b.g && a.b == b.b; };
assert(eq(colorFor(st(DuckState::Paired, 82, Mood::Healthy)), {0,180,0}));
assert(eq(colorFor(st(DuckState::Paired, 60, Mood::Okay)), {255,35,0}));   // tuned on the real LED during bring-up
assert(eq(colorFor(st(DuckState::Paired, 20, Mood::Sick)), {220,0,0}));
assert(eq(colorFor(st(DuckState::Paired)), {40,40,40}));                 // paired, no health yet
assert(eq(colorFor(st(DuckState::UsbTest, 90, Mood::Healthy)), {0,180,0}));
assert(eq(colorFor(st(DuckState::Unpaired)), {0,0,120}) && eq(colorFor(st(DuckState::Pairing)), {0,0,120}));
assert(eq(colorFor(st(DuckState::Connecting)), {0,0,30}) && eq(colorFor(st(DuckState::Booting)), {0,0,30}));
assert(eq(colorFor(st(DuckState::WifiFailed)), {120,0,120}) && eq(colorFor(st(DuckState::BadSecret)), {120,0,120}));
assert(eq(toPinLevels({0,180,0}, false), {0,180,0}) && eq(toPinLevels({0,180,0}, true), {255,75,255}));

auto is = [](ScreenText t, const char* l1, const char* big, const char* l3) {
  return !strcmp(t.line1, l1) && !strcmp(t.big, big) && !strcmp(t.line3, l3); };
assert(is(screenFor(st(DuckState::Paired, 82, Mood::Healthy)), "Bubble", "82", "healthy"));
assert(is(screenFor(st(DuckState::Paired, 82, Mood::Healthy, true)), "offline", "82", "healthy"));
assert(is(screenFor(st(DuckState::Paired)), "Bubble", "--", "no health yet"));
assert(is(screenFor(st(DuckState::UsbTest, 60, Mood::Okay)), "USB test", "60", "okay"));
assert(is(screenFor(st(DuckState::Unpaired)), "Not paired", "", "Press BOOT to pair"));
assert(is(screenFor(st(DuckState::Pairing)), "Pairing...", "", "Finish in the app"));
assert(is(screenFor(st(DuckState::Connecting)), "Connecting to Wi-Fi", "", "Pixel"));
assert(is(screenFor(st(DuckState::WifiFailed)), "Can't join Wi-Fi", "", "Pixel"));
assert(is(screenFor(st(DuckState::BadSecret)), "Duck ID/code wrong", "", "check secrets.h"));
assert(is(screenFor(st(DuckState::Booting)), "Bubble", "", "starting..."));
```

- [ ] **Step 2: Run to verify it fails**
Run: `c++ -std=c++17 -Wall -Wextra -I hardware/duck_client hardware/test/test_duck_logic.cpp -o "${TMPDIR:-/tmp}/duck_logic_test" && "${TMPDIR:-/tmp}/duck_logic_test"`
Expected: compile error `duck_logic.h: No such file`.

- [ ] **Step 3: Implement `duck_logic.h`** with the signatures above and the Global Constraints values. `screenFor` writes the number with `snprintf(t.big, sizeof t.big, "%d", score)`; `"--"` when the state is Paired/UsbTest and `score < 0`; empty otherwise.

- [ ] **Step 4: Run to verify it passes**
Same command. Expected: `all duck logic tests passed`, exit 0, no warnings.

- [ ] **Step 5: Commit**
```bash
git add hardware/duck_client/duck_logic.h hardware/test/test_duck_logic.cpp
git commit -m "Duck firmware: tested logic for mood, colors, screen text, USB input"
```

---

### Task 3: Firmware, flash, and bring-up

**Files:**
- Modify (rewrite): `hardware/duck_client/duck_client.ino`
- Create (git-ignored, local only): `hardware/duck_client/secrets.h`
- Modify: `hardware/README.md` (append "Step 3 onward: Testing" = Steps 10a–10g below, in plain words)

**Interfaces:**
- Consumes: everything in Task 2's Produces block; `COMMON_ANODE` answer from Task 1.
- Produces: `duck_client.ino` that builds with every switch combination.

- [ ] **Step 1: Install the toolchain**
```bash
brew install arduino-cli
arduino-cli core update-index && arduino-cli core install esp32:esp32@2.0.17
arduino-cli lib install "Adafruit SSD1306" "Adafruit GFX Library" "ArduinoJson"
```
Expected: `arduino-cli core list` shows `esp32:esp32` 2.0.17; `arduino-cli lib list` shows the three libraries (ArduinoJson 7.x).

- [ ] **Step 2: Create `secrets.h`** from `secrets.example.h`: `DUCK_ID`/`DUCK_SECRET` from `.env`, `SUPABASE_URL "https://omqlzjktrpdqwjddunqg.supabase.co"`, Wi-Fi left as placeholders for Aditi. Check: `git check-ignore hardware/duck_client/secrets.h` prints the path.

- [ ] **Step 3: Rewrite `duck_client.ino`**
  - Top: switch block (Global Constraints), pin constants, timing constants, `#include "duck_logic.h"`; Wi-Fi/HTTP/JSON includes only under `USE_WIFI`, SSD1306 only under `USE_SCREEN`.
  - One `DuckStatus status` drives everything: after any change, `showStatus()` redraws the OLED only if `screenFor` output changed, and sets the LED with `analogWrite(pin, level)` from `toPinLevels(colorFor(status), COMMON_ANODE)`; `Pairing` alternates that color with off every 500 ms.
  - Keep Quynh's signal queue, `enqueue()`, debounce and `send()` (TLS `setInsecure()`, ArduinoJson v7); drop the battery code. Reply handling: 401 → `BadSecret`; 200 `paired:false` + `pairing:true` → `Pairing` and open a 120 s fast-poll window; `paired:false` outside the window → `Unpaired`; `paired:true` → `Paired` with `duck.score`/`moodFromName(duck.mood)` or `-1`/`Unknown` when `duck` is null; any other failure → `offline = true`, state unchanged. A successful reply clears `offline`.
  - Wi-Fi: `Connecting` at boot; not connected after 20 s and never connected → `WifiFailed` (the ESP32 keeps retrying on its own); connection appears → enqueue `heartbeat` and send.
  - Serial: read lines; `parseHealthLine` ok → `UsbTest`, `score`, `moodForScore(score)`, print `Duck health: N`; non-empty invalid → print `Type a number 0-100`.
  - Screen: if `display.begin(SSD1306_SWITCHCAPVCC, 0x3C)` fails, print `Screen not found at 0x3C - check SDA/SCL wiring` and carry on with screen drawing skipped.
  - Serial banner at boot: `Bubble duck 0.2.0`.

- [ ] **Step 4: Compile with everything on**
Run: `arduino-cli compile --fqbn esp32:esp32:esp32 hardware/duck_client`
Expected: `Sketch uses … bytes`, exit 0.

- [ ] **Step 5: Compile with each part switched off**
Run: `for f in USE_WIFI USE_SCREEN USE_RGB USE_BUTTON; do arduino-cli compile --fqbn esp32:esp32:esp32 --build-property "compiler.cpp.extra_flags=-D$f=0" hardware/duck_client >/dev/null && echo "$f=0 ok" || echo "$f=0 FAILED"; done`
Expected: four `ok` lines.

- [ ] **Step 6: Re-run the logic tests** (Task 2 Step 2 command). Expected: `all duck logic tests passed`.

- [ ] **Step 7: Commit**
```bash
git add hardware/duck_client/duck_client.ino
git commit -m "Duck firmware: Wi-Fi pairing, RGB LED, OLED health number, USB test mode"
```

- [ ] **Step 8: Aditi fills Wi-Fi in `secrets.h`** (phone hotspot, iPhone "Maximize Compatibility" on) and sets `COMMON_ANODE` from Task 1.

- [ ] **Step 9: Upload**
Run: `arduino-cli board list` → note `/dev/cu.usbserial-*` (none listed → try another cable; many are charge-only). Then `arduino-cli upload -p <port> --fqbn esp32:esp32:esp32 hardware/duck_client`.
Expected: `Hard resetting via RTS pin...`. If `Wrong boot mode detected`, hold BOOT while it says `Connecting...`.

- [ ] **Step 10: Bring-up checks with Aditi** (Serial Monitor: `arduino-cli monitor -p <port> -c baudrate=115200` in Terminal)
  - a. Press EN: Serial `Bubble duck 0.2.0`; OLED "Connecting to Wi-Fi" + network name; LED dim blue.
  - b. With Serial Monitor set to "Newline", type `20`, `60`, `90` → red / yellow / green, OLED "USB test" + number + mood. Switch to "No line ending", type `42` → yellow, `42`. Colors in the wrong places → swap pin constants; everything inverted → flip `COMMON_ANODE`.
  - c. Pull the OLED's VCC wire, press EN → Serial says `Screen not found at 0x3C…`; typing `90` still turns the LED green. Reconnect, press EN.
  - d. Correct hotspot → Serial `POST 200 {"ok":true,"paired":false,…}`, OLED "Not paired / Press BOOT to pair", LED blue. Then one wrong letter in the Wi-Fi password, re-upload → within 20 s "Can't join Wi-Fi", purple. Restore.
  - e. One wrong character in `DUCK_SECRET`, re-upload → "Duck ID/code wrong", purple. Restore, re-upload.
  - f. `npm start` → Expo Go → sign in → Settings → Duck & device → **Pair a duck** → **Scan Again** (or Setup step 1) → press BOOT → OLED "Pairing…", blinking blue → app "We found your duck!" → **Pair This Duck** → within ~5 s OLED shows the health number + mood, LED in the mood color.
  - g. Settings → Duck & device → **Disconnect duck** → within 60 s OLED back to "Not paired". (Repeat f to demo again.)

- [ ] **Step 11: Write the Testing section of `hardware/README.md`** from Steps 8–10 in plain words, including: never hold BOOT while plugging in (that starts download mode).

- [ ] **Step 12: Commit**
```bash
git add hardware/README.md
git commit -m "Duck hardware: testing guide"
```
