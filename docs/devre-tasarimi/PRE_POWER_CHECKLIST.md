# PRE-POWER CHECKLIST — İlk Güç Vermeden Önce

Bu listeyi **sırayla** uygulayın. Her maddeyi işaretleyin; emin olmadığınız maddeyi atlamayın.

> Hazırlık: multimetre (continuity + DC voltaj), USB kablo, gözle kontrol için iyi ışık.

---

## A. Güç vermeden önce — görsel kontrol

- [ ] **1.** MQ-2 modülünün **VCC** bacağı üst rayın **+ (5 V)** tarafında. (Modül ters takılmışsa ısıtıcı ve LM393 yanar.)
- [ ] **2.** DHT11'in **VCC** bacağı alt rayın **+ (3.3 V)** tarafında, **GND** bacağı **−** tarafında.
- [ ] **3.** LED'in **uzun bacağı (anot)** R3 tarafında, **kısa bacağı (katot)** D1 tarafında.
- [ ] **4.** Buzzer'ın **(+)** işaretli bacağı 3.3 V rayında, **(−)** bacağı D1 hattında.
- [ ] **5.** Elektrolitik kondansatör yok; varsa **kutupları** doğru (varsa C2 100 µF: + 5 V'a).
- [ ] **6.** 5 V ve 3.3 V rayları **birbirine temas etmiyor**.
- [ ] **7.** Hiçbir çıplak tel yanındaki tele değmiyor; teller board'a tam oturmuş.
- [ ] **8.** Deneyap Kart breadboard'a **takılmamış**, yanda duruyor (pin kısadevresi riski yok).

---

## B. Güç vermeden önce — multimetre (kart bağlı değilken)

Kartın 5V/3.3V çıkışlarını **henüz bağlamayın**. Sadece board'u ölçün.

- [ ] **9.** `5V rayı ↔ GND`: **kısa devre yok** (continuity ötmüyor, direnç > 100 Ω).
- [ ] **10.** `3.3V rayı ↔ GND`: **kısa devre yok**.
- [ ] **11.** `5V rayı ↔ 3.3V rayı`: **kısa devre yok**.
- [ ] **12.** `A0 hattı ↔ GND`: ~**5 kΩ** civarı (R1+R2). 0 Ω ise R2 yanlış yerde.
- [ ] **13.** `A0 hattı ↔ 5V rayı`: ~**10 kΩ** (R1). 0 Ω ise R1 yanlış yerde.
- [ ] **14.** `DHT DATA ↔ 3.3V rayı`: ~**10 kΩ** (R4). Sonsuz ise pull-up bağlı değil.
- [ ] **15.** `D1 ↔ 3.3V rayı`: LED yönünde ~**330 Ω + LED**, ters yönde yüksek. **0 Ω ise kısa devre var.**

> 12–15 maddeleri modül takılıyken farklı okunabilir (modül içindeki dirençler paralel girer). Önemli olan **0 Ω / kısa devre olmaması**.

---

## C. İlk güç verme — kart tek başına

- [ ] **16.** USB kablosunu takın (**USB-A → USB-C**; C→C ile VBUS gelmezse A→C'ye geçin).
- [ ] **17.** Kart üzerindeki güç LED'i yanıyor.
- [ ] **18.** Isınma, koku, kararma yok. (Varsa **hemen** USB'yi çekin.)
- [ ] **19.** Kart 3.3V ve 5V pinlerinde multimetre ile ölçün:
  - 3.3V pini: **3.25–3.35 V**
  - 5V pini: **4.85–5.15 V**
- [ ] **20.** Seri port 115200'de açılıyor; açılış loglarında `[DONANIM]` ve `[CONFIG]` satırları görünüyor.

> **5 V pini hakkında:** Bu pin USB VBUS değil, kartın **boost regülatör çıkışıdır** (5 V / ~0.5 A). MQ-2 ısıtıcısının 161 mA'i bu regülatörden geçer. Regülatör ısınıyorsa (parmakla ılık-normal, sıcak-anormal) harici 5 V besleme düşünün.

---

## C2. Li-Po pil + KCD1-B1 + MCP73831 (4×AA YOK)

> Ayrıntı: [`GUC_KAYNAGI_LIPO.md`](GUC_KAYNAGI_LIPO.md). **6 V hiçbir pine doğrudan bağlanmaz.**
> Sistem: 3× Micron 103450 2000 mAh Li-Po, 4× JST-PH 2.0, 4× KCD1-B1.

- [ ] **C2.1.** Li-Po fişi polaritesi: kırmızı = **+**, siyah = **−**. Kart kapalıyken multimetreyle doğrulayın; JST-PH Pin 1 = VBAT (+), Pin 2 = GND (−).
- [ ] **C2.2.** Anahtar bağlantısı: pil **kırmızı (+)** → **KCD1-B1** → **JST-PH Pin 1 (VBAT)**; **siyah (−)** doğrudan **Pin 2 (GND)**.
- [ ] **C2.3.** Pil gerilimi (yüksüz): **3.7–4.2 V**; 3.4 V altındaysa önce şarj edin. 4.25 V üzeriyse kullanmayın.
- [ ] **C2.4.** Pil bölücüsü: VBAT (anahtar sonrası) → **100 kΩ** → **A1 (GPIO5)** → **100 kΩ** → GND; A1–GND arası **100 nF**. Kart kapalıyken A1–GND arası ~**50 kΩ** (100k ∥ 100k) okunur.
- [ ] **C2.5.** USB-C + anahtar **ON**: kart açılır, MCP73831 pil şarj eder. Anahtar **OFF**: pil ayrılır; USB-C kartı yine besler, şarj etmez.
- [ ] **C2.6.** Seri çıktıda `batteryPct` makul ve değişken olmalı. Multimetreyle VBAT'ı ölçüp firmware değeriyle karşılaştırın (şarj sırasında değil).
- [ ] **C2.7.** **Yapmayın:** pil uçlarını **5V/GND** veya **3V3/GND** pinlerine takmayın. 5V pini boost **çıkışı**, 3V3 pini buck **çıkışı**dır; 6 V doğrudan ESP32-S3'e girer ve kartı yakar.

## D. Sensörleri devreye alma

- [ ] **21.** USB'yi çekin. Kart bağlantılarını takın: 5V, GND, 3.3V, GND, A0, D4, D1, A1 (pil bölücü).
- [ ] **22.** Tekrar A–B kontrollerini yapın (kısa devre yok).
- [ ] **23.** USB'yi takın.
- [ ] **24.** **MQ-2 ısındı mı?** Modülün arkası 1–2 dakikada ılık olur. Soğuksa VCC 5 V'ta değil.
- [ ] **25.** Seri çıktıda `smokeRaw` **0 değil**, **4095 de değil** (temiz havada 1800–2600 tipik).
- [ ] **26.** Seri çıktıda sıcaklık/nem **makul** (oda: 18–28 °C, %30–70). `nan` yok.
- [ ] **27.** **Alarm kapalı** (D1 = HIGH): LED sönük, buzzer sessiz.
- [ ] **28.** Çakmak gazı testi: 2–3 saniye gaz tutun → LED yanmalı, buzzer çalmalı. Gaz çekilince ~10–30 s içinde sönmeli.
- [ ] **29.** Alarm çalarken D1 akımını ölçün: **≤ 20 mA**. Aşarsa buzzer'ı transistörle sürün.
- [ ] **30.** 10 dakika kesintisiz çalıştırın; kart/regülatör aşırı ısınmıyor, reset atmıyor.

---

## E. Kalibrasyon

- [ ] **31.** 30+ dakika ısınma sonrası `baseline` değerini not edin: `__________`
- [ ] **32.** Gaz tepesi `peak`: `__________`
- [ ] **33.** Eşik: `baseline + 0.35 × (peak − baseline)` = `__________`
- [ ] **34.** `THRESHOLD:<değer>` gönderin, `THRESHOLD_ACK:<değer>` aldınız.
- [ ] **35.** Backend `ThresholdConfig.smokeThreshold` aynı değere çekildi.
- [ ] **36.** Pil: anahtar ON, USB çekili; `batteryPct` multimetreyle VBAT/2 karşılaştırmasıyla tutarlı. Anahtar OFF + USB: `batteryPct` ≈ 0 (beklenen).

---

## Kırmızı bayraklar — hemen gücü kesin

| Belirti | Anlamı |
|---------|--------|
| Kart/regülatör çok sıcak, koku | Kısa devre veya ters polarite |
| `smokeRaw` sabit 0 | AOUT hattı kopuk |
| `smokeRaw` sabit 4095 | Bölücü yok / AOUT doğrudan A0'da |
| LED sürekli yanıyor | D1 hattı GND'ye kısa devre |
| Kart sürekli reset | 5 V rayı çöküyor (MQ-2 ısıtıcı + USB portu yetersiz) |
| Buzzer sürekli ötüyor | D1 LOW'da kalmış / firmware alarm durumunda |