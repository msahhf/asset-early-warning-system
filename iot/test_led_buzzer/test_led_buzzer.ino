/**
 * TEST: LED + Aktif Buzzer D1 pine bağlı mı?
 * Deneyap Kart 1A (v1) için: D1 = GPIO22
 * active-LOW: LOW = yanar/çalar, HIGH = sönar/sessiz
 */

// Pin tanımlamaları
#define LED_PIN D1   // LED ve buzzer ortak pine bağlı
#define BUZZER_PIN D1 // aynı pine (aktif buzzer için)

void setup() {
  Serial.begin(115200);
  Serial.println("TEST BASLIYOR...");
  
  pinMode(LED_PIN, OUTPUT);
  
  // Başlangıçta HIGH (sönük)
  digitalWrite(LED_PIN, HIGH);
  Serial.println("BAŞLANGIÇ: LED ve BUZZER SONLI (HIGH)");
  delay(1000);
}

void loop() {
  // ----------------------------
  // 1) YÖNTEM: Aktif-LOW aktif et (LOW = yanar/çalar)
  // ----------------------------
  Serial.println("--- LED VE BUZZER YANIYOR (LOW) ---");
  digitalWrite(LED_PIN, LOW);  // LOW = PIN 0V'a bağlanır → LED/buzzer aktif
  delay(3000);                 // 3 saniye yanıcak
  
  // ----------------------------
  // 2) YÖNTEM: SÖNÜYORU (HIGH = sönük)
  // ----------------------------
  Serial.println("--- LED VE BUZZER SONLI (HIGH) ---");
  digitalWrite(LED_PIN, HIGH); // HIGH = bağlantı kesilir → LED/buzzer sönük
  delay(3000);                 // 3 saniye sönük
  
  // ----------------------------
  // 3) YÖNTEM: Tek bip sesi ver (test)
  // ----------------------------
  Serial.println("--- BIP SESI ---");
  digitalWrite(LED_PIN, LOW);  // LED yanar
  tone(LED_PIN, 1000, 200);    // 1 kHz, 200ms bip (aktif buzzer için)
  delay(300);
  digitalWrite(LED_PIN, HIGH); // sönük
  delay(900);
}