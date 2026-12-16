# แล็บเครือข่าย: Firewall แบ่งโซน, SIEM และการสแกนช่องโหว่

แล็บนี้วาง EasyApartment แบบระบบขององค์กรจริง แต่ละส่วนอยู่คนละโซนหลัง firewall ทุกครั้งที่ firewall ทิ้ง packet และทุกเหตุการณ์ความปลอดภัยของแอปจะถูกส่งไปที่ Wazuh (SIEM) ทดสอบโดยจำลองการโจมตีจากภายนอกและจากเครื่องที่ถูกเจาะ แล้วตรวจว่า Wazuh แจ้งเตือนครบหรือไม่ จากนั้นสแกนช่องโหว่ด้วย Nmap, Nuclei และ OWASP ZAP ผู้ดูแลเข้าหน้า SIEM ได้ผ่าน WireGuard VPN เท่านั้น

ทุกอย่างเป็นโค้ดอยู่ใน [`lab/`](../../lab/) และสร้างใหม่ได้ด้วยคำสั่งไม่กี่คำสั่ง (ดูหัวข้อ "รันแล็บ")

## ผลโดยสรุป

| ด้าน | ผล |
| --- | --- |
| Firewall | ปิดทุกเส้นทางระหว่างโซนเป็นค่าเริ่มต้น เปิดไว้ 5 เส้นทาง Nmap จากอินเทอร์เน็ตเจอพอร์ต TCP เปิดแค่ 2 จาก 65,535 |
| การเข้าถึงของผู้ดูแล | Wazuh dashboard เข้าได้ผ่าน WireGuard VPN เท่านั้น ถ้าเข้าโดยไม่ผ่าน VPN จะถูก drop และแจ้งเตือน |
| การแยกโซน | เว็บเซิร์ฟเวอร์ที่ถูกเจาะเข้าฐานข้อมูลและ SIEM ไม่ได้ API เข้าได้เฉพาะ PostgreSQL |
| การตรวจจับ | จำลองการโจมตี 9 ขั้น Wazuh แจ้งเตือนครบ **14 กฎ** พร้อมรหัส MITRE ATT&CK |
| สแกนช่องโหว่ | ไม่พบระดับ High หรือ Critical ระดับ Medium เรื่อง CSP 3 รายการแก้แล้วด้วย nonce ระดับ Low พบ 5 รายการ: แก้แล้ว 4 และ 1 รายการไม่เปิดโดยตั้งใจ (COEP) |

## สถาปัตยกรรม

```mermaid
flowchart LR
  subgraph outside["outside 10.10.0.0/24 (อินเทอร์เน็ต)"]
    attacker["attacker .100<br/>Nmap, Nuclei, ZAP"]
    host["Docker host .1"]
    admin["admin .110<br/>WireGuard 10.10.50.2"]
  end
  fw{{"firewall .2<br/>nftables + ulogd + rsyslog<br/>WireGuard wg0 10.10.50.1"}}
  subgraph dmz["dmz 10.10.10.0/24"]
    web["web .10<br/>Next.js"]
    api["api .11<br/>NestJS + log shipper"]
  end
  subgraph data["data 10.10.20.0/24"]
    db[("PostgreSQL .10")]
  end
  subgraph siem["siem 10.10.40.0/24"]
    manager["Wazuh manager .10"]
    indexer["indexer .11"]
    dashboard["dashboard .12"]
  end
  attacker -- "3000, 3001" --> fw
  host -- "8000, 8001" --> fw
  fw --> web & api
  api -- "5432" --> fw --> db
  api -- "syslog 514/udp" --> fw --> manager
  fw -- "drop log 514/udp" --> manager
  admin -. "WireGuard 51820/udp" .-> fw
  fw -- "5601 จาก 10.10.50.0/24 เท่านั้น" --> dashboard
```

**เส้นทางเครือข่าย:** แต่ละโซนเป็น Docker network และทุก workload ต้องส่ง traffic ผ่าน firewall ระบบใช้ container เล็ก ๆ ถือ network namespace ให้แต่ละแอป ทำหน้าที่ตั้ง default route ไปที่ firewall แบบเดียวกับ pause container ของ Kubernetes container ของแอปจึงไม่ต้องได้สิทธิ์เครือข่ายเพิ่ม และยังรันเป็น non-root, read-only, ไม่มี capability เหมือนเดิม

**IP ต้นทาง:** firewall ทำ DNAT โดยไม่ SNAT ทำให้ API และ Wazuh เห็น IP จริงของผู้โจมตี (10.10.0.100) ซึ่งจำเป็นต่อกฎที่นับตาม IP

## นโยบาย Firewall

ไฟล์ [`lab/firewall/ruleset.nft`](../../lab/firewall/ruleset.nft) ตั้งค่าเริ่มต้นเป็น drop ทั้ง input และ forward

| # | จาก | ไป | พอร์ต | เหตุผล |
| --- | --- | --- | --- | --- |
| 1 | อินเทอร์เน็ต | เว็บ, API (ผ่าน DNAT) | 3001, 3000 | บริการที่เปิดให้ผู้ใช้ |
| 2 | ผู้ดูแลผ่าน WireGuard (10.10.50.0/24) | Wazuh dashboard | 5601 | ต้องมี key ของ VPN ส่วนอินเทอร์เน็ตและเครื่อง host ถูก drop |
| 3 | API | PostgreSQL | 5432 | เฉพาะ API ไม่รวมเว็บ |
| 4 | API (log shipper) | Wazuh manager | 514/udp | ส่ง security log |
| 5 | Firewall | Wazuh manager | 514/udp | ส่ง drop log (output chain) |

ตัว firewall เปิดรับแค่ WireGuard (51820/udp) ซึ่งไม่ตอบ packet ที่ไม่มี key ที่ถูกต้อง การเข้าพอร์ตจัดการระบบ (5601, 8443, 55000) โดยไม่ผ่าน VPN ถูกบันทึกแยกด้วย prefix `mgmt-no-vpn`

ทุก packet ที่ถูก drop ถูกบันทึกพร้อม prefix บอกทิศทาง ได้แก่ `input`, `mgmt-no-vpn`, `outside->inside`, `dmz->data`, `egress` และ `internal` ข้อมูลไหลเป็น NFLOG → ulogd (JSON) → rsyslog → Wazuh

## VPN สำหรับผู้ดูแล (WireGuard)

Firewall เป็น WireGuard server (`wg0` 10.10.50.1) ส่วน `lab/setup.sh` สร้างคู่ key แบบ X25519 และ preshared key สำหรับ peer 2 ตัว:

| Peer | IP ใน VPN | ไฟล์ตั้งค่า |
| --- | --- | --- |
| container `admin` ในโซน outside | 10.10.50.2 | `lab/.generated/wg/admin-container.conf` |
| เครื่องที่รัน Docker Desktop ผ่านแอป WireGuard | 10.10.50.3 | `lab/.generated/wg/windows-admin.conf` (endpoint `127.0.0.1:51820`) |

Client ส่งเฉพาะ 10.10.40.0/24 เข้า tunnel (split tunnel) และ firewall อนุญาตเฉพาะ 10.10.50.0/24 → dashboard:5601 ซึ่งต่อกันได้จริงแล้ว ส่วนผู้โจมตีที่ไม่มี key ถูก drop ทั้งทางพอร์ตของ firewall และทางที่ยิงตรงไปที่ IP ของ dashboard

## การตรวจจับ

กฎอยู่ที่ [`lab/wazuh/rules/local_rules.xml`](../../lab/wazuh/rules/local_rules.xml) และ decoder อยู่ที่ [`lab/wazuh/decoders/local_decoder.xml`](../../lab/wazuh/decoders/local_decoder.xml) ผลด้านล่างมาจากการรัน `lab/run-attacks.sh` เมื่อ 1 ธ.ค. 2569 ([alerts.json](../../lab/results/alerts.json), [simulation.json](../../lab/results/simulation.json))

| ขั้น | สิ่งที่ทำ | กฎที่แจ้งเตือน | Level | MITRE |
| --- | --- | --- | --- | --- |
| 1 | Nmap สแกน 200 พอร์ตของ firewall | 100201 inbound drop ×368 แล้ว **100202 port scan** ×28 | 3 → 10 | T1046 |
| 2 | เดารหัส admin 6 ครั้ง | 100101 ×4 แล้ว **100102 password guessing** และ **100105 rate limit** | 5 → 10, 8 | T1110 |
| 3 | เข้าสู่ระบบด้วยรหัสผู้เช่าที่ถูกขโมย จาก IP เดิม | **100104 sign-in หลังการเดารหัส** | 12 | T1110, T1078 |
| 4 | ใช้ refresh token ที่ถูกหมุนไปแล้วซ้ำ | **100106 token replay** | 10 | T1550 |
| 5 | refresh โดยไม่มี header กัน CSRF | **100107** | 8 | |
| 6 | อัปโหลด SVG ที่มีสคริปต์ โดยตั้งชื่อเป็น `photo.png` | **100110 disguised file** | 10 | T1190 |
| 7 | ใช้ token ผู้เช่าเรียก endpoint ของผู้ดูแล 9 ครั้ง | 100108 ×8 แล้ว **100109 privilege probing** | 5 → 10 | T1069 |
| 8 | เว็บเซิร์ฟเวอร์ (DMZ) ต่อ PostgreSQL | **100203 lateral movement** ×3 | 12 | T1021 |
| 9 | API ออกอินเทอร์เน็ต | **100204 egress** ×7 | 10 | T1041 |
| 10 | ผู้โจมตีเข้า dashboard โดยไม่ผ่าน VPN (รวมการชนพอร์ต 5601/8443 ตอน scan) | **100206 management without VPN** ×7 | 8 | T1133 |

> หลังการรันรอบนี้ API เปลี่ยนให้เพิกถอน session เมื่อ token ถูกใช้ซ้ำ (F-11) ขั้นที่ 4 ใน `simulate.mjs` จึงย้ายไปท้ายสคริปต์และหมุน token สองครั้งก่อนใช้ซ้ำ ยังไม่ได้รันแล็บซ้ำหลังการเปลี่ยนนี้

ทุกขั้นถูกบล็อกจริง: ได้ 429, 403, 400 หรือ timeout ที่ firewall ส่วน Wazuh บันทึกทั้งเหตุการณ์และ IP ต้นทาง ในขั้นเดียวกัน container `admin` ที่ต่อ WireGuard เปิด dashboard ได้ (HTTP 302 ไปหน้า login)

ยังมีกฎที่เขียนไว้แต่ไม่ได้อยู่ในการจำลองรอบนี้ ได้แก่ 100111 (admin รีเซ็ตรหัสผู้เช่า), 100112 (สร้างบัญชี admin ใหม่) และ 100205 (Wazuh เช็กอัปเดตแล้วถูก drop ซึ่งเป็นพฤติกรรมปกติ จึงตั้ง level 3 เพื่อลดสัญญาณรบกวน) ทั้งหมดผ่านการตรวจด้วย `wazuh-logtest`

## การสแกนช่องโหว่ (VA)

ผลอยู่ใน [`lab/results/va/`](../../lab/results/va/) และรันซ้ำได้ด้วย `lab/run-scans.sh`

**Nmap**

| มุมมอง | ผล |
| --- | --- |
| อินเทอร์เน็ต → firewall ครบทุกพอร์ต TCP | เปิด 3000, 3001 ส่วน 65,533 พอร์ต filtered |
| เว็บ (DMZ) → data และ SIEM | ทุกพอร์ต filtered รวมถึง 5432 |
| API (DMZ) → data และ SIEM | เปิดเฉพาะ 10.10.20.10:5432 ที่เหลือ filtered |

**Nuclei 3.11** พบเฉพาะระดับ info ได้แก่ header ที่ไม่ได้ตั้ง (COOP, COEP, CORP, HSTS, `X-Permitted-Cross-Domain-Policies`), CSP ที่ไม่มี `script-src`, การตรวจว่าใช้ Next.js และการพบฟอร์ม

**OWASP ZAP 2.17 baseline (passive)** สแกนหน้าเว็บ

| ระดับ | รายการ | ก่อน | หลังแก้ |
| --- | --- | --- | --- |
| Medium | CSP: wildcard, `script-src`/`style-src` แบบ `unsafe-inline` | พบ | **แก้แล้ว** CSP สร้างใหม่ทุกคำขอพร้อม nonce ใน `frontend/src/proxy.ts` |
| Low | Server เปิดเผย `X-Powered-By: Next.js` | พบ | **แก้แล้ว** (`poweredByHeader: false`) |
| Low | ไม่มี Cross-Origin-Opener-Policy | พบ | **แก้แล้ว** (`same-origin`) |
| Low | ไม่มี Cross-Origin-Resource-Policy | พบ | **แก้แล้ว** (`same-origin`) |
| Low | Big redirect ที่ `/` | พบ | **แก้แล้ว** ใช้ redirect ใน `next.config.ts` ซึ่งตอบกลับโดยไม่มี HTML body |
| Low | ไม่มี Cross-Origin-Embedder-Policy | พบ | ไม่เปิด เพราะ `require-corp` จะทำให้รูปจาก Cloudinary โหลดไม่ได้ |

ผลสแกนรอบสุดท้ายอยู่ที่ [`zap-after-csp.json`](../../lab/results/va/zap-after-csp.json): ไม่มีระดับ Medium เหลือ ส่วนระดับ Low เหลือเฉพาะ COEP นอกจากนี้ได้ทดสอบเข้าสู่ระบบในแล็บผ่าน API จริง แล้วเปิดหน้าผู้ดูแล 6 หน้า ไม่พบการละเมิด CSP เลย และ Playwright ตรวจทั้ง 16 หน้าทุกครั้งที่รัน CI

**CSP ที่ใช้:** `script-src 'self' 'nonce-…' 'strict-dynamic'`, `style-src 'self' 'nonce-…'`, `connect-src` เฉพาะ API, `img-src` เฉพาะ Cloudinary และรูป QR ตัวอย่าง ทุกหน้าจึงต้อง render ทีละคำขอ เพราะ nonce ต้องไม่ซ้ำกัน

**HSTS:** แล็บใช้ HTTP ภายในเครื่อง ส่วนเดโมบน Render เป็น HTTPS และ API ส่ง HSTS ผ่าน helmet อยู่แล้ว

## ปัญหาที่เจอระหว่างสร้าง

1. **macvlan ไม่มี default route** แผนแรกให้ firewall เป็น gateway ของ network แบบ macvlan แต่ Docker ไม่ใส่ default route ให้ network ที่ไม่มี parent interface จึงเปลี่ยนมาใช้ container ถือ namespace ซึ่งตั้ง route ไปที่ firewall เอง
2. **Docker masquerade ซ้ำบน bridge** หลัง DNAT แล้ว API ไม่ตอบกลับ ใช้ `nft monitor trace` ตรวจทั้งใน firewall และบน host จนพบว่า host มองเห็นเฟรมที่ผ่าน bridge (br_netfilter) กฎ `-s 10.10.0.0/24 ! -o br-outside -j MASQUERADE` ของ Docker จึงแปลง source ของ packet ที่ firewall DNAT แล้วซ้ำอีกรอบ API เลยตอบกลับไปหา host แก้โดยปิด `enable_ip_masquerade` ของทุกโซน
3. **Port forwarder ของ Docker Desktop** เชื่อมต่อจาก host เข้ามาทาง data zone และ host ยังมีกฎ masquerade สำหรับ source ที่เป็นของตัวเอง (`src-type LOCAL`) firewall จึงต้องรับพอร์ตที่ publish จาก `.1` ของทุก bridge แล้ว SNAT traffic ของผู้ดูแลเป็น IP ของ firewall เอง ส่วน traffic จากอินเทอร์เน็ตยังเห็น IP จริงเหมือนเดิม
4. **JSON ใน syslog** decoder `json` ของ Wazuh รับเฉพาะ log ที่ขึ้นต้นด้วย `{` จึงเขียน decoder ที่ผูกกับชื่อโปรแกรม `easyapartment-*` ให้ใช้ `JSON_Decoder` กับข้อความหลัง header
5. **Git Bash แปลง path** `/usr/share/...` ถูกแปลงเป็น path ของ Windows ตอนเรียก `docker run` แก้ด้วย `MSYS_NO_PATHCONV=1`

## รันแล็บ

ต้องมี Docker Desktop (RAM ว่างประมาณ 8GB), Node.js และ Bash (Git Bash บน Windows)

```sh
bash lab/setup.sh                                     # ครั้งแรก: secret สุ่ม, ใบรับรอง, ไฟล์ผู้ใช้ Wazuh
docker compose -f lab/docker-compose.yml up -d --build
bash lab/run-attacks.sh                               # จำลองการโจมตีแล้วสรุป alert
bash lab/run-scans.sh                                 # Nmap, Nuclei, ZAP
docker compose -f lab/docker-compose.yml down         # หยุด เพิ่ม -v เพื่อลบข้อมูล
```

| บริการ | URL |
| --- | --- |
| เว็บ | http://localhost:8001 |
| API | http://localhost:8000/api/v1 |
| Wazuh dashboard | https://10.10.40.12:5601 ผ่าน VPN เท่านั้น: import `lab/.generated/wg/windows-admin.conf` ในแอป WireGuard แล้วเปิด tunnel ผู้ใช้ `admin` รหัสอยู่ที่ `INDEXER_PASSWORD` ใน `lab/.env` หรือใช้ container ด้วย `docker compose -f lab/docker-compose.yml --profile admin up -d` |

`lab/setup.sh` สร้างรหัสผ่านของ Wazuh ทุกตัวแบบสุ่ม และตัดบัญชีตัวอย่างของ upstream ที่รหัสเผยแพร่อยู่แล้วออก (`kibanaro`, `logstash`, `readall`, `snapshotrestore`) ไฟล์ `lab/.env` และ `lab/.generated/` ไม่ถูก commit

## ข้อจำกัด

- ใช้ Docker network แทน VM และใช้ nftables แทน firewall เชิงพาณิชย์ หลักการเดียวกับ FortiGate หรือ Palo Alto (โซน, policy, VIP/DNAT, log) แต่ไม่มีหน้า GUI หรือฟีเจอร์ NGFW อย่าง IPS หรือ app-ID
- VPN ทดสอบแล้วด้วย container `admin` เท่านั้น ส่วนไฟล์สำหรับแอป WireGuard บน Windows สร้างไว้แล้วแต่ยังไม่ได้ทดสอบ
- เครื่อง Docker host อยู่ทุก bridge (`.1`) จึงเข้าถึงทุกโซนได้โดยตรง ถือเป็นเครื่องผู้ดูแลที่เชื่อถือได้
- Container ยังใช้ DNS ภายในของ Docker ซึ่งไม่ได้ผ่าน firewall
- แล็บไม่มีอินเทอร์เน็ต ระหว่างใช้งาน Wazuh จึงปิดการโหลดฐานข้อมูลช่องโหว่ (vulnerability detection) และการอัปโหลดรูปไป Cloudinary ใช้ไม่ได้ในแล็บ
- การสแกน ZAP เป็นแบบ passive (baseline) ยังไม่ได้ทำ active scan หรือสแกนแบบเข้าสู่ระบบ
- ทดสอบบน Windows 11 + Docker Desktop 29.8 เท่านั้น
