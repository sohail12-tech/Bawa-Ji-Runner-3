BAWA JI RUNNER 3

یہ پروجیکٹ اصل سورس فائلوں کی درست فولڈر ترتیب کے ساتھ تیار کیا گیا ہے۔

اہم فولڈرز:
- src/                 گیم کا React/TypeScript سورس
- src/components/      گیم کے UI اجزاء
- src/game/            گیم انجن، آڈیو، سٹوریج اور دیگر منطق
- public/assets/audio/  گیم کی آڈیو فائلیں
- public/assets/aistudio/ لوگو/تصویر اور متعلقہ عوامی اثاثے
- .github/workflows/   خودکار Android APK Build

GitHub پر اپلوڈ کرنے کے لیے ZIP کو Extract کریں اور Bawa-Ji-Runner-3 کے اندر موجود تمام فائلیں اور فولڈرز نئے GitHub repository کے main branch کے root میں اپلوڈ کریں۔

پہلی APK Build کے لیے GitHub میں Actions کھولیں اور "Build Bawa Ji Runner 3 APK" workflow چلائیں۔ کامیاب Build کے بعد Artifacts میں Bawa-Ji-Runner-3-debug-apk ملے گا۔

نوٹ: اس ماحول میں npm dependencies انٹرنیٹ timeout کی وجہ سے انسٹال نہیں ہو سکیں، اس لیے APK Build کی کامیابی ابھی عملی طور پر تصدیق شدہ نہیں۔ GitHub Actions اصل CI environment میں Build چلا کر نتیجہ دے گا۔
