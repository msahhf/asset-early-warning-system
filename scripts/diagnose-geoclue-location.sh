#!/usr/bin/env bash
# ASSET — CachyOS/GeoClue konum teşhisi (salt okunur).
# Sorun: GeoClue WiFi kaynağı BeaconDB'de yerel AP kaydı bulamayınca
# IP tabanlı şehir merkezi fallback'ine (ör. Pendik Köprüsü ±25 km) düşüyor.
# Bu betik hiçbir ayarı değiştirmez; nedeni kanıtlarıyla gösterir.
set -euo pipefail

echo "=== GeoClue ==="
pacman -Q geoclue 2>/dev/null || true
systemctl is-active geoclue 2>/dev/null || true
echo "--- geoclue.conf kaynakları ---"
awk '
  /^\[(ip|wifi|static-source|network-nmea|3g|cdma|modem-gps|compass)\]/ { sec=$0; print sec; next }
  /^\[/ { sec="" }
  sec != "" && /^(enable|method|url)=/ { print "  " $0 }
' /etc/geoclue/geoclue.conf 2>/dev/null || true
echo "--- /etc/geolocation ---"
if [ -f /etc/geolocation ]; then cat /etc/geolocation; else echo "(yok — sabit kaynak devrede değil)"; fi

echo
echo "=== Şu anki GeoClue yanıtı (12 sn) ==="
timeout 12 /usr/lib/geoclue-2.0/demos/where-am-i 2>&1 | sed -n '1,18p' || true

echo
echo "=== WiFi Erişim Noktaları ==="
if command -v nmcli >/dev/null 2>&1; then
  nmcli -e no -t -f BSSID,SSID,SIGNAL dev wifi list --rescan yes 2>/dev/null | head -12 || true
else
  echo "nmcli bulunamadı"
fi

echo
echo "=== BeaconDB testi (yerel AP listesiyle) ==="
if command -v python3 >/dev/null 2>&1 && command -v nmcli >/dev/null 2>&1; then
  python3 - <<'PY'
import json, subprocess, urllib.request, urllib.error
try:
    out = subprocess.check_output(['nmcli','-e','no','-t','-f','BSSID,SIGNAL','dev','wifi','list','--rescan','yes'], text=True, timeout=15)
except Exception as e:
    print("AP taraması başarısız:", e); raise SystemExit
aps=[]
for line in out.splitlines():
    p=line.split(':')
    if len(p)==7:
        b=':'.join(p[:6]); s=int(p[6])
        aps.append({'macAddress':b,'signalStrength':max(-100,min(-20,int(s/2-100)))})
print(f"AP sayısı: {len(aps)}")
if not aps: raise SystemExit
body=json.dumps({'considerIp':False,'wifiAccessPoints':aps[:10]}).encode()
for name,url in [
  ('BeaconDB','https://api.beacondb.net/v1/geolocate'),
  ('Positon','https://api.positon.xyz/v1/geolocate?key=56aba903-ae67-4f26-919b-15288b44bda9'),
]:
    req=urllib.request.Request(url, data=body, headers={'Content-Type':'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            j=json.load(r)
            loc=j.get('location') or {}
            print(f"{name}: HTTP {r.status} -> {loc.get('lat')}, {loc.get('lng')} ±{j.get('accuracy')} m")
    except urllib.error.HTTPError as e:
        print(f"{name}: HTTP {e.code} -> {e.read().decode()[:160]}")
    except Exception as e:
        print(f"{name}: hata -> {e}")
PY
else
  echo "python3/nmcli yok; test atlandı"
fi

echo
echo "Yorum: GeoClue 'ipf fallback' diyorsa WiFi kaynağı bu AP'ler için konum bulamıyor;"
echo "sistem IP tabanlı şehir merkezini kullanıyor. Sabit koordinat dosyası yazılmadı."
