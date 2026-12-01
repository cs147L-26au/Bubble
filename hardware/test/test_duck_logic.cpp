// Host test for duck_logic.h. Run from the repo root:
//   c++ -std=c++17 -Wall -Wextra -I hardware/duck_client hardware/test/test_duck_logic.cpp \
//     -o "${TMPDIR:-/tmp}/duck_logic_test" && "${TMPDIR:-/tmp}/duck_logic_test"
#include <cassert>
#include <cstdio>
#include <cstring>
#include <initializer_list>  // for the range-for over {"101", "-5", ...}

#include "duck_logic.h"

int main() {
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
  assert(eq(colorFor(st(DuckState::Paired, 60, Mood::Okay)), {255,35,0}));   // yellow tuned on the real LED (its green is strong)
  assert(eq(colorFor(st(DuckState::Paired, 20, Mood::Sick)), {220,0,0}));
  assert(eq(colorFor(st(DuckState::Paired)), {40,40,40}));                 // paired, no health yet
  assert(eq(colorFor(st(DuckState::UsbTest, 90, Mood::Healthy)), {0,180,0}));
  assert(eq(colorFor(st(DuckState::Unpaired)), {0,0,120}) && eq(colorFor(st(DuckState::Pairing)), {0,0,120}));
  assert(eq(colorFor(st(DuckState::Connecting)), {0,0,30}) && eq(colorFor(st(DuckState::Booting)), {0,0,30}));
  assert(eq(colorFor(st(DuckState::WifiFailed)), {120,0,120}) && eq(colorFor(st(DuckState::BadSecret)), {120,0,120}));
  assert(eq(toPinLevels({0,180,0}, false), {0,180,0}) && eq(toPinLevels({0,180,0}, true), {255,75,255}));

  // "rgb R G B" typed in the Serial Monitor sets the LED by hand (for tuning colors to a real LED).
  Rgb c;
  assert(parseRgbLine("rgb 50 255 0", &c) && eq(c, {50,255,0}));
  assert(parseRgbLine("RGB 0 0 0\r", &c) && eq(c, {0,0,0}));
  assert(parseRgbLine("  rgb  255 10 7 ", &c) && eq(c, {255,10,7}));
  for (const char* bad : {"rgb 256 0 0", "rgb 1 2", "rgb 1 2 3 4", "rgb a b c", "rgb -1 0 0", "42", "", "rgb"})
    assert(!parseRgbLine(bad, &c));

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

  // The OLED font is plain ASCII: curly quotes become ', other non-ASCII becomes ?, long text is cut to 21.
  char buf[22];
  toScreenAscii(buf, "Aditi\xE2\x80\x99s iPhone", 21);
  assert(!strcmp(buf, "Aditi's iPhone"));
  toScreenAscii(buf, "caf\xC3\xA9 \xF0\x9F\xA6\x86", 21);
  assert(!strcmp(buf, "caf? ?"));
  toScreenAscii(buf, "abcdefghijklmnopqrstuvwxyz", 21);
  assert(!strcmp(buf, "abcdefghijklmnopqrstu"));
  toScreenAscii(buf, nullptr, 21);
  assert(!strcmp(buf, ""));

  printf("all duck logic tests passed\n");
  return 0;
}
