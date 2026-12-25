# Pil Envanteri ve Ölçüm Notları — ASSET 2.1

**Tarih:** 24.12.2026  
**Kaynak:** Atölye ölçümleri / kullanıcı bildirimleri

## Piller

| # | Pil | Etiket / kod | Konnektör | Ölçüm | Durum / not |
|---|-----|--------------|-----------|--------|-------------|
| 1 | Micron 103450 3.7 V 2000 mAh 7.4 Wh | `a512` | Konnektörlü | **3.87 V** (multimetre, boşta) | Yeni bulunan yedek; iyi görünüyor, yükte test edilmeli. |
| 2 | Micron 103450 3.7 V 2000 mAh 7.4 Wh (ilk/orijinal) | — | Konnektörlü | Yükte **2.7–2.9 V**; şarjda konnektör **4.0 V** | Derin deşarj; kartı resetliyor (BROWNOUT). Şu an şarjda, kart LED'i yanıyor. Şarj sonrası boşta 4.15–4.20 V ve yükte 3V3 testi yapılmalı; düşük kalırsa kullanılmamalı. |
| 3 | RC Li-Po 1S 3.7 V 180 mAh 5C | — | Konnektörlü | **3.87 V** | Çok küçük kapasite (~20–35 dk çalışma). **Kart üstünde şarj etme** (500 mA ≈ 2.8C); sadece kısa test. |
| 4 | Power Extra PX 103450 3.7 V 1800 mAh | `PX 103450` | Konnektörlü | **3.46 V** | Boş/az dolu. Kart üstünde ~3–3.5 saatte tam şarj; orijinal 2000 mAh pilin alternatifi, yükte test edilmeli. |

## Notlar

- Pil ölçümü: multimetre **DC 20 V** kademesi. Yük altında (kart çalışırken) **3V3–GND = 3.30–3.35 V** iyidir; **2.97–3.05 V** zayıf hücre veya hat direnci belirtisidir.
- Şarj sırasında konnektörde **4.0–4.2 V** görülmesi normaldir (MCP73831 şarj gerilimi). Gerçek durum için USB çekilip 5–10 dk dinlendirildikten sonra **boşta** ölçülmeli; şarjda `batteryPct` yanıltıcıdır.
- **R5 (100 kΩ)** üst ucu anahtar sonrası / **JST-PH Pin 1 (VBAT)** noktasına bağlanmalı. Şu an pil tarafında kaldığı için direkt konnektörlü pilde `batteryPct = 0` görünüyor.
- **Switch korunacaksa:** pilin konnektörü kesilmeden **JST-PH 2.0 erkek başlıklı adaptör kablosu** + **KCD1-B1 anahtar** (+ hattına seri) kullanılmalı; R5 adaptör sonrası JST Pin 1'e bağlanmalı (anahtar OFF → pil ayrı, ölçüm %0, şarj yok; ON → çalışma + şarj).
- Konnektör tipi/polarite her pilde doğrulanmalı: JST-PH 2.0 pin aralığı **2.0 mm**; kırmızı + → Pin 1 (VBAT), siyah − → Pin 2 (GND). Ters polarite kartı/MCP73831'i bozar.
- 180 mAh RC pil kart üstünde şarj edilmemeli; 1800/2000 mAh piller ~0.25C ile güvenle şarj edilir. Derin deşarjdaki pil şarj edilirken sıcaklık/şişme kontrol edilmeli; anormal durumda şarj kesilmeli.
