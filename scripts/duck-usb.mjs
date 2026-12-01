import { SerialPort } from "serialport";
import { readFileSync } from "node:fs";

// Load environment variables
const env = { ...process.env };

try {
  const file = readFileSync(new URL("../.env", import.meta.url), "utf8");

  for (const line of file.split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);

    if (m && !env[m[1]]) {
      env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
    }
  }
} catch {}

const url = env.EXPO_PUBLIC_SUPABASE_URL;
const id = env.DUCK_ID;
const secret = env.DUCK_SECRET;

if (!url || !id || !secret) {
  console.error("Missing duck credentials in .env");
  process.exit(1);
}

// Connect to ESP32
const port = new SerialPort({
  path: "/dev/cu.usbserial-0001",
  baudRate: 115200,
  autoOpen: false,
});

port.on("error", (error) => {
  console.error("USB error:", error.message);
});

port.on("data", (data) => {
  process.stdout.write(data.toString());
});

// Read duck health from Supabase
async function syncDuckHealth() {
  try {
    const response = await fetch(`${url}/functions/v1/duck-signal`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        device_id: id,
        secret,
        firmware: "usb-1.0",
        signals: [],
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    if (!data.paired) {
      console.log("Duck is not paired");
      return;
    }

    const score = data.duck?.score;

    if (!Number.isFinite(score) || score < 0 || score > 100) {
      console.log("No valid duck health found");
      return;
    }

    const health = Math.round(score);

    port.write(`${health}\n`, (error) => {
      if (error) {
        console.error(error.message);
      } else {
        console.log(`Sent health: ${health}`);
      }
    });
  } catch (error) {
    console.error("Sync error:", error.message);
  } finally {
    if (port.isOpen) {
      setTimeout(syncDuckHealth, 5000);
    }
  }
}

port.open((error) => {
  if (error) {
    console.error(error.message);
    return;
  }

  console.log("Physical duck connected!");
  setTimeout(syncDuckHealth, 2000);
});
