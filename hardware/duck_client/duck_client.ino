
const int RED = 25;
const int GREEN = 26;
const int YELLOW = 27;

void showHealth(int health) {
  digitalWrite(RED, LOW);
  digitalWrite(GREEN, LOW);
  digitalWrite(YELLOW, LOW);

  if (health <= 33) {
    digitalWrite(RED, HIGH);
  } else if (health <= 66) {
    digitalWrite(GREEN, HIGH);
  } else {
    digitalWrite(YELLOW, HIGH);
  }

  Serial.print("Duck health: ");
  Serial.println(health);
}

void setup() {
  Serial.begin(115200);

  pinMode(RED, OUTPUT);
  pinMode(GREEN, OUTPUT);
  pinMode(YELLOW, OUTPUT);

  digitalWrite(RED, LOW);
  digitalWrite(GREEN, LOW);
  digitalWrite(YELLOW, LOW);

  Serial.println("Bubble Duck ready!");
}

void loop() {
  if (Serial.available() > 0) {
    String input = Serial.readStringUntil('\n');
    input.trim();

    if (input.length() == 0) return;

    char* end;
    long health = strtol(input.c_str(), &end, 10);

    if (*end == '\0' && health >= 0 && health <= 100) {
      showHealth(health);
    }
  }
}
