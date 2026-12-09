# TypeCar — Codex’da davom ettirish

Bu fayl suhbatning to‘liq nusxasi emas. Unda ishni davom ettirish uchun kerakli qarorlar, cheklovlar va amaldagi kod holati jamlangan.

## Windows’da ochish
1. ZIP faylini **Extract All** bilan oching.
2. ChatGPT desktop ilovasida **Codex** rejimiga o‘ting. Yangi chatda **Projects / Add project** orqali ichida **package.json** va **app** joylashgan **TypeCar** papkasini tanlang.
3. Birinchi xabar: «TYPECAR-CODEX.md va design.md fayllarini o‘qi. Bu tayyor TypeCar loyihasi. Kodni yangidan yozma. Avval mahalliy ishga tushir va testlarni tekshir. Ommaviy saytga o‘zgartirish yuborma.»

## Loyiha
- TypeCar — o‘zbekcha yozish poygasi. Har bir to‘g‘ri belgi mashinani oldinga siljitadi. Asosiy til — o‘zbekcha (lotin alifbosi).
- Bosh sahifa → yakka Test, kodli Room, profil va umumiy WPM reytingi. Sayt: https://typecar-racing-uz-84.sardor-normu-5803.chatgpt.site/
- Test: birinchi belgidan vaqt boshlanadi. Matnlar o‘zgaradi, oldingi haqiqiy yurishga qarshi poyga va taklif havolasi bor.
- Test va Room: 15/30/60 so‘z yoki 15/30/60/120/150/180 soniya. Bir Room raundida barchaga bitta matn.
- Room: olti belgili kod, havola bilan kirish, umumiy start, kech kelgan o‘yinchi kuzatadi va keyingi raundda qatnashadi, revansh shu kodda. 100 ishtirokchi sinov hajmi, xona limiti emas.
- Room trassasi bitta uzluksiz asfalt. Mashinalar quvib o‘tganda vertikal sakramaydi. Ranglar tasodifiy; o‘z mashinasi «Siz» bilan ajraladi. Avatar ism yonida va bosilganda profil ochiladi. Faqat xona egasida ishtirokchini chiqarish amali bor.
- Profil: yuqori o‘ngda dumaloq avatar; rasm yo‘q bo‘lsa ism bosh harfi; qalamcha orqali tahrir. Boshlang‘ich ramka jigarrang yog‘och; sovg‘a ramkalari 30/50/70/90/110/130 WPM. Ochilgan ramkalarni tanlash mumkin. Yangi ramka Test, xona egasi yoki kod bilan kirgan o‘yinchiga natija tasdiqlansa beriladi.
- Umumiy Top 10: har pilotga eng yuqori tasdiqlangan natija. Reyting uchun kamida 95% aniqlik; bu chegara ramka olishga tatbiq etilmaydi. Alohida «Reytingli Test» yo‘q.
- Dizayn: Night Session, ya’ni Tungi Toshkent, qish, grafit asfalt, iliq sariq asosiy amallar va qizil «Chiqish». Hallmark usuli andoza: takroriy kartalarni kamaytirish, vazifani oldinga chiqarish, tor ekranda tekshirish, harakatni kamaytirish sozlamasini hurmat qilish. Tafsilotlar: design.md.

## Kod xaritasi
- app/page.tsx — bosh ekran; app/test/ — yakka o‘yin; app/room/ — do‘stlar poygasi.
- app/pilot/ — profil; app/reyting/ — reyting; app/night-session.css — asosiy dizayn qoidalari.
- lib/ va app/api/ — o‘yin, profil va server aloqasi; worker/ — Worker; drizzle/ — D1 migratsiyalar; tests/ — avtomatik testlar; android/ — Android manbasi.
- Node.js 22.13+ kerak. Avval npm run install:ci, so‘ng npm run dev. Agar mahalliy Room yoki profil API bazani so‘rasa, Codex’dan drizzle/ ichidagi SQL fayllarini tartib bilan **yangi mahalliy D1** bazaga qo‘llashini so‘rang. Ommaviy bazaga tegmang.
- Tekshiruvlar: npx tsc --noEmit --incremental false va node --test tests/*.test.mjs. Bash wildcard ishlamasa, Codex test fayllarini to‘liq nomlari bilan uzatsin.
- ZIP tarkibida manba, dizayn va migratsiyalar bor. Jonli profil/reyting ma’lumotlari, kirish kalitlari, Git tarixi va build uchun qayta o‘rnatiladigan kutubxonalar yo‘q. Codex’dagi o‘zgarishlar jonli saytga avtomatik tushmaydi.

## Haqiqiy qurilmada qolgan tekshiruv
Android klaviaturasi, rasm yuklash, ikki haqiqiy telefondagi poyga va ommaviy tarmoqdagi 100 ishtirokchini alohida sinab ko‘rish. Tor brauzer va mahalliy avtomatik sinovlar bu tekshiruvlarning o‘rnini bosmaydi.
