# ساخت APK آفلاین سینه‌ریوا

پیش‌نیازها: Node 22، JDK 21، Android SDK 36 و Gradle 8.13. در ریشه‌ی پروژه:

```bash
CAPACITOR_BUILD=true npx next build
npx cap sync android
cd android
gradle assembleDebug
```

خروجی در `android/app/build/outputs/apk/debug/app-debug.apk` قرار می‌گیرد. پروژه‌ی native و پلاگین `NativePlayer` در همین مخزن موجودند. برای release، یک keystore شخصی بسازید و امضای release را در Gradle پیکربندی کنید.

- انتخاب فایل از SAF با دسترسی ماندگار و کپی پس‌زمینه به فضای خصوصی اپ برای پخش WebView انجام می‌شود.
- پلیر خارجی با Intent رسمی `ACTION_VIEW` و chooser اندروید باز می‌شود.
- intent-filterهای ویدیو و تصویر امکان انتخاب سینه‌ریوا در Open with را می‌دهند.
- یادآورها Local Notification هستند و به اینترنت یا سرور وابسته نیستند.
- داده‌های کاربر در IndexedDB و پشتیبان JSON در Documents/Cineriva ذخیره می‌شوند.

## GitHub Actions

فایل‌های پروژه، از جمله پوشه android و سورس NativePlayer، را در مخزن گیت قرار دهید. فایل‌های تولیدشده و کلیدهای امضا توسط .gitignore کنار گذاشته می‌شوند.

در GitHub به Actions بروید و Build Cineriva Android APK را با Run workflow اجرا کنید. پس از موفقیت، از Artifacts فایل cineriva-apk را دانلود کنید.

برای امضای ثابت، در Settings → Secrets and variables → Actions چهار Secret با نام‌های KEYSTORE_B64، KEYSTORE_PASSWORD، KEY_ALIAS و KEY_PASSWORD تنظیم کنید. مقدار اول Base64 فایل کلید است. بدون این تنظیمات از کلید موقت debug استفاده می‌شود و نصب به‌عنوان به‌روزرسانی ممکن است موفق نشود. برای به‌روزرسانی، شناسه و گواهی امضای نسخه جدید باید با نسخه نصب‌شده یکسان باشند و versionCode باید مناسب باشد.

ساخت وب و همگام‌سازی محلی با npm run android:build انجام می‌شود. در صورت داشتن Gradle 8.13 و JDK 21 و SDK 36، دستور gradle -p android assembleDebug را اجرا کنید.