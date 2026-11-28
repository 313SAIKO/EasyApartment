import Link from "next/link";

export default function NotFound() {
  return (
    <main className="ea-panel mx-auto my-12 max-w-lg space-y-4 text-center">
      <h1 className="text-2xl font-bold">ไม่พบหน้าที่ต้องการ</h1>
      <p>ลิงก์อาจไม่ถูกต้องหรือหน้านี้ถูกย้ายแล้ว</p>
      <Link href="/" className="ea-btn ea-btn-primary">
        กลับหน้าหลัก EasyApartment
      </Link>
    </main>
  );
}
