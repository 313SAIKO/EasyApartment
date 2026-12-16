# EasyApartment Backend

API สำหรับผู้ดูแลและผู้เช่า พัฒนาด้วย NestJS, PostgreSQL และ Prisma

[กลับหน้าหลัก](../README.md) · [คู่มือ Frontend](../frontend/README.md) · [คู่มือเผยแพร่เดโม](../docs/deployment.md)

## ติดตั้งและรัน

ใช้ Node.js 24, npm และ PostgreSQL 18 สร้างฐานข้อมูลว่างชื่อ `easyapartment_dev` ก่อนเริ่ม

รันจากโฟลเดอร์ repository:

```sh
cd backend
npm ci
```

คัดลอก `.env.example` เป็น `.env` แล้วตั้งค่า:

| ตัวแปร | ค่าที่ต้องเตรียม |
| --- | --- |
| `DATABASE_URL` | URL ของ PostgreSQL ที่ชี้ไปยัง `easyapartment_dev` |
| `JWT_ACCESS_SECRET` | สุ่ม secret สำหรับ access token |
| `JWT_REFRESH_SECRET` | สุ่ม secret อีกค่าหนึ่งสำหรับ refresh token |
| `SEED_PASSWORD` | รหัสผ่านบัญชีสาธิตอย่างน้อย 12 ตัวอักษร |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | จำเป็นเมื่อต้องการอัปโหลดรูปจริง |
| `CORS_ORIGINS` | origin ของ Frontend คั่นด้วย comma; ค่าเริ่มต้นรับ `http://localhost:3001` และ `http://127.0.0.1:3001` |
| `PORT` | พอร์ต API; ค่าเริ่มต้น 3000 หรือค่าที่โฮสต์กำหนด |
| `HOST` | ที่อยู่สำหรับรับการเชื่อมต่อ เช่น `127.0.0.1` ในเครื่อง หรือ `0.0.0.0` บนโฮสต์ |
| `TRUST_PROXY` | จำนวน reverse proxy หน้า API เช่น `1` บน Render เพื่อให้ rate limit แยกตาม IP ผู้ใช้จริง เว้นว่างเมื่อไม่มี proxy |
| `SECURITY_LOG`, `SECURITY_LOG_KEY` | บันทึกเหตุการณ์ความปลอดภัยเป็น JSON ออก stdout (`off` เพื่อปิด) และคีย์สำหรับแฮชอีเมล ดู [security-events.md](../docs/security/security-events.md) |
| `REFRESH_COOKIE_SAME_SITE` | `lax` (ค่าเริ่มต้น) เมื่อหน้าเว็บกับ API อยู่ site เดียวกัน เช่น localhost หรือ `app.` กับ `api.` ของโดเมนเดียวกัน ใช้ `none` เฉพาะเมื่ออยู่ต่าง site ซึ่งบังคับ HTTPS |

สร้าง secret ด้วยคำสั่งนี้ รันสองครั้งเพื่อให้ได้คนละค่า แล้วใส่ใน `.env` ของเครื่อง:

```sh
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

เก็บรหัสผ่านและ secret ใน `.env` เท่านั้น ไม่ commit ไฟล์นี้

เมื่อกำหนดค่าแล้ว รันจากโฟลเดอร์ `backend`:

```sh
npm run db:generate
npm run db:migrate
npm run db:seed
npm run start:dev
```

API เปิดที่ [http://localhost:3000/api/v1](http://localhost:3000/api/v1) ค่าเริ่มต้นของ CORS รับ Frontend จาก `http://localhost:3001` และ `http://127.0.0.1:3001` ตรวจการตอบสนองของ API ได้ที่ [GET /api/v1/health](http://localhost:3000/api/v1/health)

Seed ทำงานเฉพาะฐานข้อมูล `easyapartment_dev` สร้างบัญชีและห้องตาม [รายการข้อมูลสาธิต](../README.md#local-setup) การรันซ้ำจะไม่เปลี่ยนรหัสผ่านหรือเขียนทับข้อมูลเดิม

<a id="testing"></a>

## การทดสอบ

หลังตั้งค่า `.env` และ migrations แล้ว รันจากโฟลเดอร์ `backend`:

```sh
npm test -- --runInBand
npm run test:e2e
```

| ชุดทดสอบ | สิ่งที่ตรวจ |
| --- | --- |
| `npm test` | Unit tests และสิทธิ์ API โดยใช้ฐานข้อมูลจำลอง |
| `npm run test:e2e` | Build และตรวจ workflow กับ PostgreSQL จริง ตั้งแต่ login, session, สิทธิ์, ห้อง, สัญญา, บิล, มิเตอร์, แจ้งซ่อม ไปจนถึงรายงาน |

Integration tests สร้างข้อมูลที่ระบุได้เฉพาะรอบทดสอบและลบเฉพาะข้อมูลนั้น ใช้ได้กับ `easyapartment_dev` เท่านั้น โดยจำลอง Cloudinary และ rate limiter จึงไม่ได้ทดสอบบริการอัปโหลดภายนอกหรือการจำกัดจำนวนคำขอจริง

การผ่านชุดนี้ไม่ได้ยืนยัน flow จากเบราว์เซอร์ถึงบริการทั้งหมด ต้องตรวจการเข้าสู่ระบบ การส่งสลิป และการแสดงผลหลังยืนยันบิลกับเว็บเดโมจริงอีกครั้ง

อีกทางหนึ่ง ใช้ `npm run test:integration` เพื่อ build และรันตัวตรวจ PostgreSQL โดยตรง ชุดตรวจนี้เป็นตัวเดียวกับที่ `test:e2e` เรียกใช้ ไม่จำเป็นต้องรันซ้ำทั้งสองคำสั่ง

## กติกาสำคัญของข้อมูล

- ห้องหนึ่งมีสัญญาที่ใช้งานได้ครั้งละหนึ่งฉบับ สถานะห้องสัมพันธ์กับสัญญา
- การลบสัญญาเป็นการยกเลิกและเก็บประวัติ สัญญาที่ออกบิลแล้วไม่สามารถย้ายผู้เช่าหรือห้องได้
- ค่าน้ำ 10 บาท/หน่วย และค่าไฟ 8 บาท/หน่วย คำนวณด้วย decimal
- ลบได้เฉพาะบิลล่าสุดของห้องที่ยังไม่ชำระและไม่มีหลักฐานชำระเงิน โดยคืนเลขมิเตอร์ใน transaction เดียวกัน
- รายงานสรุปตามเดือนของรอบบิล ยอดรับชำระนับเฉพาะบิลที่ผู้ดูแลยืนยันแล้ว
- Logout, เปลี่ยนรหัสผ่าน และรีเซ็ตรหัสผ่านจะเพิกถอน session เดิม
- ไม่มีการสมัครสมาชิกเอง บัญชีสร้างโดยผู้ดูแลผ่าน `POST /users/admin/create-user` เท่านั้น
- เข้าสู่ระบบไม่สำเร็จได้ข้อความเดียวกันไม่ว่าอีเมลมีในระบบหรือไม่ และใช้เวลาตรวจรหัสผ่านใกล้เคียงกัน
- Access token อยู่ในหน่วยความจำของหน้าเว็บ ส่วน refresh token อยู่ใน cookie `ea_refresh` แบบ HttpOnly ที่ส่งเฉพาะ `/api/v1/auth` การ refresh ต้องมี header `X-Requested-With: XMLHttpRequest` และไม่รับ refresh token จาก Authorization header
- Refresh token หมุนทุกครั้งที่ใช้ token รุ่นก่อนหน้าใช้ขอคำตอบเดิมซ้ำได้ภายใน 30 วินาที หากใช้ซ้ำหลังจากนั้น ระบบเพิกถอน session
- รูปที่อัปโหลดต้องเป็น JPEG, PNG หรือ WebP ตามไบต์แรกของไฟล์ ไม่เกิน 5MB ต่อไฟล์ ไม่เชื่อชื่อไฟล์หรือ Content-Type ที่ผู้ส่งกำหนด
- การแก้โปรไฟล์บันทึกได้เฉพาะชื่อและเบอร์โทรของบัญชีที่เข้าสู่ระบบ
- หากสร้างบัญชีสำเร็จแต่สร้างสัญญาล้มเหลว ให้ลองใหม่ในหน้าลงทะเบียนเดิม ระบบจะใช้บัญชีที่เพิ่งสร้าง เก็บรหัสผ่านชั่วคราวก่อนออกจากหน้า

Schema และ SQL migrations อยู่ใน `prisma/` รหัสข้อมูลเป็น UUID โดย API คงฟิลด์ `_id` และรูปแบบข้อมูลซ้อนเดิมไว้เพื่อรองรับ Frontend

## Build และเปิดแบบไม่ใช้ watch

```sh
npm run build
npm run start:prod
```

สำหรับโฮสต์ กำหนด `HOST`, `PORT`, `DATABASE_URL`, secrets และ `CORS_ORIGINS` ใน environment ของบริการ รัน migrations กับฐานข้อมูลที่ตั้งใจใช้ก่อนเปิด API ห้ามใส่ secrets ใน Frontend หรือ repository ดูลำดับการเผยแพร่และตรวจผลใน [คู่มือเผยแพร่เดโม](../docs/deployment.md)

## หากเปิดระบบไม่ได้

- **เชื่อมต่อฐานข้อมูลไม่ได้:** ตรวจว่า PostgreSQL ทำงาน มีฐานข้อมูล `easyapartment_dev` และ `DATABASE_URL` ถูกต้อง
- **ไม่พบตารางหรือคอลัมน์:** รัน `npm run db:migrate` ก่อนเปิด API
- **CORS:** ตรวจว่า origin ที่เปิดเว็บตรงกับรายการ `CORS_ORIGINS` และ `NEXT_PUBLIC_API_URL` ใน Frontend ชี้ API ที่เข้าถึงได้
- **อัปโหลดไม่ได้:** ตรวจค่าของ Cloudinary ใน `.env` การผ่าน integration tests ยังไม่ยืนยันว่าค่าบริการจริงถูกต้อง
