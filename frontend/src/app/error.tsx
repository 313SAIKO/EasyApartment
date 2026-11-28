"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main
      role="alert"
      className="ea-panel mx-auto my-12 max-w-lg space-y-4 text-center"
    >
      <h1 className="text-2xl font-bold">เปิดหน้านี้ไม่สำเร็จ</h1>
      <p>กรุณาลองใหม่ หากยังพบปัญหาให้กลับเข้าสู่ระบบอีกครั้ง</p>
      <button onClick={reset} className="ea-btn ea-btn-primary">
        ลองใหม่
      </button>
      <a href="/login" className="block underline">
        กลับเข้าสู่ระบบ
      </a>
    </main>
  );
}
