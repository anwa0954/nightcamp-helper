# ⛺ Night Camp Smart Assistant (`nightcamp-helper`)

ผู้ช่วยเล่นเกมอัตโนมัติบนเบราว์เซอร์สำหรับเกม `https://play.nightcamp.app` พัฒนาในรูปแบบ Userscript (Tampermonkey) เชื่อมต่อระบบอัปเดตอัตโนมัติผ่าน GitHub และแจ้งเตือนผ่าน Telegram

## 🔗 ข้อมูล Repository & โครงสร้างโปรเจกต์
- **Owner:** `anwat0954`
- **Repository:** `nightcamp-helper` (Visibility: Public สำหรับระยะพัฒนา)
- **Branch:** `main`
- **Raw Script URL:** `https://raw.githubusercontent.com/anwat0954/nightcamp-helper/main/nightcamp-helper.user.js`
- **Current Version:** `v1.0.1`

---

## ✅ ฟีเจอร์ปัจจุบัน (ระยะที่ 1: พัฒนาและทดสอบ)
1. **Auto Revive & Alert (เกิดใหม่และแจ้งเตือน):**
   - ตรวจจับหน้าต่างตาย (`#p3fall`) หรือสถานะตาย (`p.dead` / `s.dead`)
   - ส่งเสียงเตือนผ่าน Web Audio API + ส่งข้อความแจ้งเตือนเข้า Telegram พร้อมระบุชื่อแมพและแชนแนล
   - กดปุ่มเกิดกลับค่าย (`#p3f-go`) อัตโนมัติ
2. **Auto Repair & Restock (ซ่อมของและเติมยาเมื่อกลับค่าย `camp`):**
   - เปิดหน้าต่างโรงซ่อม (`NC.CraftGo.open('repair')`) กดซ่อมทั้งหมด (`#cg-all`) และปิดหน้าต่าง (`#cg-close`)
   - เปิดหน้าต่างร้านลุงโกโก้ (`#qu-bcoco`) ตรวจสอบจำนวนยาแดง (`potRed < 20`) และยาฟ้า (`potBlue < 20`) หากเงิน (`coins > 500`) จะกดเพิ่มรายการ (`[data-cart="red"]`, `[data-cart="blue"]`) และกดยืนยันซื้อ (`[data-cgo="1"]`)
3. **Auto Return to Farm Map (กลับแมพเดิมและฟาร์มต่อ):**
   - บันทึกชื่อแมพฟาร์มเป้าหมายลงใน `localStorage` (`nc_bot_map`)
   - เมื่อจัดการธุระที่ค่ายเสร็จ จะสั่งวาร์ปกลับแมพเดิมผ่าน `NC.mapGo(targetMap)` หรือคลิกหมุด `.mw-pin[data-map="..."]`
   - ตรวจสอบและกดเปิดระบบ Auto-Farm ของเกม (`#af-onoff`) ให้ทำงานต่อเนื่อง
4. **Smart Channel Hop (ย้ายแชนแนลหนีคน):**
   - นับจำนวนผู้เล่นในแมพปัจจุบันจาก `NC.ONLINE.players` หรือ `NC.OnlineWorld.count`
   - รองรับการตั้งค่าขีดจำกัดจำนวนคน (2, 3, 4 คน หรือปิดการย้าย CH) บันทึกลง `localStorage` (`nc_bot_maxp`)
   - หากจำนวนคนเกินกำหนด จะเปิดหน้าต่าง `#chwin` (`NC.ChannelWin.open()`) และสลับไปแชนแนลอื่นที่ว่าง พร้อมแจ้งเตือนเข้า Telegram (รองรับคูลดาวน์ย้าย CH ทุก 5 นาที / 305 วินาทีของเกม)
5. **Secure Telegram Integration (ความปลอดภัยของรหัสลับ):**
   - แยกเก็บ `Bot Token` (`nc_tg_token`) และ `Chat ID` (`nc_tg_chatid`) ไว้ใน `localStorage` ฝั่งเครื่องผู้ใช้เท่านั้น ไม่บันทึกลงซอร์สโค้ดบน GitHub

---

## 🛠️ ข้อมูลโครงสร้าง DOM & ตัวแปรเกม (Technical Specs)
*(บันทึกไว้สำหรับใช้อ้างอิงและต่อยอดโค้ดในอนาคต หากย้ายแชทใหม่ให้แนบไฟล์นี้ไปพร้อมกับโค้ดล่าสุด)*

### 1. ตัวแปรระบบเกม (Window Globals)
- `window.__A` : เก็บ State หลักของตัวละครและระบบเกม
- `window.NC` : เก็บฟังก์ชันและโมดูลควบคุมเกม (`CraftGo`, `ChannelWin`, `mapGo`, `ONLINE`, `OnlineWorld`, `Net`)
- `window.__nc`, `window.__ncOnline` : ตัวแปรเสริมระบบออนไลน์

### 2. คีย์ข้อมูลสำคัญใน `window.__A`
- `s.mapId` : รหัสแมพปัจจุบัน (เช่น `'camp'` คือค่าย)
- `s.channelId` : หมายเลขแชนแนลปัจจุบัน
- `p.dead` / `s.dead` : สถานะการตายของตัวละคร (Boolean)
- `p.hp` : พลังชีวิตปัจจุบัน
- `p.coins` / `s.coins` : จำนวนเงินในตัว
- `p.potions`, `p.potionsM`, `p.potionsL` : จำนวนยาแดง (HP) ขนาดเล็ก กลาง ใหญ่
- `p.spPotions`, `p.spPotionsM`, `p.spPotionsL` : จำนวนยาฟ้า (SP) ขนาดเล็ก กลาง ใหญ่

### 3. รายชื่อ ID และ Selector สำคัญในหน้าเว็บ (DOM)
- **ระบบตาย/เกิดใหม่:**
  - กล่องหน้าต่างตาย: `#p3fall`
  - ปุ่มกดเกิดกลับค่าย: `#p3f-go`
- **ระบบออโต้ฟาร์ม:**
  - กล่องควบคุมออโต้: `#autofarm` (สถานะเปิดจะมี class `.on`)
  - ปุ่มเปิด/ปิดออโต้: `#af-onoff`
  - หน้าต่างประหยัดพลังงาน: `#af-psave`, `#af-psave-go`, `#af-psave-auto`
- **ระบบร้านขายยา (ลุงโกโก้):**
  - หน้าต่างร้านค้า: `#qu-bcoco`
  - ปุ่มเพิ่มยาแดงลงตะกร้า: `[data-cart="red"]`
  - ปุ่มเพิ่มยาฟ้าลงตะกร้า: `[data-cart="blue"]`
  - ปุ่มยืนยันการซื้อ: `[data-cgo="1"]`
- **ระบบซ่อมของ / โรงตีเหล็ก:**
  - หน้าต่างหลัก: `#craftgo`
  - แท็บซ่อมของ: `#cg-grp-camp` / `[data-cgpage="repair"]`
  - ปุ่มซ่อมทั้งหมด: `#cg-all`
  - ปุ่มปิดหน้าต่าง: `#cg-close`
- **ระบบย้ายแชนแนล (Channel):**
  - หน้าต่างเลือก CH: `#chwin`
  - รายการแชนแนล: `#chw-list` (รายการข้างในเป็น `button` หรือ `.chw-row` โดยช่องปัจจุบันมี class `.on` หรือ `.cur`)
  - ปุ่มปิดหน้าต่าง CH: `#chw-x`
- **ระบบแผนที่และกระเป๋า:**
  - หน้าต่างแผนที่: `#mapwin`
  - ข้อความบอกแมพปัจจุบัน: `#mw-where`
  - หมุดวาร์ปแมพ: `#mw-pins` / `.mw-pin[data-map="ชื่อแมพ"]`
  - หน้าต่างกระเป๋า: `#inv`
  - น้ำหนักกระเป๋า: `#iv-weight`, `#iv-weight-t`
  - ปุ่มขายของทั้งหมด: `#iv-sellall`

---

## 🔄 วิธีอัปเดตสคริปต์ (Workflow การทำงานร่วมกับ AI)
1. **แจ้งอาการ/ฟีเจอร์ใหม่:** ทดสอบรันในเกม หากพบจุดที่กดไม่ติดหรือต้องการเพิ่มฟีเจอร์ ให้แจ้งรายละเอียดหรือรันสคริปต์สแกนส่งให้ AI
2. **รับโค้ดเวอร์ชันใหม่:** AI จะส่งไฟล์ `.txt` ฉบับเต็มที่ขยับเลข `@version` แล้ว (เช่น `1.0.2`)
3. **อัปเดตบน GitHub:** กด Edit ไฟล์ `nightcamp-helper.user.js` บน GitHub นำโค้ดใหม่วางทับแล้วกด Commit changes
4. **อัปเดตเข้าเบราว์เซอร์:** เปิด Tampermonkey Dashboard > กด Check for userscript updates > รีเฟรชหน้าเกม

---

## 🚀 แผนการพัฒนาในอนาคต (ระยะที่ 2: ระบบปล่อยเช่า Commercial)
เมื่อฟีเจอร์ทั้งหมดเสถียร 100% จะปรับโครงสร้างเพื่อรองรับการปล่อยเช่าดังนี้:
1. **Code Protection:** เปลี่ยน GitHub Repository เป็น **Private** และย้ายลอจิกการทำงานหลักไปรันบน Serverless Backend (เช่น Cloudflare Workers / Vercel) พร้อมทำ JavaScript Obfuscation ฝั่งหน้าบ้าน
2. **License & Auth System:** เชื่อมต่อฐานข้อมูล (Supabase / Firebase) เพื่อตรวจสอบ `License Key`, `วันหมดอายุ (Expire Date)`, และผูก `Device ID` ป้องกันการแชร์คีย์ข้ามเครื่อง
3. **Client Loader:** เปลี่ยน Userscript ที่แจกให้ลูกค้าเป็นเพียงตัว Loader ขนาดเล็ก สำหรับกรอก Key ยืนยันสิทธิ์และดึงสคริปต์ตัวเต็มจากเซิร์ฟเวอร์มาทำงานแบบเรียลไทม์
