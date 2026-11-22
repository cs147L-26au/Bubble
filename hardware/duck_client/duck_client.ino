// Bubble duck firmware (ESP32, Arduino core). Sends what the duck senses to Supabase over Wi-Fi.
//
//   phone sensor  (reed switch / hall sensor / force pad under the phone rest) → phone_docked / phone_undocked
//   button        (top of the duck)                                            → button  (starts or ends a focus session)
//   squeeze       (optional force sensor)                                      → squeeze
//   every 60 s                                                                  → heartbeat with battery %
//
// The server replies with the duck's health ({"duck":{"mood":"healthy","score":82}}); the RGB LED shows it.
// Signals are queued with their time and retried, so nothing is lost while Wi-Fi is down.
//
// Setup: copy secrets.example.h to secrets.h (not committed), fill in Wi-Fi and the duck's ID and secret,
// pick your pins below, then Upload. Board: "ESP32 Dev Module". Library: ArduinoJson (v7).

#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <ArduinoJson.h>
#include "secrets.h"   // WIFI_SSID, WIFI_PASSWORD, SUPABASE_URL, DUCK_ID, DUCK_SECRET

// ── pins (change to match the build) ──
const int PIN_PHONE   = 14;   // LOW when the phone sits on the duck (reed switch to GND, INPUT_PULLUP)
const int PIN_BUTTON  = 27;   // LOW when pressed (button to GND, INPUT_PULLUP)
const int PIN_SQUEEZE = -1;   // optional, LOW when squeezed; -1 = not fitted
const int PIN_BATTERY = 35;   // battery voltage through a 1:2 divider; -1 = no battery reading
const int PIN_LED_R = 25, PIN_LED_G = 26, PIN_LED_B = 33;  // common-cathode RGB LED

const char* FIRMWARE = "0.1.0";
const unsigned long HEARTBEAT_MS = 60000;
const unsigned long DEBOUNCE_MS = 40;
const unsigned long PHONE_SETTLE_MS = 3000;  // phone must stay on/off 3 s before it counts

struct Signal { const char* type; unsigned long atMs; unsigned long seq; };
const int QUEUE_MAX = 40;
Signal queue[QUEUE_MAX];
int queued = 0;
unsigned long seq = 0;
unsigned long bootId;            // makes signal ids unique across reboots

bool phoneOn = false;
unsigned long phoneChangedAt = 0;
bool buttonDown = false;
unsigned long buttonChangedAt = 0;
bool squeezeDown = false;
unsigned long lastSend = 0;

void enqueue(const char* type) {
  if (queued == QUEUE_MAX) {     // full: drop the oldest
    for (int i = 1; i < QUEUE_MAX; i++) queue[i - 1] = queue[i];
    queued--;
  }
  queue[queued++] = { type, millis(), ++seq };
  Serial.printf("queued %s\n", type);
}

int batteryPercent() {
  if (PIN_BATTERY < 0) return -1;
  float v = analogReadMilliVolts(PIN_BATTERY) * 2 / 1000.0;   // 1:2 divider
  int pct = (int)((v - 3.3) / (4.2 - 3.3) * 100);
  return constrain(pct, 0, 100);
}

void showMood(const char* mood) {
  int r = 0, g = 0, b = 0;
  if (!strcmp(mood, "healthy")) { g = 180; }
  else if (!strcmp(mood, "okay")) { r = 200; g = 140; }
  else if (!strcmp(mood, "sick")) { r = 200; g = 40; }
  else { b = 60; }                                   // not paired / unknown
  analogWrite(PIN_LED_R, r); analogWrite(PIN_LED_G, g); analogWrite(PIN_LED_B, b);
}

bool send() {
  if (WiFi.status() != WL_CONNECTED) return false;
  JsonDocument doc;
  doc["device_id"] = DUCK_ID;
  doc["secret"] = DUCK_SECRET;
  doc["firmware"] = FIRMWARE;
  int bat = batteryPercent();
  if (bat >= 0) doc["battery"] = bat;
  JsonArray arr = doc["signals"].to<JsonArray>();
  unsigned long now = millis();
  for (int i = 0; i < queued; i++) {
    JsonObject s = arr.add<JsonObject>();
    s["type"] = queue[i].type;
    s["age_s"] = (now - queue[i].atMs) / 1000;     // the server turns this into a time; no clock needed
    s["id"] = String(bootId) + "-" + String(queue[i].seq);
  }
  String body;
  serializeJson(doc, body);

  WiFiClientSecure tls;
  tls.setInsecure();            // prototype: skips certificate check. For a real product, pin the CA.
  HTTPClient http;
  http.begin(tls, String(SUPABASE_URL) + "/functions/v1/duck-signal");
  http.addHeader("Content-Type", "application/json");
  int code = http.POST(body);
  String reply = http.getString();
  http.end();
  Serial.printf("POST %d %s\n", code, reply.c_str());
  if (code != 200) return false;

  queued = 0;                   // everything sent was stored (duplicates are ignored by id)
  JsonDocument res;
  if (!deserializeJson(res, reply)) {
    if (!res["paired"].as<bool>()) showMood("unpaired");
    else if (res["duck"].isNull()) showMood("okay");
    else showMood(res["duck"]["mood"] | "okay");
  }
  return true;
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_PHONE, INPUT_PULLUP);
  pinMode(PIN_BUTTON, INPUT_PULLUP);
  if (PIN_SQUEEZE >= 0) pinMode(PIN_SQUEEZE, INPUT_PULLUP);
  pinMode(PIN_LED_R, OUTPUT); pinMode(PIN_LED_G, OUTPUT); pinMode(PIN_LED_B, OUTPUT);
  showMood("unpaired");
  bootId = esp_random() % 100000;
  phoneOn = digitalRead(PIN_PHONE) == LOW;
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  enqueue("heartbeat");
}

void loop() {
  unsigned long now = millis();

  // phone on / off the duck (must hold for PHONE_SETTLE_MS)
  bool rawPhone = digitalRead(PIN_PHONE) == LOW;
  if (rawPhone == phoneOn) phoneChangedAt = now;
  else if (now - phoneChangedAt > PHONE_SETTLE_MS) {
    phoneOn = rawPhone;
    enqueue(phoneOn ? "phone_docked" : "phone_undocked");
  }

  // button press (on release, debounced)
  bool rawBtn = digitalRead(PIN_BUTTON) == LOW;
  if (rawBtn != buttonDown && now - buttonChangedAt > DEBOUNCE_MS) {
    buttonChangedAt = now;
    buttonDown = rawBtn;
    if (!buttonDown) enqueue("button");
  }

  if (PIN_SQUEEZE >= 0) {
    bool rawSq = digitalRead(PIN_SQUEEZE) == LOW;
    if (rawSq && !squeezeDown) enqueue("squeeze");
    squeezeDown = rawSq;
  }

  // send right away when something happened, otherwise a heartbeat every minute
  bool due = now - lastSend > HEARTBEAT_MS;
  if (due && queued == 0) enqueue("heartbeat");
  if (queued > 0 && (due || queue[queued - 1].atMs >= lastSend) && now - lastSend > 1000) {
    lastSend = now;
    if (!send()) Serial.println("send failed, will retry");
  }
  delay(10);
}
