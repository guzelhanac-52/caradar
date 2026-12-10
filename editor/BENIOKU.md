# Caradar Harita Düzenleyici

Caradar'dan ayrı, iD benzeri web tabanlı harita düzenleyici. Caradar'ın dosyalarına dokunmaz; yalnız `harita/` klasörünü okur ve yazar.

Adres (GitHub Pages açıksa): `https://guzelhanac-52.github.io/caradar/editor/`

## İlk kurulum (her cihazda bir kez)
1. GitHub → Settings → Developer settings → Fine-grained tokens → **Generate new token**
   - Repository access: *Only select repositories* → `caradar`
   - Permissions → Repository → **Contents: Read and write**
2. Düzenleyicide sağdaki GitHub düğmesi → anahtarı yapıştır → *Kaydet ve yeniden yükle*.
Anahtar yalnız o cihazın tarayıcısında saklanır. Anahtarsız da harita görüntülenir ama kaydedilemez.

## Kullanım
- Yola tıkla → solda ad, tür, şerit, hız sınırı, genişlik, tek yön.
- Noktayı sürükle → kavşaktaki bağlı yollar birlikte gelir. Başka yolun üstüne bırak → bağlanır (Alt: bağlanmaz).
- Seçili yolun noktaları arasındaki üçgen ya da yola çift tıklama → yeni nokta.
- **Böl** (X): seçili noktada yolu ikiye ayırır. **Ayır** (D): kavşaktaki ortak noktayı koparır. **Birleştir** (C), **Ters çevir** (V), **Sil** (Del).
- Üst çubuk: **Yol çiz** (2), **Uyarı** (3), **Tabela** (4). Sağ tık / uzun bas: işlem menüsü.
- Arka plan: Esri / Bing uydu (internetten). *Arka plan kaydırma* yalnız görüntüyü kaydırır.
- **Kaydet**: yalnız değişen karolar tek commit olarak `harita/`ya yazılır. Kaydedilmemiş değişiklikler cihazda taslak olarak durur.

## Geliştirme
Derleme yok; düz HTML + JS modülleri. Yerelde denemek için depo kökünde `python3 -m http.server` çalıştır ve
`http://localhost:8000/editor/?yerel` aç (`?yerel`: harita aynı sunucudaki `harita/` klasöründen okunur, kaydedilmez).

İlk veri `araclar/osm_donustur.py` ile bir kez üretildi; tekrar çalıştırmak bütün düzenlemelerin üzerine yazar.
