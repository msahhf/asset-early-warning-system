/**
 * ASSET 2.1 — Merkezi Hub Firmware (BLE Central Hub)
 * Donanım: Deneyap Kart 1A v2 (ESP32-S3 / ESP32)
 * İletişim: BLE Central (80-bit HMAC-SHA256 Schema v3) -> USB Seri Port (115200 Baud) -> PC Bridge
 */

#include <Arduino.h>
#include <BLEDevice.h>
#include <BLEUtils.h>
#include <BLEScan.h>
#include <BLEAdvertisedDevice.h>
#include <Preferences.h>
#include <mbedtls/md.h>
#include <freertos/FreeRTOS.h>
#include <freertos/queue.h>
#include <freertos/task.h>

#define SCAN_DURATION_SEC   5
#define SCAN_INTERVAL_MS    100
#define SCAN_WINDOW_MS      90
#define MAX_TRACKED_NODES   16
#define INVALID_TEMP_X10    0x7FFF
#define INVALID_HUM_PCT     0xFF
#define BLE_SCHEMA_V3       0x03
#define BLE_AUTH_TAG_BYTES  10

// Production derlemelerinde -DASSET_PRODUCTION_BUILD -DPROD_NODE_KEYS_DEFINED zorunludur.
#if defined(ASSET_PRODUCTION_BUILD) && !defined(PROD_NODE_KEYS_DEFINED)
#error "ASSET_PRODUCTION_BUILD requires production PSK keys (-DPROD_NODE_KEYS_DEFINED)!"
#endif

// Düğüm başına paylaşımlı gizli anahtarlar (backend/src/config/nodeKeys.js ile eşleşir)
static const char *NODE_KEYS[MAX_TRACKED_NODES] = {
  nullptr,                              // 0 (geçersiz)
  "a7f3c91e4b2d8056f1a2c3d4e5f60718",   // Node 1
  "b8e4d02f5c3e916702b3d4e5f6071829",   // Node 2
  "c9f5e1306d4fa27813c4e5f60718293a",   // Node 3
  "da06f2417e50b38924d5e6f708192a4b",   // Node 4
  "eb1703528f61c49a35e6f708192a3b5c",   // Node 5
  nullptr
};

// 24 Baytlık Kimlik Doğrulamalı Paketlenmiş Struct (Schema v3, 80-bit HMAC)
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

// 80-bit HMAC-SHA256 Hesaplayıcı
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

bool constantTimeEqual(const uint8_t *a, const uint8_t *b, size_t len) {
  uint8_t diff = 0;
  for (size_t i = 0; i < len; i++) {
    diff |= (uint8_t)(a[i] ^ b[i]);
  }
  return diff == 0;
}

BLEScan* pBLEScan;
Preferences hubPrefs;
struct SerialLineMsg { char line[320]; };
static QueueHandle_t serialQueue = nullptr;
static uint32_t lastBoot[MAX_TRACKED_NODES] = {0};
static uint32_t lastSeq[MAX_TRACKED_NODES] = {0};
static volatile bool dirtyBoot[MAX_TRACKED_NODES] = {false};

class MyAdvertisedDeviceCallbacks: public BLEAdvertisedDeviceCallbacks {
  void onResult(BLEAdvertisedDevice advertisedDevice) {
    if (!advertisedDevice.haveManufacturerData()) return;

    std::string mfg = advertisedDevice.getManufacturerData();
    // Tam uzunluk denetimi: 2 bayt Company ID (0xFFFF) + 24 bayt AssetPacketV3 = 26 bayt
    if (mfg.length() != 2 + sizeof(AssetPacketV3)) return;

    const uint8_t* raw = (const uint8_t*)mfg.data();
    if (raw[0] != 0xFF || raw[1] != 0xFF) return;

    const AssetPacketV3* packet = (const AssetPacketV3*)(raw + 2);
    if (packet->schema_version != BLE_SCHEMA_V3) return;
    if (packet->device_id == 0 || packet->device_id >= MAX_TRACKED_NODES) return;

    const char* psk = NODE_KEYS[packet->device_id];
    if (psk == nullptr) return;

    // 1. 80-bit Kriptografik HMAC-SHA256 doğrulaması (constant-time)
    uint8_t expectedTag[BLE_AUTH_TAG_BYTES];
    computeAuthTag((const uint8_t*)packet, sizeof(AssetPacketV3) - BLE_AUTH_TAG_BYTES, psk, expectedTag, BLE_AUTH_TAG_BYTES);
    if (!constantTimeEqual(expectedTag, packet->auth_tag, BLE_AUTH_TAG_BYTES)) {
      return;
    }

    // 2. Alanları çöz ve sıkı aralık doğrulaması yap
    uint16_t smokeRaw = packet->smoke_and_bat & 0x0FFF;
    uint8_t  batNibble = (packet->smoke_and_bat >> 12) & 0x0F;
    uint8_t  batteryPct = (uint8_t)((batNibble * 100 + 7) / 15);
    uint32_t seqNo = ((uint32_t)packet->seq_no_le[0]) |
                     ((uint32_t)packet->seq_no_le[1] << 8) |
                     ((uint32_t)packet->seq_no_le[2] << 16);

    if (packet->boot_counter == 0 || seqNo == 0) return;
    bool tempOk = (packet->temp_c_x10 == INVALID_TEMP_X10) ||
                  (packet->temp_c_x10 >= -500 && packet->temp_c_x10 <= 1500);
    bool humOk  = (packet->humidity_pct == INVALID_HUM_PCT) || (packet->humidity_pct <= 100);
    if (!tempOk || !humOk || smokeRaw > 4095 || batteryPct > 100) {
      return;
    }

    // 3. Kalıcı Monoton (boot_counter, seq_no) Replay & Reboot Koruması
    uint8_t id = packet->device_id;
    if (packet->boot_counter < lastBoot[id]) {
      return; // Eski oturum (ilk veya son paket fark etmeksizin reddedilir)
    }
    if (packet->boot_counter == lastBoot[id] && seqNo <= lastSeq[id]) {
      return; // Aynı oturumda tekrar / eski paket
    }
    if (packet->boot_counter > lastBoot[id]) {
      lastBoot[id] = packet->boot_counter;
      dirtyBoot[id] = true; // loop() içinde NVS'e kalıcı yazılır
    }
    lastSeq[id] = seqNo;

    // 4. Doğrulanmış paketi rawHex + JSON olarak Seri Porta bas
    char tempBuf[12];
    char humBuf[8];
    if (packet->temp_c_x10 != INVALID_TEMP_X10) snprintf(tempBuf, sizeof(tempBuf), "%.1f", packet->temp_c_x10 / 10.0f);
    else snprintf(tempBuf, sizeof(tempBuf), "null");
    if (packet->humidity_pct != INVALID_HUM_PCT) snprintf(humBuf, sizeof(humBuf), "%d", packet->humidity_pct);
    else snprintf(humBuf, sizeof(humBuf), "null");

    char hexBuf[sizeof(AssetPacketV3) * 2 + 1];
    const uint8_t *pktBytes = (const uint8_t *)packet;
    for (size_t i = 0; i < sizeof(AssetPacketV3); i++) {
      snprintf(hexBuf + i * 2, 3, "%02x", pktBytes[i]);
    }

    // BLE callback'leri serial TX'i bölmesin: satırı mutex içinde tek parça
    // gönder ve TX tamamlanmasını bekle (interleaved JSON -> bridge reject).
    char lineBuf[320];
    int lineLen = snprintf(lineBuf, sizeof(lineBuf),
                  "{\"schemaVersion\":3,\"deviceId\":%d,\"tempC\":%s,\"humidityPct\":%s,\"smokeRaw\":%d,\"bootCounter\":%u,\"seqNo\":%u,\"batteryPct\":%d,\"rssi\":%d,\"authOk\":true,\"rawHex\":\"%s\"}",
                  packet->device_id, tempBuf, humBuf, smokeRaw,
                  packet->boot_counter, seqNo, batteryPct,
                  advertisedDevice.getRSSI(), hexBuf);
    if (lineLen > 0 && lineLen < (int)sizeof(lineBuf)) {
      // Tek yazar kuyruğu: BLE callback'i asla doğrudan Serial'e yazmaz.
      // Böylece iki node aynı anda gelse bile JSON satırları karışmaz.
      if (serialQueue != nullptr) {
        SerialLineMsg msg;
        memcpy(msg.line, lineBuf, (size_t)lineLen + 1);
        xQueueSend(serialQueue, &msg, 0);
      }
    }
  }
};

static MyAdvertisedDeviceCallbacks advertisedDeviceCallbacks;

// Tek seri yazıcı task: kuyruktaki JSON satırlarını sırayla gönderir.
static void serialWriterTask(void *param) {
  (void)param;
  SerialLineMsg msg;
  for (;;) {
    if (xQueueReceive(serialQueue, &msg, portMAX_DELAY) == pdTRUE) {
      Serial.println(msg.line);
      Serial.flush();
    }
  }
}

void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println("\n🛰️ ASSET 2.1 Central Hub Dinleyici Başlatılıyor (Schema v3 · 80-bit HMAC)...");

  // Kalıcı NVS boot sayaçlarını yükle (Hub rebootunda eski oturum replay'ini engeller)
  hubPrefs.begin("asset_hub", false);
  for (uint8_t id = 1; id < MAX_TRACKED_NODES; id++) {
    char key[12];
    snprintf(key, sizeof(key), "b_%u", id);
    lastBoot[id] = hubPrefs.getUInt(key, 0);
  }

  serialQueue = xQueueCreate(32, sizeof(SerialLineMsg));
  if (serialQueue != nullptr) {
    xTaskCreate(serialWriterTask, "hubSerial", 4096, nullptr, 1, nullptr);
  }
  BLEDevice::init("ASSET-HUB-CENTRAL");
  pBLEScan = BLEDevice::getScan();
  pBLEScan->setAdvertisedDeviceCallbacks(&advertisedDeviceCallbacks, true);
  pBLEScan->setActiveScan(true);
  pBLEScan->setInterval(SCAN_INTERVAL_MS);
  pBLEScan->setWindow(SCAN_WINDOW_MS);

  Serial.println("✅ Eş zamanlı BLE v3 taraması aktif. Doğrulanmış paketler Seri Port'a iletilecek.");
}

void loop() {
  pBLEScan->start(SCAN_DURATION_SEC, false);
  pBLEScan->clearResults();

  // Yeni görülen bootCounter değerlerini güvenli bağlamda NVS'e kaydet
  for (uint8_t id = 1; id < MAX_TRACKED_NODES; id++) {
    if (dirtyBoot[id]) {
      dirtyBoot[id] = false;
      char key[12];
      snprintf(key, sizeof(key), "b_%u", id);
      hubPrefs.putUInt(key, lastBoot[id]);
    }
  }
}
