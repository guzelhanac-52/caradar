# Caradar

OSM haritası üzerinde kendi radar, polis, kasis, çukur, viraj, okul, tehlike ve ortalama hız koridoru uyarıların.

## GitHub Pages ile telefona kurma
1. github.com → New repository → adı `caradar`, Public → Create.
2. "uploading an existing file" → bu klasörün İÇİNDEKİLERİ sürükle (index.html en üstte olmalı) → Commit changes.
3. Settings → Pages → Branch: `main`, klasör `/ (root)` → Save.
4. 1-2 dk sonra: `https://KULLANICIADIN.github.io/caradar/`
5. Telefonda aç → Android: menü → Uygulamayı yükle / iPhone: Paylaş → Ana Ekrana Ekle.
6. Caradar'ı aç → Sürüşe başla → konuma İzin ver.

Güncelleme: değişen dosyayı depoya yeniden yükle; uygulamayı iki kez kapatıp açınca yenisi gelir.
Uyarıların telefonda saklanır, depoya gitmez. Ara ara Uyarılarım → Dosya indir ile yedek al.
## Caradar haritası (Ankara)
Harita, harita editöründe (Caradar ME) düzenlenir ve doğrudan editörün deposundan (`guzelhanac-52/caradar-harita`, `harita/`) okunur.
Editörde **Kaydet**'e basınca Caradar 1 dakika içinde değişikliği alır (açıkken dakikada bir bakar; yalnız değişen dosyalar iner).
Kutunun içindeyken (Ankara) yol eşleme, uyarılar ve harita resmi (yakınlık 13 ve üstü; binalar 15 ve üstü) bu haritadan; telefonda saklanır, internetsiz de çalışır.
Kutunun dışında, uzaktan bakınca ya da harita okunamazsa eskisi gibi OSM.

Harita ve yol verisi © OpenStreetMap katkıcıları.
