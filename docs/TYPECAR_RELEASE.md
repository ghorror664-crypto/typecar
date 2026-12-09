# TypeCar: Tungi Toshkent

## Chiqarilish mezonlari

- Bosh sahifada Test va Room alohida. Test xona va akkauntsiz boshlanadi; reytingli test ixtiyoriy. Mashina to‘g‘ri belgida yuradi. Yakka natijada WPM, aniqlik, shu matndagi rekord va taqqoslanadigan oldingi natija ko‘rinadi. Taklif havolasi oddiy testning haqiqiy qayta ijrosini yuboradi, reytingli sinov ulashmasi esa o‘yin havolasini beradi.
- Room: noyob oson o‘qiladigan olti belgili kod, kodli taklif, umumiy start, kech kirganlarga kuzatuv, shu koddagi revansh. Yangi ishtirokchi soni uchun qat’iy xonaga kirish chegarasi yo‘q; bosh yo‘lda kam sonli mashina va alohida sahifalanadigan jonli jadval bor. Xizmat/tarmoq quvvati baribir cheklangan.
- Pilot: shu brauzerda saqlanadigan profil, avatar va mahorat ramkasi. Umumiy WPM jadvaliga shartlarni bajargan Room va reytingli Test natijalari boradi. Joriy usul oddiy suiiste’molga qarshi, inson terishini to‘liq isbotlamaydi. Pullik ramkalar kiritilmagan.
- Mazmun: rassomlik uchun Toshkent teleminorasi, yo‘l va fonarlar bilan original vektor fon; mavjud realistik sport mashinasi saqlandi. Rang, avatar, matn va yo‘l ustuvor. Qo‘shimcha harakatni kamaytirish sozlamasi hurmat qilinadi.

## Sinov natijalari

- `node_modules/.bin/tsc --noEmit` va `node --test tests/*.test.mjs`: 8 sinov. Ular orasida profil kaliti, tekshirilgan reyting, qayta yozish, oldingi poyga pauzasi, eski xona kodi migratsiyasi va 100 kishilik xona ssenariysi bor.
- Mahalliy brauzerda: xona ochmasdan yakka test, xato harf, marra, shaffof mashina, taklif havolasi, ikkinchi seansning kod bilan kirishi, kech uchinchi pilotning kuzatuvi, umumiy matn, ikkala marra va shu kodli revansh kuzatildi. Qisqartirilgan telefon enidagi brauzer maketida trassa va faol matn ko‘rindi; bu haqiqiy Android klaviaturasi sinovi emas.
- Alohida localhost/Worker yuklama sinovi: 100 sintetik pilot va kech kirgan 101-pilot; 100 shaxsiy jonli jadvaldan 100 ta noyob o‘rin; sahifalangan ro‘yxatda 101 profil; 100 marra; o‘sha kodli revanshda 101 qatnashuvchi. 25 tagacha bir vaqtdagi so‘rov to‘plamlari. Shu muhitdagi bitta o‘tishda jonli jadval p95 taxminan 302 ms va to‘liq ssenariy 10,5 s bo‘ldi. Bu ommaviy tarmoqdagi tezlik va’da qilinishi emas.
- Haqiqiy ikkita Android telefoni, ekran klaviaturasi va real odamlar bilan ko‘r-ko‘rona sinov bu muhitda bajarilmadi. Keyingi sinovda ikki turdagi telefon va turli tarmoqlarda start chiroqlari, kichik ekran, apostrof variantlari, tarmoq uzilishi va revanshni kuzating.
- Brauzer yuklama fixture’ini faqat izolyatsiyalangan mahalliy muhitda vaqtincha `public/` ichidan xizmat qildiring. Ommaviy saytga yubormang va nashrdan oldin `public/`dan olib tashlang.

## O‘yinchi ko‘zi bilan ekspert bahosi

Eng kuchli lahza: shaffof mashina oldingi haqiqiy sur’atni ko‘rsatadi, shuning uchun “yana bir urinish”ning sababi aniq. Do‘st kutayotganida u bo‘sh sahifada qolmaydi: jonli poygani ko‘rib turadi va navbatdagi startini biladi. Asosiy tavakkal: kichik telefon ekranida klaviatura, raqib va faol matnni birga o‘qish. Ixcham maket bor, lekin bu nuqtani haqiqiy qurilmada kuzatmasdan o‘yinchi bahosi deb bo‘lmaydi. Keyingi bosqichda 5 nafar ixtiyoriy sinovchiga yordam bermasdan “do‘sting bilan poyga qil va qayta o‘yna” topshirig‘ini berib, birinchi to‘xtash joyini qayd eting.

- [Monkeytype](https://monkeytype.com/about): matn, kursor va tezkor aniq fikr-mulohaza.
- [Trackmania](https://www.trackmania.com/access?lang=en): qayta poygada oldingi harakatni ko‘rish.
- [Nitro Type](https://www.nitrotype.com/news/read/250/friend-race-overhaul--more): do‘st taklifi va kutish paytidagi tushunarli holat.
- [Videoo‘yin motivatsiyasi tadqiqoti](https://selfdeterminationtheory.org/SDT/documents/2006_RyanRigbyPrzybylski_MandE.pdf): o‘yinchining tanlovi, mahoratini ko‘rishi va do‘stlari bilan aloqasi.
- [Nielsen Norman Group: Usability Testing 101](https://www.nngroup.com/articles/usability-testing-101/): neytral vazifa, o‘yinchining o‘z so‘zlari, yordam berishdan avval kuzatish.
