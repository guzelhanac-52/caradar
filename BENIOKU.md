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
Harita editöründe (Caradar ME) düzenlenen harita, editördeki "Caradar'a aktar" ile bu depoya `harita/` olarak gelir.
Kutunun içindeyken (Ankara) yol eşleme (hız sınırı, yol adı, tek yön) ve uyarılar (radar, ışık, kasis, EDS, PTS, bariyer, ortalama hız…) bu haritadan okunur;
Overpass'a gidilmez. Çevredeki karolar telefonda saklanır, internetsiz de çalışır. Kutunun dışında ya da `harita/` yoksa eskisi gibi OSM.
Ekrandaki harita da (yakınlık 13 ve üstü) bu veriden, editördeki klasik stille çizilir: yeni eklenen yol hemen görünür. Uzaktan bakınca ve kutu dışında OSM resmi.

Harita ve yol verisi © OpenStreetMap katkıcıları.
