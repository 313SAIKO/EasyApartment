# EasyApartment Frontend

หน้าเว็บสำหรับผู้ดูแลและผู้เช่า ใช้ Next.js App Router, React, TypeScript และ Tailwind CSS

[กลับหน้าหลัก](../README.md) · [คู่มือ Backend](../backend/README.md) · [คู่มือเผยแพร่เดโม](../docs/deployment.md)

![หน้าเข้าสู่ระบบ EasyApartment](../docs/screenshots/login.png)

ภาพใช้ข้อมูลทดสอบ หน้าจอครอบคลุมศูนย์งานผู้ดูแล ห้องพัก/สัญญา/บิล และพื้นที่ผู้เช่าพร้อมเมนูมือถือ อ่านแนวทางหน้าจอร่วมกันได้ที่ [ระบบดีไซน์](../design-system/easyapartment/MASTER.md)

## ติดตั้งและรัน

ใช้ Node.js 24 และเปิด Backend ตาม [คู่มือ Backend](../backend/README.md) ก่อน

รันจากโฟลเดอร์ repository:

```sh
cd frontend
npm ci
```

คัดลอก `.env.example` เป็น `.env` โดยตั้งค่า API URL ให้รวม `/api/v1`:

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1
```

ตัวแปร `NEXT_PUBLIC_*` ถูกส่งไปยังเบราว์เซอร์ ใช้สำหรับ API URL เท่านั้น ห้ามใส่รหัสผ่านฐานข้อมูลหรือ secret

เปิด Frontend ด้วย:

```sh
npm run dev
```

เข้า [http://localhost:3001](http://localhost:3001) แล้วใช้ [บัญชีสาธิต](../README.md#local-setup) ที่สร้างจาก Backend seed

<a id="testing"></a>

## การทดสอบ

รันจากโฟลเดอร์ `frontend` หลังตั้งค่า API URL:

```sh
npm run build -- --webpack
npx playwright install chromium
npm run test:ui
```

Playwright เปิด Frontend ที่ build แล้วบนพอร์ต **3101** โดยอัตโนมัติ ครอบคลุม 16 หน้าทั้งขนาดคอมพิวเตอร์และมือถือ รวมถึงขนาดแท็บเล็ตในหน้าที่กำหนด ตรวจเมนู ฟอร์ม ค้นหา/กรอง เลือกชั้น สถานะไม่มีข้อมูล ข้อผิดพลาด การลองใหม่ และการป้องกันกดส่งซ้ำ

ชุดทดสอบนี้ใช้ **API จำลอง** และ token ทดสอบ จึงไม่ต้องเปิด Backend และไม่ยืนยันการเข้าสู่ระบบหรืออัปโหลดจริงผ่านเว็บ ตรวจการบันทึกลง PostgreSQL ด้วย [Backend integration tests](../backend/README.md#testing) และตรวจเว็บกับ API/บริการอัปโหลดจริงแยกเมื่อเผยแพร่เดโม

ภาพหน้าจอและ trace เมื่อทดสอบไม่ผ่านอยู่ใน `test-results/` ซึ่งไม่ถูก commit บน GitHub Actions จะมี HTML report และไฟล์ผลทดสอบให้ดาวน์โหลดเป็น artifact เป็นเวลา 7 วัน

## Build และเปิดแบบไม่ใช้ dev server

```sh
npm run build -- --webpack
npm start
```

`npm start` เรียก `node scripts/start.cjs` ใช้พอร์ต **3001** เมื่อไม่ได้กำหนด `PORT` และรับ `PORT`/`HOST` จาก environment ของเครื่องหรือโฮสต์

| ตัวแปร | ใช้เมื่อใด |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | กำหนดก่อน build ให้เป็น URL ของ API พร้อม `/api/v1` |
| `PORT` | พอร์ตที่โฮสต์จัดให้; ในเครื่องใช้ค่าเริ่มต้น 3001 |
| `HOST` | ที่อยู่สำหรับรับการเชื่อมต่อ เช่น `127.0.0.1` ในเครื่อง หรือ `0.0.0.0` บนโฮสต์ |

หากเปลี่ยน `NEXT_PUBLIC_API_URL` ต้อง build ใหม่ก่อนเปิด เพราะค่านี้ถูกฝังในไฟล์ที่ส่งไปเบราว์เซอร์ เว็บออนไลน์ต้องใช้ API URL ที่เครื่องผู้ชมเข้าถึงได้ และ Backend ต้องอนุญาต origin ของเว็บนั้นผ่าน `CORS_ORIGINS` ดู [คู่มือเผยแพร่เดโม](../docs/deployment.md)
