// Bubble duck firmware (ESP32 DevKit V1, Arduino-ESP32 core 2.0.17).
//
// What it does
//   - Shows the duck's health: a color on the RGB LED and the number on the 0.96" OLED.
//   - Pairs for real over Wi-Fi: open the app's "Looking for your duck..." screen and press BOOT.
//     The duck tells Supabase (duck-signal) it was pressed; the app finds it and links it.
//   - Test mode: type a number 0-100 in the Serial Monitor (115200 baud) to show it, no Wi-Fi needed.
//     Same protocol as scripts/duck-usb.mjs (on sofia/physical-duck), so a laptop can drive the duck over USB.
//
// Wiring (small breadboard; see hardware/README.md):
//   RGB red / green / blue -> 220 ohm -> D19 / D18 / D4; long leg -> GND (common cathode) or 3V3 (anode)
//   OLED SDA -> D21, SCL -> D22, VCC -> 3V3, GND -> GND.   Button: the board's own BOOT button.
//
// Setup: copy secrets.example.h to secrets.h (git ignores it) and fill in Wi-Fi + the duck's ID and code.
// Libraries: Adafruit SSD1306, Adafruit GFX, ArduinoJson (v7).

// ---- Switches: set one to 0 to remove that part (or pass -DUSE_WIFI=0 etc. when compiling) ----
#ifndef USE_WIFI
#define USE_WIFI 1          // talk to Supabase over Wi-Fi (pairing + live health). 0 = USB test mode only
#endif
#ifndef USE_SCREEN
#define USE_SCREEN 1        // 0.96" OLED
#endif
#ifndef USE_RGB
#define USE_RGB 1           // RGB LED
#endif
#ifndef USE_BUTTON
#define USE_BUTTON 1        // BOOT button: pair, then start/end a focus session
#endif
#ifndef USE_PHONE_SENSOR
#define USE_PHONE_SENSOR 0  // reed switch under the phone rest (pin 14 isn't reachable on the small board)
#endif
#ifndef COMMON_ANODE
#define COMMON_ANODE 0      // 1 if your LED only lit with its long leg on + (3V3)
#endif

#include "duck_logic.h"
#if USE_WIFI
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <ArduinoJson.h>
#include "secrets.h"        // WIFI_SSID, WIFI_PASSWORD, SUPABASE_URL, DUCK_ID, DUCK_SECRET
#endif
#if USE_SCREEN
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#endif

// ---- Pins ----
const int PIN_LED_R = 19, PIN_LED_G = 18, PIN_LED_B = 4;
const int PIN_BUTTON = 0;    // BOOT button (LOW when pressed). Never hold it while plugging in.
const int PIN_PHONE = 14;    // LOW when the phone sits on the duck (reed switch to GND)
const int PIN_SDA = 21, PIN_SCL = 22;

// ---- Timing ----
const char* FIRMWARE = "0.2.0";
const unsigned long PAIRING_WINDOW_MS = 120000;
const unsigned long WIFI_GIVE_UP_MS = 20000;   // then show "Can't join Wi-Fi" (and keep trying)
const unsigned long WIFI_RETRY_MS = 15000;
const unsigned long BLINK_MS = 500;
const unsigned long DEBOUNCE_MS = 40;
const unsigned long PHONE_SETTLE_MS = 3000;
const unsigned long SERIAL_IDLE_MS = 300;      // "No line ending": a pause ends the number

// ---- State ----
#if USE_WIFI
DuckStatus status = {DuckState::Booting, -1, Mood::Unknown, false, WIFI_SSID, false};
#else
DuckStatus status = {DuckState::UsbTest, -1, Mood::Unknown, false, "", false};
#endif

struct Signal { const char* type; unsigned long atMs; unsigned long seq; };
const int QUEUE_MAX = 40;
Signal queue[QUEUE_MAX];     // signals wait here until the server has them (kept while Wi-Fi is down)
int queued = 0;
unsigned long seq = 0;
unsigned long bootId = 0;    // makes signal ids unique across reboots

unsigned long pairingUntil = 0;
unsigned long lastSend = 0;
unsigned long lastWifiTry = 0;
bool everConnected = false, wasConnected = false;

void enqueue(const char* type) {
  if (queued == QUEUE_MAX) {           // full: drop the oldest
    for (int i = 1; i < QUEUE_MAX; i++) queue[i - 1] = queue[i];
    queued--;
  }
  queue[queued++] = {type, millis(), ++seq};
  Serial.printf("queued %s\n", type);
}

const char* stateName(DuckState s) {
  switch (s) {
    case DuckState::Booting: return "starting";
    case DuckState::Connecting: return "connecting to Wi-Fi";
    case DuckState::WifiFailed: return "can't join Wi-Fi";
    case DuckState::BadSecret: return "duck ID/code wrong";
    case DuckState::NoServer: return "can't reach the server";
    case DuckState::Unpaired: return "not paired";
    case DuckState::Pairing: return "pairing";
    case DuckState::Paired: return "paired";
    case DuckState::UsbTest: return "USB test";
  }
  return "?";
}

void setState(DuckState s) {
  if (status.state == s) return;
  status.state = s;
  Serial.printf("state: %s\n", stateName(s));
}

// ---- Screen ----
#if USE_SCREEN
Adafruit_SSD1306 display(128, 64, &Wire, -1);
bool screenOk = false;
char shown1[22] = "\x01", shownBig[4] = "", shown3[22] = "";   // what's on screen now ("\x01" forces the first draw)

// The library can't tell whether a screen is there, so ask the I2C bus directly.
uint8_t findScreen() {
  const uint8_t addrs[] = {0x3C, 0x3D};
  for (uint8_t a : addrs) {
    Wire.beginTransmission(a);
    if (Wire.endTransmission() == 0) return a;
  }
  return 0;
}

void printCentered(const char* text, int y, uint8_t size) {
  display.setTextSize(size);
  int w = (int)strlen(text) * 6 * size;
  display.setCursor(w < 128 ? (128 - w) / 2 : 0, y);
  display.print(text);
}

void drawScreen(const ScreenText& t) {
  if (!screenOk) return;
  char l1[22], l3[22];
  toScreenAscii(l1, t.line1, 21);   // plain-ASCII font; long text cut to fit
  toScreenAscii(l3, t.line3, 21);
  if (!strcmp(l1, shown1) && !strcmp(t.big, shownBig) && !strcmp(l3, shown3)) return;   // unchanged
  strcpy(shown1, l1); strcpy(shownBig, t.big); strcpy(shown3, l3);
  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);
  if (t.big[0]) {
    printCentered(l1, 0, 1);
    printCentered(t.big, 16, 4);
    printCentered(l3, 56, 1);
  } else {
    printCentered(l1, 20, 1);
    printCentered(l3, 36, 1);
  }
  display.display();
}
#endif

// ---- LED ----
#if USE_RGB
Rgb ledNow = {1, 2, 3};   // forces the first write

void setLed(Rgb c) {
  if (c.r == ledNow.r && c.g == ledNow.g && c.b == ledNow.b) return;
  ledNow = c;
  Rgb p = toPinLevels(c, COMMON_ANODE);
  analogWrite(PIN_LED_R, p.r);
  analogWrite(PIN_LED_G, p.g);
  analogWrite(PIN_LED_B, p.b);
}
#endif

// "rgb R G B" typed over USB holds that LED color for 30 s (and shows the numbers), for tuning colors.
Rgb manualRgb = {0, 0, 0};
unsigned long manualUntil = 0;
const unsigned long MANUAL_MS = 30000;

void showStatus() {
  bool manual = millis() < manualUntil;
#if USE_SCREEN
  if (manual) {
    static char rgbText[22];
    snprintf(rgbText, sizeof rgbText, "R%d G%d B%d", manualRgb.r, manualRgb.g, manualRgb.b);
    ScreenText t = {"LED color test", "", rgbText};
    drawScreen(t);
  } else {
    drawScreen(screenFor(status));
  }
#endif
#if USE_RGB
  if (manual) { setLed(manualRgb); return; }
  Rgb c = colorFor(status);
  if (status.state == DuckState::Pairing && (millis() / BLINK_MS) % 2) c = Rgb{0, 0, 0};
  setLed(c);
#endif
}

// ---- Serial test mode ----
char lineBuf[32];
size_t lineLen = 0;
unsigned long lastCharAt = 0;

void handleLine() {
  lineBuf[lineLen] = '\0';
  bool blank = true;
  for (size_t i = 0; i < lineLen; i++) if (!duckIsTrimChar(lineBuf[i])) blank = false;
  int v;
  Rgb c;
  if (parseRgbLine(lineBuf, &c)) {
    manualRgb = c;
    manualUntil = millis() + MANUAL_MS;
    Serial.printf("LED set to %d %d %d for 30 s\n", c.r, c.g, c.b);
  } else if (parseHealthLine(lineBuf, &v)) {
    manualUntil = 0;
    status.score = v;
    status.mood = moodForScore(v);
    setState(DuckState::UsbTest);
    Serial.printf("Duck health: %d\n", v);
  } else if (!blank) {
    Serial.println("Type a number 0-100");
  }
  lineLen = 0;
}

void handleSerial() {
  while (Serial.available() > 0) {
    char c = (char)Serial.read();
    lastCharAt = millis();
    if (c == '\n' || c == '\r') { handleLine(); continue; }
    if (lineLen < sizeof lineBuf - 1) lineBuf[lineLen++] = c;
    else lineLen = 0;                  // too long to be a number: start over
  }
  if (lineLen > 0 && millis() - lastCharAt > SERIAL_IDLE_MS) handleLine();
}

// ---- Button ----
#if USE_BUTTON
bool buttonDown = false;
unsigned long buttonChangedAt = 0;

void handleButton(unsigned long now) {
  bool raw = digitalRead(PIN_BUTTON) == LOW;
  if (raw != buttonDown && now - buttonChangedAt > DEBOUNCE_MS) {
    buttonChangedAt = now;
    buttonDown = raw;
    if (!buttonDown) {                 // counts on release
      Serial.println("button pressed");
      enqueue("button");
#if USE_WIFI
      // Instant feedback, only when the press can actually reach the server (it confirms).
      if (status.state == DuckState::Unpaired && WiFi.status() == WL_CONNECTED) setState(DuckState::Pairing);
#endif
    }
  }
}
#endif

// ---- Phone sensor (off by default) ----
#if USE_PHONE_SENSOR
bool phoneOn = false;
unsigned long phoneChangedAt = 0;

void handlePhone(unsigned long now) {
  bool raw = digitalRead(PIN_PHONE) == LOW;
  if (raw == phoneOn) phoneChangedAt = now;
  else if (now - phoneChangedAt > PHONE_SETTLE_MS) {
    phoneOn = raw;
    enqueue(phoneOn ? "phone_docked" : "phone_undocked");
  }
}
#endif

// ---- Wi-Fi + Supabase ----
#if USE_WIFI
void handleReply(int code, const String& reply) {
  JsonDocument res;
  if (code == 200 && deserializeJson(res, reply)) code = 0;   // not JSON: count it as a failed check-in
  bool paired = code == 200 && (res["paired"] | false);
  bool pairing = code == 200 && (res["pairing"] | false);
  unsigned long now = millis();
  if (code == 200 || code == 401) {
    queued = 0;                        // stored (the server ignores duplicates by id), or never will be (401)
    status.offline = false;
  } else {
    status.offline = true;             // keep the signals, retry later
    Serial.println("check-in failed, will retry");
  }
  if (pairing) pairingUntil = now + PAIRING_WINDOW_MS;   // our press made the duck findable for 2 minutes
  if (paired) {
    pairingUntil = 0;
    JsonVariant duck = res["duck"];
    status.score = duck.isNull() ? -1 : (int)lround(duck["score"] | -1.0);
    status.mood = duck.isNull() ? Mood::Unknown : moodFromName(duck["mood"] | "");
    bool focusing = res["focusing"] | false;   // focus session on (from the button, the app, or a focus block)
    if (focusing != status.focusing) Serial.println(focusing ? "focus on" : "focus off");
    status.focusing = focusing;
  }
  DuckState next = stateAfterReply(status.state, code, paired, pairing, now < pairingUntil);
  if (next == DuckState::Unpaired) pairingUntil = 0;
  setState(next);
}

void send() {
  JsonDocument doc;
  doc["device_id"] = DUCK_ID;
  doc["secret"] = DUCK_SECRET;
  doc["firmware"] = FIRMWARE;
  JsonArray arr = doc["signals"].to<JsonArray>();
  unsigned long now = millis();
  for (int i = 0; i < queued; i++) {
    JsonObject s = arr.add<JsonObject>();
    s["type"] = queue[i].type;
    s["age_s"] = (now - queue[i].atMs) / 1000;   // the server turns this into a time; no clock needed
    s["id"] = String(bootId) + "-" + String(queue[i].seq);
  }
  String body;
  serializeJson(doc, body);

  WiFiClientSecure tls;
  tls.setInsecure();                   // prototype: skips the certificate check
  HTTPClient http;
  http.begin(tls, String(SUPABASE_URL) + "/functions/v1/duck-signal");
  http.addHeader("Content-Type", "application/json");
  int code = http.POST(body);
  String reply = code > 0 ? http.getString() : String();
  http.end();
  Serial.printf("POST %d %s\n", code, reply.c_str());
  handleReply(code, reply);
}

void handleWifi(unsigned long now) {
  bool up = WiFi.status() == WL_CONNECTED;
  if (up && !wasConnected) {
    Serial.printf("Wi-Fi connected (%s)\n", WiFi.localIP().toString().c_str());
    everConnected = true;
    enqueue("heartbeat");              // check in right away
  } else if (!up && wasConnected) {
    Serial.println("Wi-Fi lost");
    status.offline = true;
    // Paired ducks keep their number (with "offline"); otherwise say Wi-Fi is the problem.
    if (status.state != DuckState::Paired && status.state != DuckState::UsbTest) setState(DuckState::WifiFailed);
  }
  wasConnected = up;
  if (up) return;
  if (!everConnected && status.state == DuckState::Connecting && now > WIFI_GIVE_UP_MS) setState(DuckState::WifiFailed);
  if (now - lastWifiTry > WIFI_RETRY_MS) {   // keep trying; a wrong password stays failed until fixed
    lastWifiTry = now;
    WiFi.disconnect();
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  }
}

void checkIn(unsigned long now) {
  if (WiFi.status() != WL_CONNECTED) return;
  bool fresh = queued > 0 && queue[queued - 1].atMs >= lastSend;   // something new since the last send
  if (!checkInDue(now, lastSend, pairingUntil, fresh)) return;
  if (pairingUntil != 0 && now >= pairingUntil) {   // findable window over: the app can't find us any more
    pairingUntil = 0;
    if (status.state == DuckState::Pairing) setState(DuckState::Unpaired);   // this check-in confirms it
  }
  if (!fresh && pairingUntil == 0 && queued == 0) enqueue("heartbeat");
  lastSend = now;
  send();
}
#endif

void setup() {
  Serial.begin(115200);
  delay(200);
  Serial.printf("\nBubble duck %s\n", FIRMWARE);
  bootId = esp_random() % 100000;
#if USE_RGB
  pinMode(PIN_LED_R, OUTPUT);
  pinMode(PIN_LED_G, OUTPUT);
  pinMode(PIN_LED_B, OUTPUT);
  // Light test: red, green, blue for half a second each, so a wiring problem shows at every restart.
  const Rgb test[] = {{255, 0, 0}, {0, 255, 0}, {0, 0, 255}};
  const char* names[] = {"red", "green", "blue"};
  for (int i = 0; i < 3; i++) {
    Serial.printf("light test: %s\n", names[i]);
    setLed(test[i]);
    delay(500);
  }
  setLed(Rgb{0, 0, 0});
#endif
#if USE_BUTTON
  pinMode(PIN_BUTTON, INPUT_PULLUP);
#endif
#if USE_PHONE_SENSOR
  pinMode(PIN_PHONE, INPUT_PULLUP);
  phoneOn = digitalRead(PIN_PHONE) == LOW;
#endif
#if USE_SCREEN
  Wire.begin(PIN_SDA, PIN_SCL);
  uint8_t addr = findScreen();
  if (addr && display.begin(SSD1306_SWITCHCAPVCC, addr)) {
    screenOk = true;
    Serial.printf("Screen found at 0x%02X\n", addr);
  } else {
    Serial.println("Screen not found at 0x3C - check SDA/SCL wiring");
  }
#endif
  showStatus();
#if USE_WIFI
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  lastWifiTry = millis();
  setState(DuckState::Connecting);
#else
  Serial.println("Wi-Fi is off (USE_WIFI 0): type a number 0-100 to test");
#endif
}

void loop() {
  unsigned long now = millis();
  handleSerial();
#if USE_BUTTON
  handleButton(now);
#endif
#if USE_PHONE_SENSOR
  handlePhone(now);
#endif
#if USE_WIFI
  handleWifi(now);
  checkIn(now);
#endif
  showStatus();
  delay(10);
}
