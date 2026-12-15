# Node v3 — sade (içi boş) kutu + kapak

İki düğüm (Node #1 ve Node #2) için aynı kutu iki kez basılır.
Amaç: **içi tamamen boş** bir taban ve onun üstüne sıkı geçen bir kapak.
İçeride ayak, tutucu, vida kulesi, kablo kanalı, WAGO yuvası **yoktur**; elektronik parçaları kullanıcı kendi yapıştırır.

Tasarım `node-v1/` sürümünün sadeleştirilmiş ve büyütülmüş hâlidir; `node-v1/` tarihsel referans olarak kalır.

## Dosyalar

| Dosya | Açıklama |
|---|---|
| `node_v3_kutu.scad` | OpenSCAD kaynak dosya (`part = "base" \| "lid" \| "assembly" \| "exploded"`) |
| `node_v3_base.stl` | Taban — doğrudan baskıya hazır |
| `node_v3_lid.stl` | Kapak — doğrudan baskıya hazır |
| `renders/` | Önizleme görselleri (OpenSCAD) |

## Ölçüler (tam sayı mm)

| Ölçü | Değer |
|---|---|
| Dış ölçüler (L × G × Y) | **240 × 152 × 70** |
| İç hacim | 234 × 146 × 64 |
| Duvar / taban / kapak kalınlığı | 3 / 3 / 3 |
| Dış köşe yarıçapı | 6 |
| Kapak eteği | 8 mm yüksek, 2,5 mm kalın; yan başına 0,3 mm boşluk |
| Taban yüksekliği | 67 (STL z: 0…67) |
| Kapak yüksekliği | 11 (etek dâhil; STL z: 59…70) |

> Eski `node-v1` kutusu 215,8 × 128,8 × 49,8 mm idi. Yeni kutu her eksende **2–3 cm daha geniş** ve içi boş olduğu için yerleşim çok rahat.
> **Uyarı:** 240 mm uzunluk, 220 mm yataklı yazıcılarda tek parça sığmaz; daha geniş yatak veya karpayılarım (parçalı baskı) gerekir. Yazıcı yatağı 220 mm ise `outer_x` değerini 214 yapıp kutu içini 208 mm'ye düşürmek yeterlidir (yine de 165 mm breadboard sığar).

## Açıklıklar — yalnızca bunlar

Kapak üzerindeki merkez koordinatları (mm, kapağın sol-ön köşesinden):

| Öğe | Merkez (x, y) | Açıklık |
|---|---|---|
| MQ-2 | (52, 76) | Ø26 delik + 4 yönde 11 × 2,8 kanal (±15, ±12) |
| DHT11 | (100, 76) | 5 paralel kanal 13 × 2,4, aralık 5 mm (x = 90…110) |
| LED | (152, 76) | Ø6,2 |
| Buzzer | (198, 76) | 3×3 ızgara, Ø2,2, aralık 4 mm (x, y = 194…202) |

Taban yan duvarları:

| Öğe | Konum | Açıklık |
|---|---|---|
| MQ-2 yan havalandırma | İki uzun duvarda (y = 0 ve y = 152), x merkezleri 40, 46, 52, 58, 64, z = 18…40 | 5 dikey yarık, 3 × 22 |

**Kapak yönü:** Kapak 180° döndürülerek de takılabilir; MQ-2 deliği tabandaki yan yarıklarla **aynı uçta** kalacak şekilde takılmalıdır. LED tarafı bu yön için kılavuzdur.

USB erişimi için duvarda açıklık **yoktur**; karta USB takmak gerekirse kapak açılır (sıkı geçme, vidasız). AA pili kullanıldığında sürekli USB ihtiyacı olmaz.

## Baskı ayarları

- Malzeme: MQ-2 ısıtıcısı çevresinde **PETG** tercih edilir; PLA kullanılacaksa sensör başlığı plastiğe değmemeli.
- Nozzle 0,4 mm, katman 0,20 mm, 3 çevre, 4–5 üst/alt, %15–20 gyroid dolgu.
- **Taban:** dış taban yüzeyi yatağa, içi yukarı bakacak şekilde. Destek gerekmez.
- **Kapak:** ters çevirip dış yüzeyi yatağa koyun (etek yukarı baksın). Destek gerekmez.
- Yapışma: skirt kullanın.
- Sıkı geçme çok sıkı/çok bol gelirse `lid_gap` değerini 0,2 ile 0,5 arasında değiştirip yeniden basın.

## Montaj notları

1. İlk baskıda kapağı boş tabana takıp geçmeyi kontrol edin.
2. Parçaları doğrudan tabanın içine yapıştırın; delik koordinatları yukarıdaki tabloya göre hizalanır.
3. MQ-2 başlığı kapak deliğinin altında ve yan yarıkların hizasında olmalı; sıcak metal başlık plastiğe değmemeli.
4. DHT11 kanallarının altına gelecek şekilde, MQ-2'den uzak bir noktaya yapıştırılır.
5. LED deliğin altına, buzzer ızgaranın altına gelecek şekilde sabitlenir.
6. 4×AA pil yuvası kalan boşluğa (ör. sağ yarıya) çift taraflı bant/sıcak silikonla sabitlenir; kablolar kapak kenarında ezilmemeli.

## Doğrulama

Her iki STL de Trimesh ile kontrol edildi: tek gövde, su sızdırmaz (watertight), sıfır taban düzleminde.

| Mesh | Sınır kutusu (mm) | Hacim |
|---|---|---|
| `node_v3_base.stl` | 240 × 152 × 67 | ≈ 254 cm³ |
| `node_v3_lid.stl` | 240 × 152 × 11 | ≈ 122 cm³ |

Yeniden üretmek için:

```bash
openscad -o node_v3_base.stl -D 'part="base"' node_v3_kutu.scad
openscad -o node_v3_lid.stl  -D 'part="lid"'  node_v3_kutu.scad
```
