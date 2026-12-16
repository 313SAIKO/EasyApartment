# บันทึกเหตุการณ์ด้านความปลอดภัย

API เขียนเหตุการณ์ด้านความปลอดภัยเป็น JSON บรรทัดละหนึ่งเหตุการณ์ออกทาง stdout ระบบที่เก็บ log ได้แก่ Render, `docker logs` หรือ agent ของ SIEM เช่น Wazuh รับไปใช้ได้ทันทีโดยไม่ต้องแปลงรูปแบบ ทุกบรรทัดมี `"log_type":"security"` จึงแยกออกจาก log อื่นได้ง่าย

โค้ดอยู่ที่ [`backend/src/security/`](../../backend/src/security/) มีเทสต์ใน `security-log.service.spec.ts`, `resource-access.spec.ts` และ `prisma/verify-app.cjs`

## ตัวอย่าง

```json
{"timestamp":"2026-12-01T07:27:12.079Z","log_type":"security","event":"auth.refresh.failure","outcome":"failure","severity":"medium","request_id":"ff283645-83cc-4aa7-bac3-98d93093e5b0","source_ip":"203.0.113.7","method":"POST","path":"/api/v1/auth/refresh","user_id":"dd7da8c3-3f82-4d92-b1f3-5adfff486135","reason":"token_reuse"}
```

## ฟิลด์

| ฟิลด์ | ความหมาย |
| --- | --- |
| `timestamp` | เวลาแบบ ISO 8601 (UTC) |
| `event`, `outcome`, `severity` | ชื่อเหตุการณ์, `success` หรือ `failure`, และระดับ `info`/`low`/`medium` |
| `request_id` | รหัสคำขอ ตรงกับ header `X-Request-Id` ในคำตอบ ใช้เทียบกับรายงานจากผู้ใช้ได้ |
| `source_ip` | IP ของผู้ส่งคำขอ อ่านจาก `X-Forwarded-For` เฉพาะเมื่อตั้ง `TRUST_PROXY` |
| `method`, `path` | HTTP method และ path ไม่รวม query string |
| `user_id`, `role` | ผู้ใช้ที่เข้าสู่ระบบ หรือบัญชีที่ถูกพยายามเข้าใช้ |
| `target_user_id` | บัญชีที่ผู้ดูแลสร้างหรือรีเซ็ตรหัส |
| `reason` | สาเหตุของเหตุการณ์ ดูตารางด้านล่าง |
| `email_hash` | HMAC-SHA256 ของอีเมลที่พิมพ์ตอนเข้าสู่ระบบไม่สำเร็จ (16 ตัวอักษร) ใช้เชื่อมโยงความพยายามกับบัญชีเดียวกันได้ |
| `status` | HTTP status ของเหตุการณ์ที่บันทึกจาก middleware |

## เหตุการณ์

| เหตุการณ์ | ระดับ | reason | เมื่อไร และควรดูอะไร |
| --- | --- | --- | --- |
| `auth.login.failure` | low | `unknown_email`, `wrong_password` | เข้าสู่ระบบไม่สำเร็จ ถ้า IP เดียวผิดหลายครั้ง อาจเป็นการเดารหัส ถ้าหลาย IP ใช้ `email_hash` เดียวกัน อาจเป็นการโจมตีบัญชีนั้น |
| `auth.login.success` | info | | เข้าสู่ระบบสำเร็จ ถ้าตามหลังความล้มเหลวหลายครั้ง ควรตรวจสอบ |
| `auth.refresh.failure` | medium | `token_reuse` | refresh token ที่ถูกหมุนไปแล้วถูกใช้ซ้ำหลังช่วงผ่อนผัน 30 วินาที หรือเก่ากว่ารุ่นก่อนหน้า อาจเป็น token ที่ถูกขโมย ระบบเพิกถอน session นั้นทันที (ดู F-11) |
| | | `session_replaced` | token จากการเข้าสู่ระบบครั้งก่อน ซึ่งมีการเข้าสู่ระบบใหม่มาแทนแล้ว เช่น จากอีกเครื่อง session ใหม่ไม่ถูกกระทบ |
| | | `session_revoked` | token จาก session ที่ logout หรือเปลี่ยนรหัสไปแล้ว |
| | | `concurrent_refresh` | token ถูกเปลี่ยนระหว่างดำเนินการทั้งสองรอบ พบได้ยาก เพราะคำขอพร้อมกันตามปกติได้ token ใหม่ตัวเดียวกัน |
| | | `missing_csrf_header` | ไม่มี `X-Requested-With` อาจเป็นฟอร์มจากเว็บอื่น (CSRF) |
| `auth.refresh.success` | info | | ต่อ session สำเร็จ เกิดทุกครั้งที่โหลดหน้า |
| | | `grace_reissue` | คืน token ใหม่ตัวเดิมภายใน 30 วินาที เพราะเบราว์เซอร์อาจไม่ได้รับคำตอบแรก ถ้า `source_ip` ต่างจากคำขอก่อนหน้า ควรตรวจสอบ |
| `auth.logout` | info | | ออกจากระบบ |
| `auth.password.changed` | info | | ผู้ใช้เปลี่ยนรหัสผ่าน ทุก session เดิมถูกเพิกถอน |
| `auth.password.change_failed` | low | `wrong_current_password`, `invalid_new_password` | เปลี่ยนรหัสไม่สำเร็จ ถ้าใส่รหัสเดิมผิดบ่อย อาจเป็น session ที่ถูกยึดและกำลังเดารหัส |
| `admin.user.created` | info | `role:tenant` หรือ `role:admin` | ผู้ดูแลสร้างบัญชี ควรตรวจทุกครั้งที่สร้างบัญชี admin |
| `admin.password.reset` | medium | | ผู้ดูแลออกรหัสชั่วคราวให้ผู้เช่า การรีเซ็ตข้ามรหัสเดิม จึงควรตรวจย้อนได้ทุกครั้ง |
| `access.denied` | medium | | ได้ 403 จาก route ใดก็ตาม ถ้าผู้ใช้คนเดียวโดนบ่อย อาจกำลังไล่ลองสิทธิ์ |
| `rate_limit.exceeded` | medium | | ได้ 429 โควตา 5 ครั้ง/นาทีของการเข้าสู่ระบบ หรือ 120 ครั้ง/นาทีทั่วไปหมดแล้ว |
| `upload.rejected` | medium | `not_an_image`, `too_large` | ไฟล์ที่ไม่ใช่รูปจริงแม้ตั้งชื่อเป็น `.png` หรือไฟล์ใหญ่เกิน 5MB |

ระบบไม่บันทึก 401 ทั่วไป เพราะส่วนใหญ่เป็น access token ที่หมดอายุตามปกติ และจะทำให้ log มีแต่สัญญาณรบกวน

## ข้อมูลที่ไม่บันทึก

ระบบไม่บันทึกรหัสผ่าน รหัสชั่วคราว access token, refresh token, cookie, เนื้อหาไฟล์ query string หรืออีเมลตรง ๆ เทสต์ integration ตรวจซ้ำทุกครั้งว่าค่าเหล่านี้ไม่ปรากฏใน log

`email_hash` เป็น HMAC ที่ใช้คีย์ของ server จึงไม่สามารถนำรายชื่ออีเมลมาแฮชเพื่อย้อนหาได้ ส่วน `source_ip` และ `user_id` ยังเป็นข้อมูลส่วนบุคคล ควรกำหนดระยะเวลาเก็บ log และจำกัดผู้ที่เข้าถึงได้

## การตั้งค่า

| ตัวแปร | ค่า |
| --- | --- |
| `SECURITY_LOG` | ตั้งเป็น `off` เพื่อปิด ส่วนใน Jest ระบบปิดให้อัตโนมัติ |
| `SECURITY_LOG_KEY` | คีย์สำหรับ `email_hash` ถ้าไม่ตั้ง ระบบสร้างคีย์จาก `JWT_ACCESS_SECRET` ควรตั้งแยกถ้าต้องการเชื่อมโยงข้ามช่วงที่หมุน JWT secret |

## ตัวอย่างกฎตรวจจับ

- `auth.login.failure` จาก `source_ip` เดียวกัน 5 ครั้งใน 1 นาที แล้วตามด้วย `rate_limit.exceeded` → การเดารหัส
- `auth.login.failure` ที่มี `email_hash` เดียวกันจากมากกว่า 3 IP ใน 10 นาที → การเดารหัสแบบกระจาย IP (ยังไม่มีการจำกัดต่อบัญชี ดู O-5)
- `auth.refresh.failure` ที่เป็น `token_reuse` → session ถูกเพิกถอนแล้ว ให้ตรวจว่า `user_id` นั้นถูกขโมย token หรือไม่
- `access.denied` จาก `user_id` เดียวกัน 10 ครั้งใน 5 นาที → การไล่ลองสิทธิ์
- `upload.rejected` ที่เป็น `not_an_image` → ไฟล์ปลอม ควรตรวจผู้ใช้คนนั้น
