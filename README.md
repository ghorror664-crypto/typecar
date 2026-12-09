# TypeCar

O‘zbekcha yozish poygasi. Yakka test, xona kodi bilan guruh poygasi, profil ramkalari va tasdiqlangan WPM reytingi.

## Mahalliy ishga tushirish

Node.js 24 bilan:

```sh
npm ci --legacy-peer-deps
npm run dev
```

## Production

GitHub tarmog‘i: `codex/typecar-production`. Cloudflare Workers va D1 sozlamalari `wrangler.production.json` faylida. Mahalliy va ommaviy baza alohida.

```sh
npm run build
npx wrangler d1 migrations apply DB --remote --config wrangler.production.json
npx wrangler deploy --config wrangler.production.json
```

GitHub Actions har bir push uchun TypeScript, test va buildni ishga tushiradi. Avtomatik deploy uchun repoda `CLOUDFLARE_API_TOKEN` secret, `CLOUDFLARE_ACCOUNT_ID` va `TYPECAR_AUTO_DEPLOY=true` variables sozlanadi.

## Email bilan kirishni ulash

TypeCar pilot va uning natijalarini D1 da saqlaydi. Email manzilini Supabase Auth tasdiqlaydi. Yangi qurilmada kod tasdiqlansa, TypeCar 90 kunlik alohida qurilma kalitini beradi.

1. Supabase Auth loyihasida Email provayderini va yangi foydalanuvchilarni qabul qilishni yoqing. Ommaviy manzillarga xat yuborish uchun SMTP yuboruvchisini ulang.
2. Email OTP uchun ishlatiladigan Magic Link va Confirm Signup xat shablonlarida tasdiqlash kodini chiqaring: `{{ .Token }}`. Kod uzunligi 6–10 raqam bo‘lsin.
3. Worker muhitida `SUPABASE_URL` va `SUPABASE_PUBLISHABLE_KEY` ni sozlang. Ikkinchisi brauzer uchun mo‘ljallangan `sb_publishable_` kaliti. Lokal ishga tushirishda ularni Git kuzatmaydigan `.dev.vars` fayliga yozib, serverni qayta ishga tushiring.
4. D1 migratsiyalarini 0023_email_accounts.sql gacha qo‘llang. Sinovda mehmon rekordi bor profilni emailga saqlang va ikkinchi brauzerdan shu email bilan kiring.
