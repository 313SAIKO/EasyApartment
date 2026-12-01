# สกิลเฉพาะโปรเจกต์ EasyApartment

โปรเจกต์มีคู่มือเฉพาะ 10 สกิลจาก 7 แหล่ง และติดตั้ง UI UX Pro Max ต้นฉบับพร้อมฐานข้อมูลคำแนะนำและเครื่องมือค้นหาใน `.agents/skills/` คง PostgreSQL, Prisma, NestJS, Next.js และ API ปัจจุบัน ไม่เพิ่ม Better Auth, Stripe, Drizzle หรือบริการโฮสต์ใหม่

อ่านเฉพาะสกิลที่ตรงงาน เรียกด้วย `$ชื่อสกิล` หรือเลือกจากคำอธิบายตามปกติ สกิลใหม่จะพร้อมให้ค้นพบในเทิร์นถัดไป ส่วน AGENTS.md เชื่อมแผนที่นี้ไว้เพื่อให้ติดตามได้โดยตรง ไม่ต้องเปิดทุกตัวพร้อมกัน

| งาน | สกิลในโปรเจกต์ | ต้นทาง |
| --- | --- | --- |
| ออกแบบ/ปรับระบบหน้าจอ สี ตัวอักษร รูปแบบ และปฏิสัมพันธ์ | [ui-ux-pro-max](../.agents/skills/ui-ux-pro-max/SKILL.md) | nextlevelbuilder/ui-ux-pro-max-skill (ติดตั้ง bundle ต้นฉบับ) |
| สำรวจ/แก้ workflow เบราว์เซอร์และเขียน regression test | [easyapartment-browser-testing](../.agents/skills/easyapartment-browser-testing/SKILL.md) | Microsoft playwright-cli |
| รีวิว diff เรื่องสิทธิ์ session บิล และอัปโหลด | [easyapartment-security-review](../.agents/skills/easyapartment-security-review/SKILL.md) | Trail of Bits differential-review |
| Generate และดูแล SQL migration history | [easyapartment-prisma-cli](../.agents/skills/easyapartment-prisma-cli/SKILL.md) | Prisma prisma-cli |
| Queries, ownership, Decimal และ transactions | [easyapartment-prisma-client](../.agents/skills/easyapartment-prisma-client/SKILL.md) | Prisma prisma-client-api |
| SQL, indexes, query plans, pool และ locking | [easyapartment-postgres](../.agents/skills/easyapartment-postgres/SKILL.md) | Supabase supabase-postgres-best-practices |
| ความเร็ว React/Next.js และการโหลดข้อมูล | [easyapartment-react-performance](../.agents/skills/easyapartment-react-performance/SKILL.md) | Vercel vercel-react-best-practices |
| Keyboard, focus, forms, overflow และภาษาไทย | [easyapartment-web-accessibility](../.agents/skills/easyapartment-web-accessibility/SKILL.md) | Vercel web-design-guidelines |
| Critique, polish, harden และ adapt หน้าจอเดิม | [easyapartment-ui-polish](../.agents/skills/easyapartment-ui-polish/SKILL.md) | Impeccable |
| หาสาเหตุบั๊กจากหลักฐาน | [easyapartment-debugging](../.agents/skills/easyapartment-debugging/SKILL.md) | Superpowers systematic-debugging |
| ตรวจหลักฐานก่อนรายงานเสร็จ | [easyapartment-verification](../.agents/skills/easyapartment-verification/SKILL.md) | Superpowers verification-before-completion |

## ตัวอย่างการเลือกใช้

- ปรับ UI ทั้งระบบ: เริ่มจาก [ระบบดีไซน์ที่ทบทวนสำหรับ EasyApartment](../design-system/easyapartment/MASTER.md) แล้วใช้ ui-ux-pro-max ค้นเฉพาะข้อสงสัยใหม่ ใช้ ui-polish เมื่อเก็บรายละเอียดหน้าจอเดิม ไม่จำเป็นต้องอ่านคำแนะนำซ้ำทั้งสองชุด
- แก้บิลซ้ำ: debugging เพื่อ reproduce จากนั้น prisma-client สำหรับ transaction หรือ postgres สำหรับ constraint ตามสาเหตุ และ security-review เมื่อกระทบสิทธิ์
- ปรับ modal บนมือถือ: web-accessibility สำหรับ focus/keyboard หรือ ui-polish สำหรับ spacing/overflow ตามเป้าหมาย ใช้ browser-testing ตรวจพฤติกรรมที่แก้
- แก้ migration: prisma-cli เป็นหลัก เพิ่ม postgres เฉพาะผลต่อ SQL/locks ไม่เปลี่ยน ORM หรือสร้างฐานข้อมูลใหม่โดยอัตโนมัติ
- ทุกรอบสรุปงาน: ใช้หลักฐานตาม verification โดยไม่รันชุดเดิมซ้ำทุกข้อความ

## ขอบเขตการปรับจากต้นทาง

- ยึดเวอร์ชันใน lockfile ของโปรเจกต์ จุดเริ่มต้นที่ตรวจคือ Prisma 7.10.1, Next 16.4.6, React 19.2.3 และ PostgreSQL 18 (อัปเกรดจาก Prisma 7.4.1 และ Next 16.1.6 เพื่อแก้ช่องโหว่เมื่อ 1 ธ.ค. 2026) ไม่ใช้ Prisma 8 setup หรือ init ใหม่ตามตัวอย่าง upstream
- รักษา NestJS JWT, RBAC, ownership, refresh rotation และ logout เดิม ตัวอย่าง Supabase Auth/RLS ต้องออกแบบเพิ่มให้ตรง UUID และ pooled connections ก่อนใช้
- Playwright CLI เป็นวิธีสำรวจเมื่อสภาพแวดล้อมอนุญาตเท่านั้น ไม่ได้เพิ่ม CLI package หรือ browser runtime เข้า dependencies; Playwright Test ของโปรเจกต์เป็น regression runner
- Impeccable ใช้เฉพาะแนวทางปรับ UI ไม่มี binary, downloader, live Apply, hooks หรือโหมดข้าม sandbox
- ไม่รับกฎให้ลบงานเดิม สร้าง worktree เสมอ แตก subagent เสมอ หรือหยุดถามเป็นระยะ กฎผู้ใช้และขอบเขตสิทธิ์ยังมีผล
- คู่มือเฉพาะ 10 ตัวเขียนใหม่เป็นเนื้อหาท้องถิ่น ส่วน ui-ux-pro-max เป็น bundle ต้นฉบับที่ตรวจและผูกกับ commit แล้ว ใช้ Python standard library ค้นในเครื่อง ไม่มีการติดตั้ง workflow framework ทั้งชุด

## การตรวจและปรับปรุง

`skills-lock.json` เก็บ repository, commit SHA, path และ hash ของ SKILL.md ต้นทางที่ดาวน์โหลดมาตรวจ พร้อม hash ของคู่มือที่ปรับไว้ สำหรับ ui-ux-pro-max เก็บ hash ทุกไฟล์ใน bundle รวม LICENSE ยกเว้น Python cache ลิงก์ต้นทางผูกกับ commit ไม่ใช้ main/latest ขณะเรียกสกิล

รันจาก root:

```sh
python scripts/validate_skills.py
```

ตัวตรวจใช้ Python standard library ตรวจ frontmatter แบบ plain หรือ JSON-quoted description ชื่อ/คำอธิบาย แผนที่ ลิงก์ใน Markdown และ hash ของไฟล์ที่ติดตาม ไม่ได้พิสูจน์ความถูกต้องของทุกคำแนะนำหรือการทำงานของแอป CI รันตัวตรวจแยกจาก backend/frontend

เมื่อแก้คู่มือ ให้ทบทวนการเลือกใช้และข้อจำกัด แล้วปรับ `local_sha256` ของรายการนั้นใน lock ให้ตรง เมื่ออัปเดตต้นทาง ให้ดาวน์โหลดที่ commit ใหม่ลงที่ชั่วคราว อ่านส่วนที่เกี่ยวข้องก่อนปรับคู่มือ และบันทึก commit/source hash ใหม่ ห้ามอัปเดตหรือรันสคริปต์ upstream อัตโนมัติ

การตรวจแอปต้องแยกผลชัดเจน: UI tests เดิมใช้ API จำลอง; backend test:e2e ใช้ PostgreSQL จริง แต่จำลอง Cloudinary และ throttling การเพิ่มสกิลครั้งนี้ไม่ได้ทำให้เกิด full-stack test suite ใหม่ และไม่ได้ยืนยันบริการภายนอก
