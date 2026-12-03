// duck_logic.h - the duck's decisions that don't need hardware:
// reading a typed health number, mood bands, LED color, and screen text.
//
// Header-only and plain C/C++ (no Arduino headers) so it compiles both in the
// ESP32 sketch and on a laptop for the unit test in hardware/test/.
#ifndef DUCK_LOGIC_H
#define DUCK_LOGIC_H

#include <stdint.h>
#include <string.h>
#include <ctype.h>
#include <stdio.h>

enum class Mood { Healthy, Okay, Sick, Unknown };
enum class DuckState { Booting, Connecting, WifiFailed, BadSecret, NoServer, Unpaired, Pairing, Paired, UsbTest };

const unsigned long DUCK_HEARTBEAT_MS = 60000;     // normal check-in
const unsigned long DUCK_PAIRING_POLL_MS = 5000;   // check-in while the app is looking for the duck

struct Rgb { uint8_t r, g, b; };

struct DuckStatus {
  DuckState state;
  int score;         // health 0-100; -1 = none yet
  Mood mood;
  bool offline;      // Wi-Fi lost after being paired
  const char* ssid;  // Wi-Fi network name, shown while connecting / on failure
  bool focusing;     // a focus session is on (Bubble's reply "focusing"; the button turns it on/off)
};

struct ScreenText {
  const char* line1;  // small top line (<= 21 chars)
  char big[4];        // big number at text size 4: "82", "--", or ""
  const char* line3;  // small bottom line (<= 21 chars)
};

// ---- Typed health number (Serial / USB test mode) ----

inline bool duckIsTrimChar(char c) { return c == ' ' || c == '\t' || c == '\r' || c == '\n'; }

// Accepts "42", "42\r", "  7 \n": trims spaces/tabs/\r/\n, then 1-3 digits, value 0-100.
inline bool parseHealthLine(const char* line, int* out) {
  if (line == nullptr) return false;
  const char* start = line;
  while (*start != '\0' && duckIsTrimChar(*start)) ++start;
  const char* end = start + strlen(start);
  while (end > start && duckIsTrimChar(end[-1])) --end;

  const size_t len = (size_t)(end - start);
  if (len < 1 || len > 3) return false;

  int value = 0;
  for (const char* p = start; p < end; ++p) {
    if (!isdigit((unsigned char)*p)) return false;
    value = value * 10 + (*p - '0');
  }
  if (value > 100) return false;
  if (out != nullptr) *out = value;
  return true;
}

// "rgb R G B" (any case, extra spaces OK): three whole numbers 0-255. For tuning colors by hand.
inline bool parseRgbLine(const char* line, Rgb* out) {
  if (line == nullptr) return false;
  const char* p = line;
  while (*p != '\0' && duckIsTrimChar(*p)) ++p;
  if (tolower((unsigned char)p[0]) != 'r' || tolower((unsigned char)p[1]) != 'g' ||
      tolower((unsigned char)p[2]) != 'b') return false;
  p += 3;
  int v[3];
  for (int i = 0; i < 3; i++) {
    if (!duckIsTrimChar(*p)) return false;  // a space before each number
    while (*p != '\0' && duckIsTrimChar(*p)) ++p;
    if (!isdigit((unsigned char)*p)) return false;
    int n = 0, digits = 0;
    while (isdigit((unsigned char)*p)) {
      n = n * 10 + (*p - '0');
      ++p;
      if (++digits > 3) return false;
    }
    if (n > 255) return false;
    v[i] = n;
  }
  while (*p != '\0' && duckIsTrimChar(*p)) ++p;
  if (*p != '\0') return false;
  if (out != nullptr) *out = Rgb{(uint8_t)v[0], (uint8_t)v[1], (uint8_t)v[2]};
  return true;
}

// ---- Mood ----

// The app's bands: >= 75 healthy, >= 50 okay, else sick. Negative = no score.
inline Mood moodForScore(int score) {
  if (score < 0) return Mood::Unknown;
  if (score >= 75) return Mood::Healthy;
  if (score >= 50) return Mood::Okay;
  return Mood::Sick;
}

// The server's mood string.
inline Mood moodFromName(const char* name) {
  if (name == nullptr) return Mood::Unknown;
  if (strcmp(name, "healthy") == 0) return Mood::Healthy;
  if (strcmp(name, "okay") == 0) return Mood::Okay;
  if (strcmp(name, "sick") == 0) return Mood::Sick;
  return Mood::Unknown;
}

inline const char* moodWord(Mood m) {
  switch (m) {
    case Mood::Healthy: return "healthy";
    case Mood::Okay: return "okay";
    case Mood::Sick: return "sick";
    case Mood::Unknown: return "no health yet";
  }
  return "no health yet";
}

// ---- Talking to the server ----

// State after a check-in reply. code: HTTP status, or <= 0 when the request failed (or the reply wasn't JSON).
// paired / pairing: the reply's fields. windowOpen: the 2-minute "findable" window from a press is still open.
inline DuckState stateAfterReply(DuckState cur, int code, bool paired, bool pairing, bool windowOpen) {
  if (code == 401) return DuckState::BadSecret;
  if (code == 200) {
    if (paired) return DuckState::Paired;
    if (pairing || windowOpen) return DuckState::Pairing;
    return DuckState::Unpaired;
  }
  // Failed: Wi-Fi may be up but the server unreachable (hotspot without data, wrong URL, server error).
  if (cur == DuckState::Paired || cur == DuckState::UsbTest) return cur;   // keeps its number ("offline")
  if (cur == DuckState::Pairing && windowOpen) return cur;
  return DuckState::NoServer;
}

// Whether to check in now. pairingUntil: end of the findable window (0 = none). fresh: a new signal is waiting.
inline bool checkInDue(unsigned long now, unsigned long lastSend, unsigned long pairingUntil, bool fresh) {
  if (now - lastSend < 1000) return false;                     // at most once a second
  if (fresh) return true;                                       // a press goes out right away
  if (pairingUntil != 0 && now >= pairingUntil) return true;   // window just ended: confirm now
  return now - lastSend >= (pairingUntil != 0 ? DUCK_PAIRING_POLL_MS : DUCK_HEARTBEAT_MS);
}

// ---- LED color ----

inline Rgb moodColor(Mood m) {
  switch (m) {
    case Mood::Healthy: return Rgb{0, 180, 0};
    case Mood::Okay: return Rgb{255, 35, 0};   // yellow, tuned on the real LED (its green is much stronger than red)
    case Mood::Sick: return Rgb{220, 0, 0};
    case Mood::Unknown: return Rgb{40, 40, 40};
  }
  return Rgb{40, 40, 40};
}

// Focus session on: cyan, so it's clear at a glance that the button worked (not a health color, not pairing blue).
inline Rgb focusColor() { return Rgb{0, 140, 160}; }

// Steady color for a state; the sketch handles blinking while Pairing.
inline Rgb colorFor(const DuckStatus& s) {
  switch (s.state) {
    case DuckState::Booting:
    case DuckState::Connecting: return Rgb{0, 0, 30};
    case DuckState::WifiFailed:
    case DuckState::BadSecret:
    case DuckState::NoServer: return Rgb{120, 0, 120};
    case DuckState::Unpaired:
    case DuckState::Pairing: return Rgb{0, 0, 120};
    case DuckState::Paired: return s.focusing ? focusColor() : moodColor(s.mood);
    case DuckState::UsbTest: return moodColor(s.mood);
  }
  return Rgb{40, 40, 40};
}

// Common-anode LEDs light when the pin is LOW, so each channel is inverted.
inline Rgb toPinLevels(Rgb c, bool commonAnode) {
  if (!commonAnode) return c;
  return Rgb{(uint8_t)(255 - c.r), (uint8_t)(255 - c.g), (uint8_t)(255 - c.b)};
}

// ---- OLED text ----

// Copies UTF-8 text for the OLED's plain-ASCII font: curly single quotes (U+2018/U+2019, as in an iPhone's
// "Sam’s iPhone") become ', any other non-ASCII character becomes ?, and at most maxChars are kept.
// dst must hold maxChars + 1 bytes.
inline void toScreenAscii(char* dst, const char* src, size_t maxChars) {
  size_t n = 0;
  const unsigned char* p = (const unsigned char*)(src != nullptr ? src : "");
  while (*p != '\0' && n < maxChars) {
    if (*p < 0x80) { dst[n++] = (char)*p++; continue; }
    if (*p < 0xC0) { ++p; continue; }  // stray continuation byte
    size_t len = (*p >= 0xF0) ? 4 : (*p >= 0xE0) ? 3 : 2;
    bool quote = len == 3 && p[0] == 0xE2 && p[1] == 0x80 && (p[2] == 0x98 || p[2] == 0x99);
    dst[n++] = quote ? '\'' : '?';
    for (size_t i = 0; i < len && *p != '\0'; i++) ++p;
  }
  dst[n] = '\0';
}

inline void duckFillBig(ScreenText& t, int score) {
  if (score < 0) {
    snprintf(t.big, sizeof t.big, "--");
    return;
  }
  if (score > 100) score = 100;
  snprintf(t.big, sizeof t.big, "%d", score);
}

inline ScreenText screenFor(const DuckStatus& s) {
  ScreenText t = {"", "", ""};
  const char* ssid = (s.ssid != nullptr) ? s.ssid : "";
  switch (s.state) {
    case DuckState::Booting:
      t.line1 = "Bubble";
      t.line3 = "starting...";
      break;
    case DuckState::Connecting:
      t.line1 = "Connecting to Wi-Fi";
      t.line3 = ssid;
      break;
    case DuckState::WifiFailed:
      t.line1 = "Can't join Wi-Fi";
      t.line3 = ssid;
      break;
    case DuckState::BadSecret:
      t.line1 = "Duck ID/code wrong";
      t.line3 = "check secrets.h";
      break;
    case DuckState::NoServer:
      t.line1 = "Can't reach Bubble";
      t.line3 = "check hotspot data";
      break;
    case DuckState::Unpaired:
      t.line1 = "Not paired";
      t.line3 = "Press BOOT to pair";
      break;
    case DuckState::Pairing:
      t.line1 = "Pairing...";
      t.line3 = "Finish in the app";
      break;
    case DuckState::Paired:
      t.line1 = s.offline ? "offline" : s.focusing ? "Focus on" : "Bubble";
      duckFillBig(t, s.score);
      t.line3 = moodWord(s.mood);
      break;
    case DuckState::UsbTest:
      t.line1 = "USB test";
      duckFillBig(t, s.score);
      t.line3 = moodWord(s.mood);
      break;
  }
  return t;
}

#endif  // DUCK_LOGIC_H
