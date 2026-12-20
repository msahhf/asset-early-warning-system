/**
 * ASSET 2.0 — Sensör Düğümü Firmware (Node Firmware)
 * Donanım: Deneyap Kart 1A (ESP32-D0WD-V3) · MOSFET'SİZ kurgu
 * Sensörler: MQ-2 (Analog A0, 10k:10k bölücü) · DHT11 (D4)
 * Uyarı: kırmızı LED + aktif buzzer (D1, active-LOW)
 * İletişim: BLE Advertising (Manufacturer Specific Data - GATT bağlantısı yok)
 *
 * ── PİL ÖLÇÜMÜ (Seçenek A: gerilim bölücü + ADC) ──
 *  VBAT (anahtardan sonra) ── 100 kΩ ──┬── A1 (GPIO5, ADC1_CH4)
 *                                       ├── 100 kΩ ── GND
 *                                       └── 100 nF ── GND
 *  analogReadMilliVolts() × 2 → Li-Po eğrisi → %0…100.
 *  Şarj sırasında (USB-C) terminal gerilimi yükselir; ölçüm pil deşarjdayken anlamlıdır.
 *  Anahtar kapalıyken (USB-C yalnızca kartı beslerken) A1 ≈ 0 V → %0.
 * Yayın Sıklığı: 5 Saniyede Bir
 *
 * ── UYARI DEVRESİ (IRF5210 YOK) ──
 *  3.3V ── 220–330Ω ── LED anot · LED katot ── D1
 *  3.3V ── buzzer (+)  · buzzer (−) ── D1
 *  D1 (1A v1: GPIO22 · 1A v2: GPIO2), active-LOW: LOW = LED yanar + buzzer çalar.
 *  Pin ~25 mA çeker (ESP32 sınırı 40 mA). Kart reset atarken kısa bir
 *  bip normaldir; boot'ta D1 önce HIGH'a çekilir, sonra OUTPUT yapılır.
 *
 * ── GÜRÜLTÜ / KARAR ──
 *  MQ-2 hattında ölçülen gürültü ~340 mV tepe-tepe (ham ADC'de ~380 sayı).
 *  Tek örnekle karar vermek sürekli alarm demektir. Bu yüzden:
 *   · her çevrimde 200 örnek ortalanır (oversampling),
 *   · çevrimler arası üstel ortalama (EMA) uygulanır,
 *   · alarm eşiğinde %10 histerezis + en az 1 s kalma süresi vardır.
 *
 * Eşik Senkronizasyonu:
 *   Bridge servisi bağlantı kurulduğunda ve backend'den eşik değiştiğinde
 *   seri porta "THRESHOLD:<N>\n" komutu yazar. Firmware bu komutu alır ve
 *   smokeThresholdLocal değişkenini runtime'da günceller.
 *   Bu sayede tek bir yer (backend ThresholdConfig) tüm eşikleri yönetir;
 *   firmware ve backend senkronsuz kalmaz.
 */

#include <Arduino.h>
#include <BLEDevice.h>
#include <BLEUtils.h>
#include <BLEAdvertising.h>
#include <DHT.h>
#include <Preferences.h>
#include <mbedtls/md.h>
#include <esp_system.h>
#include <esp_attr.h>

// ── Yapılandırma ──
#define NODE_DEVICE_ID 1       // 1 - 5 arasında her karta özel ayarlanır!
#define MQ2_ANALOG_PIN A0
#define DHT_PIN D4
#define DHT_TYPE DHT11
#define ALARM_PIN D1           // Active-LOW: LOW = LED yanar + buzzer çalar
#define BATTERY_ADC_PIN A1     // GPIO5 / ADC1_CH4 — 100k:100k pil bölücü orta noktası
#define BATTERY_DIVIDER_RATIO 2.0f  // 100k / 100k = 1:2; pin gerilimi × 2 = VBAT
#define BATTERY_OVERSAMPLE 16  // gerilim okuma başına örnek (ortalama)

// ── Reset / güç teşhisi ──
// Amaç: "USB'de çalışıyor, pilde sürekli reset atıyor" şikayetinde sebebi
// tahmin etmek yerine ölçmek. Her açılışta ESP32'nin donanımsal reset
// nedenini (BROWNOUT / PANIC / WDT ...) ve önceki oturumun en düşük pil
// gerilimini seri porta yazar. Değişkenler RTC bellekte tutulur; böylece
// reset sonrası önceki oturumun değerleri kaybolmaz.
// Not: Gerçek güç kesintisinde (fiş çekilince) RTC bellek temizlenir;
// o durumda "önceki veri yok" yazar ve reset nedeni POWERON olur.
#define DIAG_MAGIC 0xA5E1C0DEu
RTC_NOINIT_ATTR uint32_t diagMagic;        // RTC belleğin geçerli olduğunu gösteren imza
RTC_NOINIT_ATTR uint32_t diagMinMv;        // bu oturumda ölçülen en düşük VBAT (mV)
RTC_NOINIT_ATTR uint32_t diagPrevMinMv;    // önceki oturumun en düşük VBAT'i (reset sonrası okunur)
RTC_NOINIT_ATTR uint32_t diagBootsSincePower; // gerçek güç vermeden bu yana açılış sayısı

/** ESP32 donanımsal reset nedenini okunur metne çevirir. */
const char *resetReasonName(esp_reset_reason_t r) {
  switch (r) {
    case ESP_RST_POWERON:   return "POWERON (temiz guc verildi)";
    case ESP_RST_EXT:       return "EXT (harici reset pini)";
    case ESP_RST_SW:        return "SW (yazilimdan reset)";
    case ESP_RST_PANIC:     return "PANIC (YAZILIM COKMESI!)";
    case ESP_RST_INT_WDT:   return "INT_WDT (kesme watchdog)";
    case ESP_RST_TASK_WDT:  return "TASK_WDT (gorev watchdog)";
    case ESP_RST_WDT:       return "WDT (watchdog)";
    case ESP_RST_DEEPSLEEP: return "DEEPSLEEP (uykudan uyanma)";
    case ESP_RST_BROWNOUT:  return "BROWNOUT (GERILIM COKTU!)";
    case ESP_RST_SDIO:      return "SDIO";
    default:                return "BILINMEYEN";
  }
}

/**
 * Açılışta reset nedenini ve önceki oturumun en düşük pil gerilimini yazar.
 * Sonra bu oturum için sayaçları sıfırlar.
 */
void printResetDiagnostics() {
  esp_reset_reason_t rr = esp_reset_reason();
  bool retained = (diagMagic == DIAG_MAGIC);

  Serial.println();
  Serial.println("[PWR] ===== ACILIS TESHISI =====");
  Serial.printf("[PWR] Reset nedeni: %d = %s\n", (int)rr, resetReasonName(rr));

  if (retained) {
    if (diagMinMv != 0xFFFFFFFFu) {
      Serial.printf("[PWR] Onceki oturumun en dusuk VBAT: %u mV\n", (unsigned)diagMinMv);
    } else {
      Serial.println("[PWR] Onceki oturumda VBAT olcumu alinamadi");
    }
    diagBootsSincePower = diagBootsSincePower + 1;
  } else {
    Serial.println("[PWR] Onceki oturum verisi yok (RTC bellek temizlendi / gercek guc kesintisi)");
    diagBootsSincePower = 1;
  }
  Serial.printf("[PWR] Guc verilmesinden beri acilis sayisi: %u\n", diagBootsSincePower);

  if (rr == ESP_RST_BROWNOUT) {
    Serial.println("[PWR] >>> TESHIS: PIL/REGULATOR YETMIYOR. Gerilim brownout esigine dustu. <<<");
  } else if (rr == ESP_RST_PANIC || rr == ESP_RST_TASK_WDT ||
             rr == ESP_RST_INT_WDT || rr == ESP_RST_WDT) {
    Serial.println("[PWR] >>> TESHIS: YAZILIM kaynakli reset. Kod tarafina bakilmali. <<<");
  } else if (rr == ESP_RST_POWERON) {
    Serial.println("[PWR] >>> TESHIS: Guc kesilip yeniden verilmis (temiz acilis). <<<");
  } else {
    Serial.println("[PWR] >>> TESHIS: Reset nedeni yukaridaki gibi. <<<");
  }

  // Kalici kayit (NVS): USB kablosu takili degilken (pil testi) olusan reset'in
  // nedeni ve en dusuk pil gerilimi kalici hafizada saklanir; kablo geri
  // takildiginda "Onceki kayitli" satirlarinda gorunur.
  Preferences diagPrefs;
  if (diagPrefs.begin("asset_diag", false)) {
    uint8_t  prevRst = diagPrefs.getUChar("last_rst", 255);
    uint32_t prevMin = diagPrefs.getUInt("min_mv", 0);
    if (prevRst != 255) {
      Serial.printf("[PWR] Onceki kayitli reset nedeni: %u = %s\n",
                    (unsigned)prevRst, resetReasonName((esp_reset_reason_t)prevRst));
    }
    if (prevMin > 0) {
      Serial.printf("[PWR] Onceki kayitli en dusuk VBAT: %u mV\n", (unsigned)prevMin);
    }
    // En dusuk gerilim: onceki kayit ile bu oturumun degeri arasindan kucuk olani sakla
    if (retained && diagMinMv != 0xFFFFFFFFu && (prevMin == 0 || diagMinMv < prevMin)) {
      prevMin = diagMinMv;
    }
    diagPrefs.putUChar("last_rst", (uint8_t)rr);
    if (prevMin > 0) diagPrefs.putUInt("min_mv", prevMin);
    diagPrefs.end();
  }

  // Yeni oturum için sayaçları hazırla
  diagPrevMinMv = retained ? diagMinMv : 0;
  diagMinMv = 0xFFFFFFFFu;
  diagMagic = DIAG_MAGIC;
  Serial.println("[PWR] ==============================");
  Serial.println();
}


#define BLE_BEACON_INTERVAL_MS   1000 // 1 saniyede bir BLE/Serial yayın (alarm geçişinde ek anında paket)
#define SMOKE_SAMPLE_INTERVAL_MS 500  // 500 ms'de bir MQ-2 örnekleme ve lokal alarm kontrolü

// ── Ölçüm / filtre ayarları ──
#define SMOKE_OVERSAMPLE   200   // çevrim başına ADC örneği (ortalama alınır)
#define SMOKE_EMA_ALPHA    0.30f // yeni ölçümün ağırlığı (0.3 = yumuşak takip)
#define ALARM_HYST_PCT     10    // kapanma eşiği = eşik × 0.90
#define ALARM_MIN_DWELL_MS 1000  // durum değişimi arasındaki en kısa süre

// ── Eşik Değeri (Runtime'da bridge üzerinden güncellenebilir) ──
// 19.12.2026 temiz hava gözlemine göre node bazlı varsayılanlar:
// 15 dk gözlemde Node 1 max ~996, Node 2 max ~946; yanlış alarmı önlemek için
// Node 1 1200, Node 2 1100 seçildi (gaz olayında değerler 1500+ çıkıyor).
// Bridge bağlantısında backend'in nodeSmokeThresholds değeri bu varsayılanı
// runtime'da güncelleyebilir (THRESHOLD:<N>). Değer x2 bölücü telafili ADC.
#if NODE_DEVICE_ID == 2
volatile int smokeThresholdLocal = 1100;
#else
volatile int smokeThresholdLocal = 1200;
#endif

// ── Seri Port Komut Tamponu (sabit boyutlu, heap parçalanması yok) ──
#define SERIAL_MAX_CHARS_PER_POLL 64
#define SERIAL_CMD_MAX_LEN        48
char   serialCmdBuf[SERIAL_CMD_MAX_LEN + 1];
size_t serialCmdLen = 0;

// ── Filtre / alarm durumu ──
float    smokeFiltered    = NAN;   // EMA çıkışı (ham ADC, bölücü öncesi ölçek)
int      latestRawA0      = 0;
int      latestSmokeComp  = 0;
bool     alarmOn          = false;
uint32_t lastAlarmChange  = 0;
uint32_t lastSmokeSampleMs = 0;
uint32_t lastBeaconMs     = 0;
bool     immediateTxPending = false;

// ── 24 Baytlık Kimlik Doğrulamalı Paketlenmiş Struct (Schema v3, 80-bit HMAC) ──
#define INVALID_TEMP_X10    0x7FFF
#define INVALID_HUM_PCT     0xFF
#define BLE_SCHEMA_V3       0x03
#define BLE_AUTH_TAG_BYTES  10
#define MAX_SEQ_24BIT       0xFFFFFFUL

// Production derlemelerinde -DASSET_PRODUCTION_BUILD -DPROD_NODE_PSK="\"...\"" zorunludur.
#ifdef PROD_NODE_PSK
static const char *NODE_PSK = PROD_NODE_PSK;
#elif defined(ASSET_PRODUCTION_BUILD)
#error "ASSET_PRODUCTION_BUILD requires -DPROD_NODE_PSK unique per node!"
#else
static const char *NODE_PSK = "a7f3c91e4b2d8056f1a2c3d4e5f60718";
#endif

struct __attribute__((packed)) AssetPacketV3 {
  uint8_t  schema_version;               // [0]     0x03
  uint8_t  device_id;                    // [1]     1 - 250
  int16_t  temp_c_x10;                   // [2..3]  Sıcaklık * 10 (LE, 0x7FFF = geçersiz)
  uint8_t  humidity_pct;                 // [4]     %0 - 100 (0xFF = geçersiz)
  uint16_t smoke_and_bat;                // [5..6]  0..11: smoke_raw (0..4095), 12..15: bat_nibble (0..15)
  uint32_t boot_counter;                 // [7..10] Kalıcı NVS monoton boot sayacı (LE)
  uint8_t  seq_no_le[3];                 // [11..13] 24-bit oturum içi sıra numarası (LE)
  uint8_t  auth_tag[BLE_AUTH_TAG_BYTES]; // [14..23] İlk 14 baytın 80-bit HMAC-SHA256 özeti
};

DHT dht(DHT_PIN, DHT_TYPE);
BLEAdvertising *pAdvertising;
Preferences nvsPrefs;
uint32_t bootCounter = 1;
uint32_t packetSeqNo = 0;

// Son geçerli DHT değerleri (bit hatası gelirse bunlar kullanılır)
float lastTemp  = 23.5f;
float lastHum   = 50.0f;
bool  tempValid = false;  // ilk gerçek sıcaklık okuması alındı mı?
bool  humValid  = false;  // ilk gerçek nem okuması alındı mı?

// DHT11 klonlarında tek çerçevede 5-8 °C sıçrama görülebiliyor (checksum
// tutsa bile). Hava sıcaklığı 5 s'de 1 °C'den fazla değişemez; bu yüzden
// yayınlanan değer çevrim başına en fazla bu kadar adım atar.
#define DHT_MAX_TEMP_STEP 1.0f    // °C / çevrim
#define DHT_MAX_HUM_STEP  5.0f    // % / çevrim

// ── 80-bit (10 bayt) HMAC-SHA256 Hesaplayıcı ──
void computeAuthTag(const uint8_t *data, size_t len, const char *psk, uint8_t *outTag, size_t tagLen) {
  uint8_t hmac[32];
  mbedtls_md_context_t ctx;
  mbedtls_md_init(&ctx);
  mbedtls_md_setup(&ctx, mbedtls_md_info_from_type(MBEDTLS_MD_SHA256), 1);
  mbedtls_md_hmac_starts(&ctx, (const unsigned char *)psk, strlen(psk));
  mbedtls_md_hmac_update(&ctx, data, len);
  mbedtls_md_hmac_finish(&ctx, hmac);
  mbedtls_md_free(&ctx);

  memcpy(outTag, hmac, tagLen);
}

uint32_t incrementPersistentBootCounter() {
  nvsPrefs.begin("asset_sec", false);
  uint32_t prev = nvsPrefs.getUInt("boot_cnt", 0);
  uint32_t next = (prev == 0xFFFFFFFFUL) ? 1 : (prev + 1);
  nvsPrefs.putUInt("boot_cnt", next);
  nvsPrefs.end();
  return next;
}

float lastBatPinMv = 0.0f;   // A1 pininde ölçülen gerilim (VBAT/2) — teşhis için

/**
 * Pil yüzdesi: VBAT → 100k → A1 → 100k → GND bölücüsü (1:2) + 100 nF filtre.
 * analogReadMilliVolts() kalibre edilmiş gerilimi mV cinsinden döndürür.
 * NOT: Şarj sırasında terminal gerilimi ~4.2 V'a yükselir; bu ölçüm deşarj
 * eğrisine göre yüzde verir. Anahtar kapalıyken A1 ≈ 0 V → %0.
 */
float readBatteryMv() {
  uint32_t mvSum = 0;
  for (int i = 0; i < BATTERY_OVERSAMPLE; i++) {
    mvSum += analogReadMilliVolts(BATTERY_ADC_PIN);
    delayMicroseconds(200);
  }
  float pinMv = (float)mvSum / BATTERY_OVERSAMPLE;
  float batMv = pinMv * BATTERY_DIVIDER_RATIO;
  lastBatPinMv = pinMv;

  // Teşhis: bu oturumda görülen en düşük VBAT'i RTC bellekte sakla.
  // Pil devresinde gerilim çökmesi varsa reset sonrası bu değer okunur.
  uint32_t batMvU = (batMv > 0.0f) ? (uint32_t)(batMv + 0.5f) : 0u;
  if (batMvU > 1000u && batMvU < diagMinMv) {
    diagMinMv = batMvU;
  }
  // Düşüş kayda değerse (>=100 mV) NVS'ye yaz; böylece pil testi sırasında
  // güç tamamen kesilse bile en düşük gerilim kaybolmaz. Yazma sayısı sınırlıdır.
  static uint32_t diagSavedMin = 0;
  if (diagMinMv != 0xFFFFFFFFu && (diagSavedMin == 0 || diagMinMv + 100u <= diagSavedMin)) {
    Preferences p;
    if (p.begin("asset_diag", false)) {
      uint32_t stored = p.getUInt("min_mv", 0);
      uint32_t best = (stored == 0 || diagMinMv < stored) ? diagMinMv : stored;
      p.putUInt("min_mv", best);
      p.end();
      diagSavedMin = diagMinMv;
    }
  }
  return batMv;
}

uint8_t readBatteryPct() {
  float batMv = readBatteryMv();

  // 1S Li-Po deşarj eğrisi (yaklaşık; hafif yük altında kalibre edilmeli)
  static const uint16_t kCurveMv[] = {4200, 4100, 4000, 3900, 3850, 3800,
                                       3750, 3700, 3650, 3600, 3500, 3300};
  static const uint8_t  kCurvePct[] = {100,  90,   80,   70,   60,   50,
                                       40,   30,   20,   15,   8,    0};
  const size_t n = sizeof(kCurveMv) / sizeof(kCurveMv[0]);
  if (batMv >= kCurveMv[0]) return 100;
  if (batMv <= kCurveMv[n - 1]) return 0;

  for (size_t i = 1; i < n; i++) {
    if (batMv >= kCurveMv[i]) {
      float span = (float)(kCurveMv[i - 1] - kCurveMv[i]);
      float frac = (batMv - kCurveMv[i]) / span;
      float pct = kCurvePct[i] + frac * (float)(kCurvePct[i - 1] - kCurvePct[i]);
      int rounded = (int)(pct + 0.5f);
      return (uint8_t)constrain(rounded, 0, 100);
    }
  }
  return 0;
}

/**
 * Alarm çıkışını sürer (active-LOW). Sadece durum değiştiğinde yazar,
 * böylece hem gereksiz anahtarlama hem de hat gürültüsü önlenir.
 */
bool setAlarm(bool on) {
  if (on == alarmOn) return false;
  alarmOn = on;
  lastAlarmChange = millis();
  digitalWrite(ALARM_PIN, on ? LOW : HIGH);
  return true;
}

/**
 * MQ-2 okuması: 200 örnek ortalaması + EMA.
 * Tek örnek gürültüsü ~±380 sayı olduğu için ham analogRead doğrudan
 * kullanılmaz; aksi hâlde eşik sürekli tetiklenir.
 */
int readSmokeRaw() {
  uint32_t sum = 0;
  for (int i = 0; i < SMOKE_OVERSAMPLE; i++) {
    sum += analogRead(MQ2_ANALOG_PIN);
    delayMicroseconds(200);
  }
  float raw = (float)sum / SMOKE_OVERSAMPLE;
  if (isnan(smokeFiltered)) smokeFiltered = raw;
  else smokeFiltered = smokeFiltered * (1.0f - SMOKE_EMA_ALPHA) + raw * SMOKE_EMA_ALPHA;
  return (int)(smokeFiltered + 0.5f);
}

/**
 * Seri porttan gelen komutları işler.
 * Desteklenen komutlar:
 *   THRESHOLD:<N>  — smokeThresholdLocal değerini N olarak günceller.
 *                    Bridge tarafından backend ThresholdConfig ile senkronize edilir.
 *
 * ÖNEMLİ: Döngü sınırlıdır. RX hattında parazit olduğunda
 * `while (Serial.available())` sonsuza kadar dönebilir ve ana döngüyü
 * kilitler (cihaz "ölü" görünür). Bu yüzden en fazla 64 karakter
 * okunur ve tampon 48 karakterle sınırlanır.
 */
void processSerialCommand(const char *cmd);   // ileri bildirim

void pollSerialCommands() {
  int processed = 0;
  while (Serial.available() > 0 && processed < SERIAL_MAX_CHARS_PER_POLL) {
    char c = (char)Serial.read();
    processed++;
    if (c == '\n' || c == '\r') {
      if (serialCmdLen > 0) {
        serialCmdBuf[serialCmdLen] = '\0';
        processSerialCommand(serialCmdBuf);
        serialCmdLen = 0;
      }
    } else if (serialCmdLen < SERIAL_CMD_MAX_LEN) {
      serialCmdBuf[serialCmdLen++] = c;
    } else {
      serialCmdLen = 0;   // taşma: bozuk satırı at
    }
  }
}

void processSerialCommand(const char *cmd) {
  while (*cmd == ' ' || *cmd == '\t') cmd++;

  if (strncmp(cmd, "THRESHOLD:", 10) == 0) {
    const char *valStr = cmd + 10;
    int newVal = atoi(valStr);
    if (newVal > 0 && newVal <= 4095) {
      smokeThresholdLocal = newVal;
      Serial.printf("[CONFIG] smokeThresholdLocal güncellendi: %d\n", smokeThresholdLocal);
      Serial.printf("THRESHOLD_ACK:%d\n", smokeThresholdLocal);
    } else {
      Serial.printf("[CONFIG] Geçersiz THRESHOLD değeri: %s\n", valStr);
    }
  }
}

void setup() {
  Serial.begin(115200);
  delay(300);                    // seri port otursun (USB-C takılıyken)
  printResetDiagnostics();       // önceki resetin nedeni + en düşük VBAT

  // Active-LOW yük: önce HIGH seviyesini yaz, sonra OUTPUT yap.
  // Böylece boot sırasında LED/buzzer kazara sürülmez.
  pinMode(ALARM_PIN, INPUT_PULLUP);
  digitalWrite(ALARM_PIN, HIGH);
  pinMode(ALARM_PIN, OUTPUT);
  digitalWrite(ALARM_PIN, HIGH);

  analogSetAttenuation(ADC_11db);   // 0..~3.1 V ölçüm aralığı
  pinMode(MQ2_ANALOG_PIN, INPUT);
  pinMode(BATTERY_ADC_PIN, INPUT);

  delay(1000);
  Serial.printf("\n🌲 ASSET 2.0 Node #%d Başlatılıyor...\n", NODE_DEVICE_ID);
  Serial.printf("[CONFIG] Başlangıç smokeThresholdLocal: %d (bridge senkronizasyonu bekleniyor)\n", smokeThresholdLocal);
  Serial.printf("[DONANIM] D1=%d active-LOW · MOSFET yok · LED+buzzer 3.3V'tan\n", ALARM_PIN);

  // Açılışta bir kez LED + buzzer kendini sınama (active-LOW: LOW = açık)
  // Yalnızca setup() içinde çalışır; alarmOn durumunu değiştirmez.
  float mvBeforeTest = readBatteryMv();
  Serial.printf("[PWR] Boot testi oncesi VBAT: %.2f V (%.0f mV)\n", mvBeforeTest / 1000.0f, mvBeforeTest);
  Serial.println("[TEST] Açılış LED + buzzer testi...");
  for (int i = 0; i < 2; i++) {
    digitalWrite(ALARM_PIN, LOW);
    delay(120);
    digitalWrite(ALARM_PIN, HIGH);
    delay(120);
  }
  float mvAfterTest = readBatteryMv();
  Serial.printf("[PWR] Boot testi sonrasi VBAT: %.2f V (%.0f mV, dusme: %.0f mV)\n",
                mvAfterTest / 1000.0f, mvAfterTest, mvBeforeTest - mvAfterTest);

  dht.begin();

  // Kalıcı NVS monoton boot sayacını artır
  bootCounter = incrementPersistentBootCounter();
  Serial.printf("[SEC] NVS bootCounter=%u | Schema v3 (24B, 80-bit HMAC)\n", bootCounter);

  // BLE Başlat
  char deviceName[32];
  snprintf(deviceName, sizeof(deviceName), "ASSET-NODE-%d", NODE_DEVICE_ID);
  BLEDevice::init(deviceName);

  pAdvertising = BLEDevice::getAdvertising();
  pAdvertising->setScanResponse(false);
  pAdvertising->setMinPreferred(0x06); // Düşük güç / hızlı reklam
  pAdvertising->setMaxPreferred(0x12);
  pAdvertising->start(); // BLE reklamını setup içinde bir kez başlat (döngüde sürekli aç/kapa yapılmaz)

  Serial.println("✅ BLE Advertising Hazır. 1 saniyede bir veri güncellenecek (alarm geçişinde anında).");
}

void updateSmokeAndAlarm() {
  latestRawA0 = readSmokeRaw();
  latestSmokeComp = constrain(latestRawA0 * 2, 0, 4095);

  int offThreshold = smokeThresholdLocal * (100 - ALARM_HYST_PCT) / 100;
  bool want = alarmOn ? (latestSmokeComp > offThreshold)
                      : (latestSmokeComp > smokeThresholdLocal);
  if (want != alarmOn && (millis() - lastAlarmChange) >= ALARM_MIN_DWELL_MS) {
    if (setAlarm(want)) immediateTxPending = true; // eşik geçişi: imzalı paketi hemen gönder
  }
}

void loop() {
  static bool initialized = false;
  uint32_t now = millis();

  // ── Seri Port Komut Okuma (her çevrimde anında tepki) ──
  pollSerialCommands();

  // ── Hızlı MQ-2 Örnekleme ve Lokal Alarm (500 ms periyot) ──
  if (!initialized || (now - lastSmokeSampleMs) >= SMOKE_SAMPLE_INTERVAL_MS) {
    lastSmokeSampleMs = now;
    updateSmokeAndAlarm();
  }

  // ── BLE & Seri Port Telemetri Yayını (1 s periyot; alarm geçişinde anında) ──
  bool beaconDue = !initialized || (now - lastBeaconMs) >= BLE_BEACON_INTERVAL_MS;
  if (!beaconDue && !immediateTxPending) {
    delay(20);
    return;
  }
  immediateTxPending = false;
  initialized = true;
  lastBeaconMs = now;

  // ── Periyodik güç teşhisi (10 s'de bir) ──
  static uint32_t lastPwrReportMs = 0;
  if (now - lastPwrReportMs >= 10000) {
    lastPwrReportMs = now;
    float vbat = readBatteryMv();
    Serial.printf("[PWR] VBAT=%.2f V (%u mV) | A1=%.2f V | bu oturumun en dusugu=%u mV | boot=#%u\n",
                  vbat / 1000.0f, (unsigned)(vbat + 0.5f),
                  lastBatPinMv / 1000.0f, (unsigned)diagMinMv, bootCounter);
  }

  if (packetSeqNo >= MAX_SEQ_24BIT) {
    bootCounter = incrementPersistentBootCounter();
    packetSeqNo = 1;
  } else {
    packetSeqNo++;
  }

  float temp = dht.readTemperature();
  float hum = dht.readHumidity();

  // DHT11 bit hatası verebiliyor: kanal bazlı geçerlilik ve adım sınırlaması
  if (!isnan(temp) && temp > -10.0f && temp < 60.0f) {
    if (!tempValid) {
      lastTemp = temp;
      tempValid = true;
    } else {
      if (temp > lastTemp + DHT_MAX_TEMP_STEP)      temp = lastTemp + DHT_MAX_TEMP_STEP;
      else if (temp < lastTemp - DHT_MAX_TEMP_STEP) temp = lastTemp - DHT_MAX_TEMP_STEP;
      lastTemp = temp;
    }
  }
  if (!isnan(hum) && hum >= 0.0f && hum <= 100.0f) {
    if (!humValid) {
      lastHum = hum;
      humValid = true;
    } else {
      if (hum > lastHum + DHT_MAX_HUM_STEP)      hum = lastHum + DHT_MAX_HUM_STEP;
      else if (hum < lastHum - DHT_MAX_HUM_STEP) hum = lastHum - DHT_MAX_HUM_STEP;
      lastHum = hum;
    }
  }
  temp = lastTemp;
  hum  = lastHum;

  // Negatif sıcaklıklar int16_t ile taşınır; DHT henüz geçerli okuma vermediyse sentinel gönderilir.
  float clampedTemp = constrain(temp, -40.0f, 100.0f);
  int16_t encodedTemp = tempValid ? (int16_t)roundf(clampedTemp * 10.0f) : INVALID_TEMP_X10;
  uint8_t encodedHum  = humValid ? (uint8_t)constrain((int)hum, 0, 100) : INVALID_HUM_PCT;

  uint8_t batPct = readBatteryPct();
  uint8_t batNibble = (uint8_t)constrain((batPct * 15 + 50) / 100, 0, 15);
  uint16_t smokeVal = (uint16_t)constrain(latestSmokeComp, 0, 4095);

  AssetPacketV3 packet;
  packet.schema_version = BLE_SCHEMA_V3;
  packet.device_id = NODE_DEVICE_ID;
  packet.temp_c_x10 = encodedTemp;
  packet.humidity_pct = encodedHum;
  packet.smoke_and_bat = (smokeVal & 0x0FFF) | ((uint16_t)batNibble << 12);
  packet.boot_counter = bootCounter;
  packet.seq_no_le[0] = (uint8_t)(packetSeqNo & 0xFF);
  packet.seq_no_le[1] = (uint8_t)((packetSeqNo >> 8) & 0xFF);
  packet.seq_no_le[2] = (uint8_t)((packetSeqNo >> 16) & 0xFF);

  // 80-bit HMAC-SHA256 Auth Tag Hesapla (İlk 14 bayt)
  computeAuthTag((const uint8_t *)&packet, sizeof(AssetPacketV3) - BLE_AUTH_TAG_BYTES, NODE_PSK, packet.auth_tag, BLE_AUTH_TAG_BYTES);

  // Manufacturer Specific Data formatına paketle (0xFFFF Company ID + 24 bayt = 26 bayt; Adv PDU = 28 bayt <= 31 bayt)
  uint8_t mfgBytes[2 + sizeof(AssetPacketV3)];
  mfgBytes[0] = 0xFF;
  mfgBytes[1] = 0xFF;
  memcpy(mfgBytes + 2, &packet, sizeof(AssetPacketV3));

  BLEAdvertisementData advData;
  advData.setManufacturerData(std::string((const char *)mfgBytes, sizeof(mfgBytes)));

  // Reklam verisini güncelle (Radyo arka planda kesintisiz yayına devam eder)
  pAdvertising->setAdvertisementData(advData);

  char hexBuf[sizeof(AssetPacketV3) * 2 + 1];
  const uint8_t *pktBytes = (const uint8_t *)&packet;
  for (size_t i = 0; i < sizeof(AssetPacketV3); i++) {
    snprintf(hexBuf + i * 2, 3, "%02x", pktBytes[i]);
  }

  Serial.printf("[Boot #%u Seq #%u] A0 Ham: %d | Telafili Duman: %d | Sıcaklık: %.1f°C (%s) | Nem: %.0f%% (%s) | Eşik: %d | Alarm: %s\n",
                packet.boot_counter, packetSeqNo, latestRawA0, smokeVal, temp, tempValid ? "OK" : "YOK",
                hum, humValid ? "OK" : "YOK",
                smokeThresholdLocal, alarmOn ? "ACIK" : "kapali");
  // Seri port köprüsü (bridge) için doğrulanabilir v3 rawHex + JSON çıktısı:
  if (tempValid && humValid) {
    Serial.printf("{\"schemaVersion\":3,\"deviceId\":%d,\"tempC\":%.1f,\"humidityPct\":%d,\"smokeRaw\":%d,\"bootCounter\":%u,\"seqNo\":%u,\"batteryPct\":%d,\"rawHex\":\"%s\"}\n",
                  packet.device_id, clampedTemp, encodedHum, smokeVal, packet.boot_counter, packetSeqNo, batPct, hexBuf);
  } else {
    Serial.printf("{\"schemaVersion\":3,\"deviceId\":%d,\"tempC\":%s,\"humidityPct\":%s,\"smokeRaw\":%d,\"bootCounter\":%u,\"seqNo\":%u,\"batteryPct\":%d,\"rawHex\":\"%s\"}\n",
                  packet.device_id,
                  tempValid ? String(clampedTemp, 1).c_str() : "null",
                  humValid ? String((int)encodedHum).c_str() : "null",
                  smokeVal, packet.boot_counter, packetSeqNo, batPct, hexBuf);
  }
}
