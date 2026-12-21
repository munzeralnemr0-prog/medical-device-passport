# Medical Device Passport

الهوية الرقمية لكل جهاز طبي
الفكرة ببساطة:

كل جهاز في المستشفى يحصل على QR Code خاص به لا يتكرر.

يوضع الملصق على الجهاز في مكان واضح وآمن.

عند مسح الكود باستخدام كاميرا الهاتف، تظهر صفحة خاصة بالجهاز.

تحتوي الصفحة على جميع معلومات الجهاز، بالإضافة إلى سجل الصيانة والمعايرة.

يستطيع مهندس الأجهزة الطبية الوصول إلى المعلومات خلال ثوانٍ دون البحث في الملفات الورقية.


لدي ملف اكسل موجود فيه جميع اسماء الاجهزة ومعلوماتها

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://medical-device-passport.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/e489bc38-eda9-451e-94d7-b5bd7273c6be).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```


## Cloudflare deployment

The Cloudflare Worker is connected to `main`. Check the **Builds** view in Cloudflare after Lovable syncs a change. A failed merge or test stops the build before publishing. Database migrations are reviewed and applied separately.
