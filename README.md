# Channel Guardian

Telegram kanal uchun a'zolik nazorati:
- A'zo o'zi kanaldan chiqsa, avtomatik ban qilinadi.
- Ban muvaffaqiyatli bajarilgach, barcha adminlarga hisobot yuboriladi.
- Ban xabari ostidagi `🔓 Ban’dan chiqarish` tugmasi orqali admin unban qilishi mumkin.
- Join request kelganda adminlarga inline tugmali xabar yuboriladi.
- Adminlar so'rovni bot orqali qabul qiladi yoki rad etadi.
- Ban va join request tarixi MongoDB'da saqlanadi.

## Talablar

- Node.js 20+
- MongoDB 6+
- Telegram bot tokeni
- Kanalda administrator huquqiga ega bot

## O'rnatish

```bash
npm install
cp .env.example .env
```

`.env` qiymatlarini to'ldiring. `WEBHOOK_DOMAIN` qiymatiga faqat hostname yoziladi (masalan, `my-bot.onrender.com`), `https://` yozilmaydi. `WEBHOOK_SECRET` kamida 32 belgili tasodifiy qiymat bo'lishi kerak.

Secret yaratish uchun:
```bash
openssl rand -hex 32
```

## Telegram sozlamalari

1. BotFather orqali bot yarating.
2. Botni kanalingizga administrator qiling.
3. Quyidagi huquqlarni bering:
   - Ban users / Restrict members (`can_restrict_members`)
   - Invite users / Manage join requests (`can_invite_users`)
4. Har bir admin botga shaxsiy chatda `/start` yuborsin.
5. Kanal uchun Join Request talab qiladigan invite link yarating.

## Render deploy (Webhook)

Bu loyiha webhook rejimida ishlaydi. Render'da **Web Service** yarating (Background Worker emas).

- Runtime: Node
- Build Command: `npm install && npm run build`
- Start Command: `npm start`
- Health Check Path (agar sozlansa): `/health` *(hozirgi loyiha webhook serverini Telegraf boshqaradi; alohida health endpoint qo'shilmagan, shu sababli health check pathni hozircha bo'sh qoldiring).*

Render Environment Variables:
- `BOT_TOKEN`
- `CHANNEL_ID`
- `CHANNEL_TITLE`
- `MONGODB_URI`
- `ADMIN_IDS`
- `WEBHOOK_DOMAIN` — Render bergan `service-name.onrender.com` hostname, `https://` siz
- `WEBHOOK_SECRET` — kamida 32 belgili tasodifiy secret
- `WEBHOOK_PATH` — masalan `/telegram/webhook`
- `NODE_ENV=production`
- `LOG_LEVEL=info`

Render web service `PORT` ni o'zi beradi. Kod `process.env.PORT` orqali o'qiydi; lokal ishga tushirishda default `10000`.

Render'da TLS/HTTPS avtomatik taqdim etiladi. Telegram webhook HTTPS talab qiladi. Telegraf `bot.launch({ webhook: ... })` orqali webhook'ni Telegram'da ro'yxatdan o'tkazadi va HTTP serverni `0.0.0.0:$PORT` da tinglaydi.

**Muhim:** bir xil bot tokeni bilan polling ishlatayotgan boshqa lokal yoki server process bo'lmasin. Bir token uchun bitta webhook/polling consumer ishlashi kerak. Webhook rejimida `getUpdates` polling ishlatilmaydi.

## Lokal webhook testi

Telegram webhook uchun internetdan ochiq HTTPS hostname kerak. `localhost` bilan Telegram webhookni bevosita sinab bo'lmaydi. Lokal testda tunnel (masalan, ngrok) orqali HTTPS domen olib, `WEBHOOK_DOMAIN` ni tunnel hostname'iga vaqtincha o'zgartirish mumkin. Render production'da esa Render hostname ishlatiladi.

## Admin buyruqlari

- `/start` — bot bilan shaxsiy chatni faollashtirish
- `/stats` — ban va join request statistikasi
- `/banlist` — oxirgi 10 ta ban
- `/unban USER_ID` — kanaldan ban holatini bekor qilish

## Muhim xatti-harakatlar

- Bot faqat `member`/`restricted` dan `left` holatiga o'tgan va update jo'natuvchisi aynan chiqib ketgan foydalanuvchining o'zi bo'lgan holatni avtomatik ban qiladi.
- Telegram botlari admin foydalanuvchi botga avval `/start` yubormagan bo'lsa, unga shaxsiy xabar yubora olmaydi.
- Join request tugmalari faqat `.env` dagi `ADMIN_IDS` ro'yxatidagi adminlar uchun ishlaydi.
- Telegram API va MongoDB orasida tarmoq uzilishi bo'lsa, operatsiyani loglardan tekshiring.

## Environment variables

| Variable | Tavsif |
|---|---|
| `BOT_TOKEN` | BotFather tokeni |
| `CHANNEL_ID` | Kanal ID'si (`-100...`) |
| `CHANNEL_TITLE` | Xabarlarda ko'rsatiladigan kanal nomi |
| `MONGODB_URI` | MongoDB connection string |
| `ADMIN_IDS` | Vergul bilan ajratilgan admin Telegram ID'lari |
| `WEBHOOK_DOMAIN` | Public hostname, `https://` siz |
| `WEBHOOK_SECRET` | Telegram webhook secret token |
| `WEBHOOK_PATH` | Webhook URL path, `/` bilan boshlanadi |
| `PORT` | Render tomonidan beriladigan HTTP port |
| `LOG_LEVEL` | Pino log darajasi |
| `NODE_ENV` | `development` yoki `production` |
