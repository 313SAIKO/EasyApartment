# เปิด EasyApartment เป็นเดโมออนไลน์

เดโมใช้ Next.js, NestJS และ PostgreSQL ตามโปรเจกต์เดิม มีตัวอย่างการตั้งค่าบริการใน [render.yaml](../render.yaml) และใช้ข้อมูลสาธิตในฐานเฉพาะเดโม แยกจากข้อมูลผู้เช่าจริง

## สิ่งที่เตรียมไว้ใน repository

- Frontend เปิดด้วย `npm start` รับ `PORT` และ `HOST` จากผู้ให้บริการ ค่าในเครื่องคือพอร์ต 3001
- Backend รับ `PORT`, `HOST` และรายการโดเมนที่อนุญาตใน `CORS_ORIGINS` ไม่ใช้ wildcard
- `GET /api/v1/health` ตรวจความพร้อมของฐานข้อมูล คืน 503 เมื่อฐานข้อมูลไม่พร้อม โดยไม่เปิดเผยรายละเอียดการเชื่อมต่อ
- Blueprint เลือกแผน Free สำหรับเว็บสองบริการและ PostgreSQL 18 และตั้งให้ deploy อัตโนมัติหลัง GitHub checks ผ่าน
- Secret และรหัสผ่านเดโมสร้างในผู้ให้บริการ ไม่บันทึกไว้ใน Git

## ตั้งค่าบน Render

ต้องมีบัญชี Render ที่เชื่อม repository `313SAIKO/EasyApartment` การเผยแพร่จากแชตต้องเพิ่ม Render และเชื่อมบัญชีก่อน

การสร้างแยกบริการตามลำดับนี้ทำให้ได้ URL จริงสำหรับตั้งค่าบริการถัดไป อย่าสมมติชื่อโดเมนจากชื่อบริการ:

1. สร้าง PostgreSQL 18 สำหรับเดโม ตั้ง **Database name** เป็น `easyapartment_dev` และใช้ Internal Database URL กับ Backend อย่าใช้ฐานข้อมูลเดิมที่มีข้อมูลจริง
2. สร้าง Web Service สำหรับ API จากสาขา `main`, Root Directory `backend`, Node 24, Build Command `npm ci --include=dev && npm run db:generate && npm run build`
3. ตั้ง Start Command เป็น `npm run db:migrate && npm run db:seed && npm run start:prod` และ Health Check Path เป็น `/api/v1/health`
4. ตั้งตัวแปร API ตามตารางด้านล่าง เปิด API แล้วคัดลอก URL HTTPS ที่ผู้ให้บริการคืนมา
5. สร้าง Web Service สำหรับหน้าเว็บ Root Directory `frontend`, Node 24, Build Command `npm ci --include=dev && npm run build -- --webpack`, Start Command `npm start`, Health Check Path `/login`
6. ตั้ง `NEXT_PUBLIC_API_URL` เป็น URL API ที่ได้จากข้อ 4 **ต่อท้าย `/api/v1` ก่อน build** เช่น `https://<โดเมน-api-จริง>/api/v1`
7. เมื่อได้ URL HTTPS ของหน้าเว็บ ให้ใส่ URL นั้นใน `CORS_ORIGINS` ของ API แล้ว deploy API อีกครั้ง จึงทดสอบเข้าสู่ระบบผ่านหน้าเว็บ

ถ้าใช้ Blueprint ให้ตรวจค่า `CORS_ORIGINS` และ `NEXT_PUBLIC_API_URL` ในหน้าสร้าง และแก้ให้ตรงกับ URL ที่สร้างจริงตามลำดับข้างต้น Blueprint ไม่เก็บ URL ตัวอย่างหรือ secret จริงไว้ใน repository

| ตัวแปร API | การตั้งค่า |
| --- | --- |
| `DATABASE_URL` | Internal Database URL ของฐานเดโม |
| `JWT_ACCESS_SECRET` | สุ่มค่าลับสำหรับ access token |
| `JWT_REFRESH_SECRET` | สุ่มค่าลับอีกค่าหนึ่ง แยกจาก access token |
| `SEED_PASSWORD` | รหัสผ่านบัญชีสาธิตที่จะแจกผู้ทดลอง อย่างน้อย 12 ตัวอักษร และไม่ซ้ำกับรหัสจริงที่ไหน |
| `DEMO_MODE` | `true` บัญชีสาธิตทั้งสามเปลี่ยนรหัสผ่านไม่ได้ และ admin รีเซ็ตรหัสของบัญชีเหล่านี้ไม่ได้ |
| `DEMO_RESET` | `true` ทุกครั้งที่ API เริ่มทำงาน รวมถึงตอนตื่นจาก sleep จะ **ลบข้อมูลทั้งหมดในฐาน** แล้วสร้างข้อมูลสาธิตใหม่ ใช้กับฐานเดโมเท่านั้น และต้องตั้ง `DEMO_MODE=true` ด้วย |
| `CORS_ORIGINS` | URL HTTPS ของหน้าเว็บ ไม่มี path; หลาย origin คั่นด้วย comma |
| `HOST` | `0.0.0.0` |
| `TRUST_PROXY` | `1` เพื่ออ่าน IP ผู้ใช้จาก `X-Forwarded-For` ที่ load balancer ของ Render ใส่ให้ ถ้าไม่ตั้ง ผู้ใช้ทุกคนจะใช้โควตา rate limit ร่วมกัน |
| `REFRESH_COOKIE_SAME_SITE` | `none` เมื่อหน้าเว็บกับ API อยู่ต่าง site เช่น subdomain ของ `onrender.com` คนละตัว ถ้าใช้โดเมนของตัวเองแบบ `app.` กับ `api.` ให้ใช้ `lax` |
| `PORT` | ใช้ค่าที่ Render กำหนด |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | เพิ่มใน API เมื่อต้องการทดสอบอัปโหลดจริง |

Frontend ใช้ `HOST=0.0.0.0`, `PORT` ของ Render และ `NEXT_PUBLIC_API_URL` ตามข้อ 6 เปลี่ยน API URL แล้วต้อง build Frontend ใหม่

Seed ทำงานเฉพาะฐานชื่อ `easyapartment_dev` หากผู้ให้บริการตั้งชื่อฐานไม่ตรง ให้แก้การตั้งค่าฐานเดโมก่อน ไม่ถอดข้อป้องกันนี้เพื่อรันกับฐานอื่น ถ้าไม่ได้ตั้ง `DEMO_MODE` seed จะไม่เขียนทับบัญชีหรือรหัสผ่านที่มีอยู่ ถ้าตั้ง `DEMO_MODE=true` seed จะตั้งรหัสของบัญชีสาธิตกลับเป็น `SEED_PASSWORD` และล้างข้อมูลโปรไฟล์ทุกครั้ง

บัญชีสาธิตคือ `admin@example.test`, `admin@saiko.ceo`, `tenant1@example.test` และ `tenant2@example.test` ใช้รหัสจาก `SEED_PASSWORD` ที่เจ้าของดูได้ในหน้าตั้งค่าของ Render เก็บรหัสนี้แยกจาก repository และไม่ใช้รหัสหรือบัญชีของระบบจริง เมื่อเปิด `DEMO_MODE` และ `DEMO_RESET` แล้ว แจกรหัสนี้ให้ผู้ทดลองได้ ผู้ทดลองเปลี่ยนรหัสไม่ได้ และสิ่งที่แก้ไขจะหายไปเมื่อ API เริ่มทำงานรอบถัดไป ส่วนรูปที่อัปโหลดขึ้น Cloudinary จะไม่ถูกลบตอนรีเซ็ต

**Cookie ข้าม site** `onrender.com` อยู่ใน Public Suffix List บริการเว็บกับ API จึงนับเป็นคนละ site และ cookie แบบ `SameSite=None` เป็น cookie ของบุคคลที่สาม เบราว์เซอร์ที่บล็อก cookie บุคคลที่สาม เช่น Safari จะไม่ส่ง cookie นี้ ผู้ใช้จะเข้าสู่ระบบได้แต่ต้องเข้าใหม่เมื่อโหลดหน้าซ้ำหรือเมื่อ access token หมดอายุ 15 นาที ถ้าต้องการให้ทุกเบราว์เซอร์จำ session ได้ ให้ผูกโดเมนของตัวเองให้หน้าเว็บกับ API อยู่ site เดียวกันแล้วตั้งเป็น `lax`

## ยืนยันหลังเผยแพร่

1. URL หน้าเว็บเปิด `/login` ได้และแสดงดีไซน์ล่าสุด
2. URL API เปิด `/api/v1/health` ได้และคืน `{"status":"ok"}`
3. เข้าบัญชีผู้ดูแลและผู้เช่าจริง ตรวจห้อง บิล รายงาน และ logout โหลดหน้าซ้ำแล้วยังเข้าสู่ระบบอยู่ ตรวจใน DevTools ว่า cookie `ea_refresh` เป็น HttpOnly และ `localStorage` ไม่มี token
4. ทดสอบ tenant A อ่านหรือแก้ข้อมูล tenant B ไม่ได้
5. ถ้าตั้ง Cloudinary แล้ว ให้ส่งภาพทดสอบจากหน้าเว็บและตรวจผลจริง ไม่ถือว่า API จำลองยืนยันการอัปโหลดแล้ว

GitHub CI ตรวจ build, unit/API access controls, PostgreSQL integration และ UI บน desktop/mobile แต่ UI ใช้ API จำลอง ส่วน PostgreSQL verifier จำลอง Cloudinary และ throttling จึงต้องตรวจ URL ที่เผยแพร่จริงเพิ่มเติม

QR และข้อมูลบัญชีธนาคารในหน้าบิลยังระบุว่าเป็นข้อมูลสาธิต เดโมนี้ไม่ได้รับชำระเงินจริงอัตโนมัติ

## ขอบเขตแผน Free

แผนนี้เหมาะกับการสาธิต: Web Service อาจพักเมื่อไม่มีคนใช้งานและใช้เวลาประมาณหนึ่งนาทีตอนเปิดครั้งถัดไป PostgreSQL Free หมดอายุหลังสร้าง 30 วัน และเว็บใช้โควตาชั่วโมงร่วมกัน ตรวจอายุเดโมและเก็บข้อมูลที่ต้องการไว้ก่อนหมดอายุ การเลือกบริการแบบเสียเงินเป็นการตัดสินใจแยกจากไฟล์นี้

อ้างอิง: [Render Blueprint](https://render.com/docs/blueprint-spec), [Next.js บน Render](https://render.com/docs/deploy-nextjs-app), [ข้อจำกัดแผน Free](https://render.com/docs/free)
