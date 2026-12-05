Yeni Kart Görseli Ekleme Klasörü
===============================
1. Oyuncu kartı görsellerini (.png, .jpg, .webp) bu klasöre (`public/cards/`) bırak.
2. `src/data/cards.ts` içindeki `CARD_CATALOG` listesinde yeni kartına sadece dosya adını yaz:
   img: 'oyuncu_adi.png'

Sistem dosyayı otomatik olarak `/cards/oyuncu_adi.png` adresinden yükleyecektir.
