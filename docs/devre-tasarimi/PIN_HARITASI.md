# Pin Haritası — Doğrulanmış

**Tek doğruluk kaynağı:** `~/.arduino15/packages/deneyap/hardware/esp32/2.0.1/variants/deneyapkart1Av2/pins_arduino.h`

## Firmware'in kullandığı pinler

| Firmware sabiti | Kart etiketi | GPIO | Çevre birimi | Bağlı bileşen |
|-----------------|--------------|------|--------------|----------------|
| `MQ2_ANALOG_PIN` | `A0` | **GPIO4** | ADC1_CH3 | Bölücü orta noktası (MQ-2 AOUT / 2) |
| `DHT_PIN` | `D4` | **GPIO42** | (MTMS / JTAG) | DHT11 DATA |
| `ALARM_PIN` | `D1` | **GPIO2** | GPIO çıkış, active-LOW | LED katodu + buzzer (−) |
| `BATTERY_ADC_PIN` | `A1` | **GPIO5** | ADC1_CH4 | Pil bölücü orta noktası (100k/100k) |

Bu üç tanım `iot/asset_node_ble/asset_node_ble.ino` satır 39–42'de. Değiştirilmedi.

## Kartın diğer pinleri (referans)

| Etiket | GPIO | Etiket | GPIO |
|--------|------|--------|------|
| A1 | GPIO5 | D6 | GPIO43 (TX) |
| A2 | GPIO6 | D7 | GPIO44 (RX) |
| A3 | GPIO7 | D8 | GPIO15 |
| A8 / BAT | GPIO9 | — | — |
| A4 | GPIO8 | D9 | GPIO48 |
| A5 | GPIO16 | D10 | GPIO1 |
| SDA | GPIO47 | D2 | GPIO3 |
| SCL | GPIO21 | D3 | GPIO10 |
| A0 | GPIO4 | D4 | GPIO42 |
| — | — | D1 | GPIO2 |
| — | — | D0 | GPIO41 |
| — | — | D5 | GPIO40 |

## Düzeltilen hata

`docs/ASSET_2.0_PINOUT.md` **"D1 = GPIO22"** yazıyor. Bu yanlış:

- ESP32-S3'te **GPIO22 fiziksel olarak yoktur** (GPIO21'den sonra GPIO26'ya atlar).
- GPIO22 yalnızca **eski klasik Deneyap Kart 1A** (ESP32-D0WD) üzerinde D1'dir.
- 1A v2'de D1 → **GPIO2**. (`pins_arduino.h:58`)

> Kod D1 sembolünü kullandığı için firmware bundan etkilenmez; sadece doküman yanıltıcı.

## Dikkat edilmesi gerekenler

- **D1 = GPIO2 strapping pini değildir**, boot sırasında sorun çıkarmaz.
- **D4 = GPIO42 = MTMS (JTAG)**. Serial/JTAG ile hata ayıklama yapılacaksa DHT11 bu pini meşgul eder. Normal çalışmada sorun yok.
- **D4 ayrıca resmî Deneyap dokümanında `SS` (SPI CS) olarak listeleniyor.** SPI ekran/SD kart eklenirse çakışır.
- **A0 → ADC1_CH3**: Wi-Fi açıkken bile ADC2'nin aksine sorunsuz okunur (doğru seçim).
- **A5 = GPIO16 (ADC2)**; eski nottaki "A5 = GPIO9 (BAT)" yanlıştı. **BAT = A8 = GPIO9 (ADC1_CH8)**'dir.
- Bu projede pil ölçümü için **A1 = GPIO5 (ADC1_CH4)** kullanılır; harici 100k/100k bölücü (4.2 V → 2.1 V) ve 100 nF ile. BAT/A8 kartın kendi pil ölçüm pinidir; bu projede kullanılmıyor.
- A0 = GPIO4 ADC1_CH3 (MQ-2) ve A1 = GPIO5 ADC1_CH4 (pil) ikisi de ADC1'dedir; Wi-Fi ile çakışmaz.