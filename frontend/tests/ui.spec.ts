import { test, expect, Page } from "@playwright/test";

const id = "11111111-1111-4111-8111-111111111111";
const tenant = {
  _id: id,
  email: "tenant-ui@example.invalid",
  role: "tenant",
  profile: {
    fullName: "ผู้เช่าทดสอบหน้าจอ",
    phone: "0800000001",
    avatar: null,
  },
};
const room = {
  _id: id,
  roomNumber: "101",
  floor: 1,
  roomType: "standard",
  status: "available",
  prices: 4000,
  monthlyPrice: 4000,
  amenities: ["แอร์"],
  furniture: ["แอร์"],
  lastMeterReading: { water: 10, electric: 100 },
  lastMeter: { water: 10, electric: 100 },
};
const contract = {
  _id: id,
  tenantId: tenant,
  roomId: room,
  type: "monthly",
  status: "active",
  startDate: "2026-01-01",
  endDate: "2027-01-01",
  createdAt: "2026-01-01",
  financials: { deposit: 4000, advancePayment: 0 },
};
const invoice = {
  _id: id,
  tenantId: tenant,
  roomId: room,
  billingPeriod: "2026-11",
  createdAt: "2026-11-01",
  amounts: {
    rent: 4000,
    waterTotal: 100,
    electricTotal: 800,
    serviceFee: 0,
    grandTotal: 4900,
  },
  payment: { status: "paid_pending_review", slipUrl: "", slipId: "test-slip-101" },
};
const maintenance = {
  _id: id,
  title: "แอร์ไม่เย็น",
  description: "เปิดแล้วไม่มีลมเย็น",
  priority: "medium",
  status: "pending",
  createdAt: "2026-11-01",
  reportedBy: tenant,
  roomId: room,
  images: [],
  repairLogs: [],
};

type Mode = "normal" | "empty" | "error";
async function setup(page: Page, role = "admin", mode: Mode = "normal") {
  let profile = { ...tenant, role };
  let currentContract = structuredClone(contract);
  const writes: { path: string; body: any }[] = [];
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace("/api/v1", "");
    const reply = (data: any, status = 200) =>
      route.fulfill({ status, json: data });
    if (path === "/auth/profile") return reply(profile);
    // The session is restored from the (mocked) httpOnly refresh cookie.
    if (path === "/auth/refresh") return reply({ access_token: "ui-test" });
    if (request.method() !== "GET") {
      const body = request
        .headers()
        ["content-type"]?.includes("application/json")
        ? request.postDataJSON()
        : {};
      writes.push({ path, body });
      if (path === "/users/me/profile") {
        profile = { ...profile, profile: { ...profile.profile, ...body } };
        return reply(profile);
      }
      if (path === `/contracts/${id}`) {
        currentContract = { ...currentContract, ...body };
        return reply(currentContract);
      }
      if (path === "/invoices") return reply(invoice, 201);
      if (path === "/users/admin/create-user")
        return reply(
          { user: tenant, temporaryPassword: "test-only-password" },
          201,
        );
      if (path === "/users/admin/reset-tenant-password")
        return reply({ temporaryPassword: "test-only-password" });
      return reply({ ...invoice, ...maintenance });
    }
    if (mode === "error")
      return reply({ message: "Test service unavailable" }, 500);
    if (path === "/contracts/me" || path === `/contracts/${id}`)
      return mode === "empty"
        ? reply({ message: "Not found" }, 404)
        : reply(currentContract);
    if (path === `/invoices/${id}`)
      return mode === "empty"
        ? reply({ message: "Not found" }, 404)
        : reply(invoice);
    if (path === `/invoices/${id}/review-history`)
      return reply({ historyStartedAt: "2026-11-01T00:00:00Z", reviewEvents: [] });
    if (path === "/rooms") return reply(mode === "empty" ? [] : [room]);
    if (path === "/contracts")
      return reply(mode === "empty" ? [] : [currentContract]);
    if (path === "/invoices" || path === "/invoices/my")
      return reply(mode === "empty" ? [] : [invoice]);
    if (path === "/maintenance")
      return reply(mode === "empty" ? [] : [maintenance]);
    if (path === "/dashboard-admin/summary")
      return reply({
        stats: {
          monthlyRevenue: 4900,
          occupancyRate: 50,
          pendingMaintenance: 1,
          availableRooms: 1,
        },
        revenueChart: [{ month: "พ.ย.", revenue: 4900 }],
      });
    if (path === "/dashboard-admin/reports")
      return reply({
        period: "2026-11",
        summary: {
          totalInvoices: 0,
          paidInvoices: 0,
          totalBilled: 0,
          collected: 0,
          outstanding: 0,
        },
        invoices: [],
      });
    throw new Error(`Unhandled API ${request.method()} ${path}`);
  });
  return writes;
}

const routes = [
  "/login",
  "/admin",
  "/admin/Contracts",
  `/admin/Contracts/${id}`,
  "/admin/Invoices",
  "/admin/Register",
  "/admin/maintenance",
  "/admin/billing",
  "/admin/reports",
  "/admin/profile",
  "/admin/account-recovery",
  "/tenant/dashboard",
  "/tenant/bills",
  `/tenant/bills/${id}`,
  "/tenant/maintenance",
  "/tenant/account",
];

for (const [action, status] of [
  ["อนุมัติ", "paid"],
  ["ปฏิเสธ", "rejected"],
] as const) {
  test(`dashboard payment queue ${status} submits once and clears the reviewed item`, async ({
    page,
  }) => {
    const writes = await setup(page);
    await page.route("**/api/v1/invoices", (route) =>
      route.request().method() !== "GET"
        ? route.fallback()
        : route.fulfill({
            json: [
              invoice,
              {
                ...invoice,
                _id: "22222222-2222-4222-8222-222222222222",
                payment: { ...invoice.payment, status: "paid" },
              },
            ],
          }),
    );
    await page.goto("/admin");
    const shortcut = page.getByRole("link", {
      name: /ตรวจหลักฐานการชำระเงิน/,
    });
    await expect(shortcut).toHaveAttribute("href", "#payment-queue");
    await expect(shortcut.getByText("1", { exact: true })).toBeVisible();
    await shortcut.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#payment-queue$/);
    const queue = page.getByRole("region", { name: "รายการชำระเงินรอตรวจสอบ" });
    await expect(
      queue.getByRole("heading", {
        name: "รายการชำระเงินรอตรวจสอบ",
        exact: true,
      }),
    ).toBeInViewport();
    await expect(
      queue
        .getByText("ไม่มีสลิปแนบ", { exact: true })
        .filter({ visible: true }),
    ).toBeVisible();
    await queue.getByRole("button", { name: action, exact: true }).click();
    await expect(
      queue.getByText("ไม่มีรายการรอตรวจสอบ", { exact: true }),
    ).toBeVisible();
    await expect(shortcut.getByText("0", { exact: true })).toBeVisible();
    expect(
      writes.filter((write) => write.path === `/invoices/${id}/confirm`),
    ).toEqual([{ path: `/invoices/${id}/confirm`, body: { status, expectedSlipId: invoice.payment.slipId } }]);
  });
}

test("reduced motion preserves room keyboard access and dialog focus", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setup(page);
  await page.goto("/admin");
  const roomButton = page.getByRole("button", { name: "101", exact: true });
  await roomButton.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("dialog", { name: "รายละเอียด", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(roomButton).toBeFocused();
  const duration = await page
    .locator(".ui-enter")
    .evaluate((element) =>
      parseFloat(getComputedStyle(element).animationDuration),
    );
  expect(duration).toBeLessThanOrEqual(0.00001);
});

test("admin adds a room once, sees it in the grid and gets focus back", async ({
  page,
}) => {
  await setup(page);
  const posts: unknown[] = [];
  let summaryReads = 0;
  await page.route("**/api/v1/dashboard-admin/summary", (route) => {
    summaryReads += 1;
    return route.fallback();
  });
  await page.route("**/api/v1/rooms", (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const body = route.request().postDataJSON();
    posts.push(body);
    return route.fulfill({
      status: 201,
      json: {
        ...room,
        ...body,
        _id: "22222222-2222-4222-8222-222222222222",
        monthlyPrice: body.prices,
        furniture: body.amenities,
      },
    });
  });
  await page.goto("/admin");
  const trigger = page.getByRole("button", { name: "เพิ่มห้อง", exact: true });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "เพิ่มห้องพัก" });
  await dialog.getByLabel("เลขห้อง").fill(" 305 ");
  await dialog.getByLabel("ชั้น", { exact: true }).fill("3");
  await dialog.getByLabel("ประเภทห้อง").selectOption("deluxe");
  await dialog.getByLabel("ค่าเช่าต่อเดือน (บาท)").fill("5500.50");
  await dialog.getByLabel("มิเตอร์น้ำเริ่มต้น (หน่วย)").fill("12.5");
  await dialog.getByLabel("มิเตอร์ไฟเริ่มต้น (หน่วย)").fill("340");
  await dialog.getByLabel(/สิ่งอำนวยความสะดวก/).fill("แอร์, WiFi, , แอร์");
  await dialog.getByRole("button", { name: "บันทึกห้อง" }).click();
  await expect(page.getByText("เพิ่มห้อง 305 แล้ว")).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "ปิด", exact: true }).click();
  await expect(trigger).toBeFocused();
  await expect(
    page
      .getByRole("region", { name: "ภาพรวมห้องพัก" })
      .getByRole("button", { name: "305", exact: true }),
  ).toBeVisible();
  await expect.poll(() => summaryReads).toBeGreaterThan(1);
  expect(posts).toEqual([
    {
      roomNumber: "305",
      floor: 3,
      roomType: "deluxe",
      prices: 5500.5,
      amenities: ["แอร์", "WiFi"],
      lastMeterReading: { water: 12.5, electric: 340 },
    },
  ]);
});

test("add room form rejects bad input and keeps values when the number is taken", async ({
  page,
}) => {
  await setup(page);
  let posts = 0;
  await page.route("**/api/v1/rooms", (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    posts += 1;
    return route.fulfill({
      status: 409,
      json: { message: "A record with these values already exists" },
    });
  });
  await page.goto("/admin");
  await page.getByRole("button", { name: "เพิ่มห้อง", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "เพิ่มห้องพัก" });
  const number = dialog.getByLabel("เลขห้อง");
  const price = dialog.getByLabel("ค่าเช่าต่อเดือน (บาท)");
  const save = dialog.getByRole("button", { name: "บันทึกห้อง" });
  await number.fill("   ");
  await price.fill("-1");
  await save.click();
  expect(
    await price.evaluate((input: HTMLInputElement) => input.validity.valid),
  ).toBe(false);
  await price.fill("3000");
  await save.click();
  await expect(dialog.getByRole("alert")).toHaveText("กรุณากรอกเลขห้อง");
  expect(posts).toBe(0);
  await number.fill("101");
  await save.click();
  await expect(dialog.getByRole("alert")).toContainText("มีห้อง 101 อยู่แล้ว");
  await expect(number).toHaveValue("101");
  await expect(price).toHaveValue("3000");
  await expect(save).toBeEnabled();
  expect(posts).toBe(1);
  expect(
    await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
});

test("admin deletes a room only after confirming, and it leaves the grid", async ({
  page,
}) => {
  await setup(page);
  let deletes = 0;
  await page.route(`**/api/v1/rooms/${id}`, (route) => {
    expect(route.request().method()).toBe("DELETE");
    deletes += 1;
    return route.fulfill({ json: { message: "Room deleted successfully" } });
  });
  await page.goto("/admin");
  const roomButton = page.getByRole("button", { name: "101", exact: true });
  await roomButton.click();
  const details = page.getByRole("dialog", { name: "รายละเอียด", exact: true });
  const confirm = page.getByRole("dialog", { name: "ยืนยันการลบห้อง" });
  await details.getByRole("button", { name: "ลบห้อง" }).click();
  await expect(confirm).toContainText("ลบห้อง 101 ถาวร");
  await confirm.getByRole("button", { name: "ปิด", exact: true }).click();
  await expect(details).toBeVisible();
  expect(deletes).toBe(0);
  await details.getByRole("button", { name: "ลบห้อง" }).click();
  await confirm.getByRole("button", { name: "ยืนยัน", exact: true }).click();
  await expect(page.getByText("ลบห้อง 101 แล้ว")).toBeVisible();
  await expect(details).toHaveCount(0);
  await expect(roomButton).toHaveCount(0);
  expect(deletes).toBe(1);
});

test("a room with history or a tenant cannot be deleted from the grid", async ({
  page,
}) => {
  await setup(page);
  await page.route("**/api/v1/rooms", (route) =>
    route.fulfill({
      json: [
        room,
        {
          ...room,
          _id: "22222222-2222-4222-8222-222222222222",
          roomNumber: "202",
          status: "occupied",
        },
      ],
    }),
  );
  await page.route(`**/api/v1/rooms/${id}`, (route) =>
    route.fulfill({
      status: 409,
      json: { message: "Room has contract, invoice or maintenance history" },
    }),
  );
  await page.goto("/admin");
  await page.getByRole("button", { name: "202", exact: true }).click();
  const details = page.getByRole("dialog", { name: "รายละเอียด", exact: true });
  await expect(details.getByRole("button", { name: "ลบห้อง" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "101", exact: true }).click();
  await details.getByRole("button", { name: "ลบห้อง" }).click();
  await page
    .getByRole("dialog", { name: "ยืนยันการลบห้อง" })
    .getByRole("button", { name: "ยืนยัน", exact: true })
    .click();
  await expect(page.getByText(/ลบห้องนี้ไม่ได้ เพราะมีประวัติ/)).toBeVisible();
  await page.getByRole("button", { name: "ปิด", exact: true }).click();
  await expect(details).toContainText("ห้อง 101");
});

test("room search and status filters combine, reset and preserve keyboard detail access", async ({
  page,
}) => {
  await setup(page);
  await page.route("**/api/v1/rooms", (route) =>
    route.fulfill({
      json: [
        room,
        {
          ...room,
          _id: "22222222-2222-4222-8222-222222222222",
          roomNumber: "202",
          floor: 2,
          status: "occupied",
        },
      ],
    }),
  );
  await page.goto("/admin");
  const matrix = page.getByRole("region", { name: "ภาพรวมห้องพัก" });
  await expect(
    matrix.getByRole("button", { name: "101", exact: true }),
  ).toBeVisible();
  await matrix.getByRole("button", { name: "มีผู้เช่า", exact: true }).click();
  await expect(
    matrix.getByRole("button", { name: "101", exact: true }),
  ).toHaveCount(0);
  await expect(
    matrix.getByRole("button", { name: "202", exact: true }),
  ).toBeVisible();
  await matrix.getByRole("searchbox", { name: "ค้นหาเลขห้อง" }).fill("101");
  await expect(matrix.getByText("ไม่พบห้องที่ตรงกับการค้นหา")).toBeVisible();
  await matrix.getByRole("button", { name: "ล้างตัวกรอง" }).click();
  await expect(matrix.getByRole("searchbox")).toHaveValue("");
  await expect(
    matrix.getByRole("button", { name: "ทั้งหมด", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const target = matrix.getByRole("button", { name: "202", exact: true });
  await target.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("dialog", { name: "รายละเอียด", exact: true }),
  ).toContainText("ห้อง 202");
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("dialog", { name: "รายละเอียด", exact: true }),
  ).not.toBeVisible();
  await expect(target).toBeFocused();
});

test("room floor, status and search filters combine and reset to every floor", async ({
  page,
}) => {
  const writes = await setup(page);
  await page.route("**/api/v1/rooms", (route) =>
    route.fulfill({
      json: [
        room,
        {
          ...room,
          _id: "22222222-2222-4222-8222-222222222222",
          roomNumber: "201",
          floor: 2,
          status: "available",
        },
        {
          ...room,
          _id: "33333333-3333-4333-8333-333333333333",
          roomNumber: "202",
          floor: 2,
          status: "occupied",
        },
      ],
    }),
  );
  await page.goto("/admin");
  const matrix = page.getByRole("region", { name: "ภาพรวมห้องพัก" });
  const floorOne = matrix.getByRole("button", { name: "ชั้น 1", exact: true });
  const floorTwo = matrix.getByRole("button", { name: "ชั้น 2", exact: true });
  const search = matrix.getByRole("searchbox", { name: "ค้นหาเลขห้อง" });
  const firstRoom = matrix.getByRole("button", { name: "101", exact: true });
  const secondRoom = matrix.getByRole("button", { name: "201", exact: true });
  const occupiedRoom = matrix.getByRole("button", { name: "202", exact: true });

  await expect(firstRoom).toBeVisible();
  await floorTwo.click();
  await expect(floorTwo).toHaveAttribute("aria-pressed", "true");
  await expect(firstRoom).toHaveCount(0);
  await expect(secondRoom).toBeVisible();
  await expect(occupiedRoom).toBeVisible();
  await matrix.getByRole("button", { name: "มีผู้เช่า", exact: true }).click();
  await expect(secondRoom).toHaveCount(0);
  await expect(occupiedRoom).toBeVisible();
  await search.fill("101");
  await expect(
    matrix.getByText("ไม่พบห้องที่ตรงกับการค้นหา", { exact: true }),
  ).toBeVisible();
  await expect(occupiedRoom).toHaveCount(0);

  await matrix
    .getByRole("button", { name: "ล้างตัวกรอง", exact: true })
    .click();
  await expect(search).toHaveValue("");
  await expect(
    matrix.getByRole("button", { name: "ทุกชั้น", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    matrix.getByRole("button", { name: "ทั้งหมด", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(floorTwo).toHaveAttribute("aria-pressed", "false");
  await expect(firstRoom).toBeVisible();
  await expect(secondRoom).toBeVisible();
  await expect(occupiedRoom).toBeVisible();

  await floorOne.focus();
  await page.keyboard.press("Enter");
  await expect(floorOne).toHaveAttribute("aria-pressed", "true");
  await expect(firstRoom).toBeVisible();
  await expect(secondRoom).toHaveCount(0);
  await expect(occupiedRoom).toHaveCount(0);
  expect(writes).toHaveLength(0);
});

test("password visibility keeps the value and does not submit login", async ({
  page,
}) => {
  await setup(page);
  let submissions = 0;
  await page.route("**/api/v1/auth/signin", (route) => {
    submissions++;
    return route.fulfill({
      status: 401,
      json: { message: "ข้อมูลไม่ถูกต้อง" },
    });
  });
  await page.goto("/login");
  const password = page.getByLabel("รหัสผ่าน", { exact: true });
  await page
    .getByLabel("อีเมล", { exact: true })
    .fill("preview@example.invalid");
  await password.fill("synthetic-password");
  await page.getByRole("button", { name: "แสดงรหัสผ่าน", exact: true }).click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(password).toHaveValue("synthetic-password");
  await page.getByRole("button", { name: "ซ่อนรหัสผ่าน", exact: true }).click();
  await expect(password).toHaveAttribute("type", "password");
  expect(submissions).toBe(0);
  await page.getByRole("button", { name: "เข้าสู่ระบบ", exact: true }).click();
  await expect.poll(() => submissions).toBe(1);
});

test("contract search and status combine, then reset without changing data", async ({
  page,
}) => {
  const writes = await setup(page);
  await page.route("**/api/v1/contracts", (route) =>
    route.request().method() !== "GET"
      ? route.fallback()
      : route.fulfill({
          json: [
            contract,
            {
              ...contract,
              _id: "22222222-2222-4222-8222-222222222222",
              status: "completed",
              roomId: { ...room, roomNumber: "202" },
              tenantId: {
                ...tenant,
                email: "second@example.invalid",
                profile: { ...tenant.profile, fullName: "ผู้เช่าห้องสอง" },
              },
            },
          ],
        }),
  );
  await page.goto("/admin/Contracts");
  const search = page.getByLabel("ค้นหาสัญญา", { exact: true });
  const status = page.getByLabel("สถานะสัญญา", { exact: true });
  await expect(
    page.getByRole("button", { name: "แก้ไข", exact: true }),
  ).toHaveCount(2);
  await search.fill("202");
  await expect(
    page.getByText("แสดง 1 จาก 2 สัญญา", { exact: true }),
  ).toBeVisible();
  await status.selectOption("active");
  await expect(
    page.getByText("ไม่พบสัญญาที่ตรงกับตัวกรอง", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "แก้ไข", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "ล้างตัวกรอง", exact: true }).click();
  await expect(search).toHaveValue("");
  await expect(status).toHaveValue("all");
  await expect(
    page.getByRole("button", { name: "แก้ไข", exact: true }),
  ).toHaveCount(2);
  expect(writes).toHaveLength(0);
});

test("invoice search, status and billing month combine and reset together", async ({
  page,
}) => {
  const writes = await setup(page);
  const second = {
    ...invoice,
    _id: "22222222-2222-4222-8222-222222222222",
    roomId: { ...room, roomNumber: "202" },
    billingPeriod: "2026-12",
    payment: { ...invoice.payment, status: "paid" },
  };
  const third = {
    ...second,
    _id: "33333333-3333-4333-8333-333333333333",
    payment: { ...invoice.payment, status: "pending" },
  };
  await page.route("**/api/v1/invoices", (route) =>
    route.request().method() !== "GET"
      ? route.fallback()
      : route.fulfill({ json: [invoice, second, third] }),
  );
  await page.goto("/admin/Invoices");
  const search = page.getByLabel("ค้นหาใบแจ้งหนี้", { exact: true });
  const status = page.getByLabel("สถานะ", { exact: true });
  const period = page.getByLabel("รอบบิล", { exact: true });
  const details = page.getByRole("button", {
    name: "ดูรายละเอียดบิล",
    exact: true,
  });
  await expect(details).toHaveCount(3);
  await search.fill("202");
  await expect(details).toHaveCount(2);
  await status.selectOption("paid");
  await expect(details).toHaveCount(1);
  await expect(
    page.getByText("แสดง 1 จาก 3 ใบแจ้งหนี้", { exact: true }),
  ).toBeVisible();
  await period.fill("2026-11");
  await expect(
    page.getByRole("heading", { name: "ไม่พบใบแจ้งหนี้", exact: true }),
  ).toBeVisible();
  await expect(details).toHaveCount(0);
  await page.getByRole("button", { name: "ล้างตัวกรอง", exact: true }).click();
  await expect(search).toHaveValue("");
  await expect(status).toHaveValue("all");
  await expect(period).toHaveValue("");
  await expect(details).toHaveCount(3);
  expect(writes).toHaveLength(0);
});

test("maintenance search and status combine and reset without changing jobs", async ({
  page,
}) => {
  const writes = await setup(page);
  await page.route("**/api/v1/maintenance", (route) =>
    route.request().method() !== "GET"
      ? route.fallback()
      : route.fulfill({
          json: [
            maintenance,
            {
              ...maintenance,
              _id: "22222222-2222-4222-8222-222222222222",
              title: "ก๊อกน้ำรั่ว",
              status: "completed",
              roomId: { ...room, roomNumber: "202" },
            },
          ],
        }),
  );
  await page.goto("/admin/maintenance");
  const search = page.getByLabel("ค้นหางานแจ้งซ่อม", { exact: true });
  const status = page.getByLabel("สถานะงาน", { exact: true });
  const firstJob = page.getByRole("button", {
    name: "แอร์ไม่เย็น",
    exact: true,
  });
  const secondJob = page.getByRole("button", {
    name: "ก๊อกน้ำรั่ว",
    exact: true,
  });
  await expect(firstJob).toBeVisible();
  await expect(secondJob).toBeVisible();
  await search.fill("202");
  await expect(firstJob).toHaveCount(0);
  await expect(secondJob).toBeVisible();
  await status.selectOption("pending");
  await expect(
    page.getByText("ไม่พบงานที่ตรงกับการค้นหา", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "ล้างตัวกรอง", exact: true }).click();
  await expect(search).toHaveValue("");
  await expect(status).toHaveValue("all");
  await expect(firstJob).toBeVisible();
  await expect(secondJob).toBeVisible();
  expect(writes).toHaveLength(0);
});

for (const width of [768, 1024]) {
  for (const path of [
    "/admin/billing",
    "/admin/Contracts",
    "/admin/Invoices",
    "/tenant/bills",
    "/tenant/account",
  ]) {
    test(`tablet ${width}px has no page overflow: ${path}`, async ({
      page,
    }, info) => {
      test.skip(
        info.project.name !== "desktop",
        "Tablet sizes are covered once per route.",
      );
      await page.setViewportSize({ width, height: 1024 });
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await setup(page, path.startsWith("/tenant") ? "tenant" : "admin");
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await expect(page.locator("main")).toBeVisible();
      await expect(page.locator("body")).not.toContainText(
        "เปิดหน้านี้ไม่สำเร็จ",
      );
      expect(errors).toEqual([]);
      const overflow = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        width: window.innerWidth,
      }));
      expect(overflow.scroll, JSON.stringify(overflow)).toBeLessThanOrEqual(
        overflow.width + 1,
      );
      await page.screenshot({
        path: info.outputPath("tablet.png"),
        fullPage: true,
      });
    });
  }
}

for (const path of routes) {
  test(`page renders and fits viewport: ${path}`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    // Any script, style or image the CSP blocks is a regression.
    await page.addInitScript(() => {
      (window as unknown as { cspViolations: string[] }).cspViolations = [];
      document.addEventListener("securitypolicyviolation", (event) =>
        (window as unknown as { cspViolations: string[] }).cspViolations.push(
          `${event.violatedDirective} ${event.blockedURI}`,
        ),
      );
    });
    await setup(page, path.startsWith("/tenant") ? "tenant" : "admin");
    const response = await page.goto(path);
    await page.waitForLoadState("networkidle");
    const csp = response?.headers()["content-security-policy"] ?? "";
    expect(csp).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
    expect(csp).not.toContain("unsafe-inline");
    expect(
      await page.evaluate(
        () => (window as unknown as { cspViolations: string[] }).cspViolations,
      ),
    ).toEqual([]);
    await expect(page.locator("body")).not.toContainText("EasyProperty");
    await expect(page.locator("body")).not.toContainText(
      "เปิดหน้านี้ไม่สำเร็จ",
    );
    expect(errors).toEqual([]);
    const overflow = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      width: window.innerWidth,
    }));
    expect(overflow.scroll, JSON.stringify(overflow)).toBeLessThanOrEqual(
      overflow.width + 1,
    );
    await page.screenshot({
      path: info.outputPath("page.png"),
      fullPage: true,
    });
  });
}
for (const path of [
  "/admin/Contracts",
  "/admin/Invoices",
  "/admin/maintenance",
  "/admin/billing",
  "/admin/Register",
  "/tenant/dashboard",
  "/tenant/bills",
  `/tenant/bills/${id}`,
  `/admin/Contracts/${id}`,
]) {
  test(`failed request is visible and retryable: ${path}`, async ({ page }) => {
    await setup(page, path.startsWith("/tenant") ? "tenant" : "admin", "error");
    await page.goto(path);
    await expect(page.getByRole("alert").first()).toContainText(
      "เซิร์ฟเวอร์ขัดข้อง",
    );
    await expect(
      page.getByRole("button", { name: "ลองใหม่", exact: true }).first(),
    ).toBeVisible();
  });
}
for (const [path, message] of [
  ["/admin/Contracts", "ยังไม่มีสัญญา"],
  ["/admin/Invoices", "ไม่พบใบแจ้งหนี้"],
  ["/admin/maintenance", "ไม่มีรายการแจ้งซ่อม"],
  ["/admin/billing", "ยังไม่มีห้องที่มีสัญญา"],
  ["/admin/Register", "ยังไม่มีห้องว่าง"],
  ["/tenant/dashboard", "ยังไม่มีใบแจ้งหนี้"],
  ["/tenant/bills", "ไม่มีใบแจ้งหนี้"],
]) {
  test(`empty state: ${path}`, async ({ page }) => {
    await setup(page, path.startsWith("/tenant") ? "tenant" : "admin", "empty");
    await page.goto(path);
    await expect(
      page.getByText(message, { exact: false }).first(),
    ).toBeVisible();
    await expect(
      page.locator('[role="alert"]:not(#__next-route-announcer__)'),
    ).toHaveCount(0);
  });
}
test("contract edit link, cancel restores data, save persists and exits editing", async ({
  page,
}) => {
  const writes = await setup(page);
  await page.goto("/admin/Contracts");
  await page.getByRole("button", { name: "แก้ไข", exact: true }).click();
  const deposit = page.locator('input[name="deposit"]');
  await expect(deposit).toBeEnabled();
  await deposit.fill("5000");
  await page
    .getByRole("button", { name: "ยกเลิก", exact: true })
    .first()
    .click();
  await expect(deposit).toHaveValue("4000");
  await page.getByRole("button", { name: "แก้ไข", exact: true }).click();
  await deposit.fill("4500");
  await page.getByRole("button", { name: "บันทึก", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(deposit).toBeDisabled();
  expect(
    writes.find((write) => write.path === `/contracts/${id}`)?.body.financials
      .deposit,
  ).toBe(4500);
});
test("profile edit saves actual request and survives reload", async ({
  page,
}) => {
  const writes = await setup(page, "tenant");
  await page.goto("/tenant/account");
  await page.getByRole("button", { name: "แก้ไขข้อมูล", exact: true }).click();
  await page.getByLabel("ชื่อ-นามสกุล", { exact: true }).fill("ชื่อใหม่ทดสอบ");
  await page.getByLabel("เบอร์โทร", { exact: true }).fill("0801234567");
  await page.getByRole("button", { name: "บันทึก", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText(
    "บันทึกข้อมูลส่วนตัวแล้ว",
  );
  expect(
    writes.filter((write) => write.path === "/users/me/profile"),
  ).toHaveLength(1);
  await page.reload();
  await expect(
    page.locator("main").getByText("ชื่อใหม่ทดสอบ", { exact: false }).first(),
  ).toBeVisible();
});
test("mobile tenant menu has one navigation and all links work", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "mobile");
  await setup(page, "tenant");
  await page.goto("/tenant/dashboard");
  await expect(page.locator("nav:visible")).toHaveCount(1);
  for (const [label, path] of [
    ["บิล", "/tenant/bills"],
    ["แจ้งซ่อม", "/tenant/maintenance"],
    ["บัญชี", "/tenant/account"],
    ["หน้าแรก", "/tenant/dashboard"],
  ]) {
    await page
      .locator("nav:visible")
      .getByRole("link", { name: label, exact: true })
      .click();
    await expect(page).toHaveURL(new RegExp(path + "$"));
  }
});
test("admin menu links and profile link reach existing pages", async ({
  page,
}) => {
  await setup(page);
  await page.goto("/admin");
  for (const path of [
    "/admin/Contracts",
    "/admin/Invoices",
    "/admin/Register",
    "/admin/maintenance",
    "/admin/billing",
    "/admin/reports",
    "/admin/account-recovery",
    "/admin",
  ]) {
    await page.locator(`nav a[href="${path}"]`).click();
    await expect(page).toHaveURL(new RegExp(path + "$"));
    await expect(page.locator("body")).not.toContainText("ไม่พบหน้าที่ต้องการ");
  }
  await page.locator('a[href="/admin/profile"]').click();
  await expect(page).toHaveURL(/\/admin\/profile$/);
});
test("billing validates before writing and submits the selected meters", async ({
  page,
}) => {
  const writes = await setup(page);
  await page.goto("/admin/billing");
  await page
    .getByRole("button", { name: "สร้างใบแจ้งหนี้", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("กรุณาเลือกห้อง");
  expect(writes).toHaveLength(0);
  await page.keyboard.press("Escape");
  await page.locator('input[type="month"]').fill("2026-12");
  const meters = page.locator('input[type="number"]:enabled');
  await meters.nth(0).fill("20");
  await meters.nth(1).fill("200");
  await page
    .getByRole("button", { name: "สร้างใบแจ้งหนี้", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("สร้างใบแจ้งหนี้สำเร็จ");
  expect(writes.filter((write) => write.path === "/invoices")).toHaveLength(1);
});
test("sign-in keeps tokens out of page storage and restores the session from the cookie", async ({
  page,
}) => {
  await page.addInitScript(() => {
    // Tokens left by the previous storage model must be removed.
    if (!sessionStorage.getItem("seeded")) {
      localStorage.setItem("accessToken", "legacy-access");
      localStorage.setItem("refreshToken", "legacy-refresh");
      sessionStorage.setItem("seeded", "1");
    }
  });
  const refreshHeaders: Record<string, string>[] = [];
  const profileAuth: (string | undefined)[] = [];
  let signedIn = false;
  await page.route("**/api/v1/**", (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace("/api/v1", "");
    if (path === "/auth/signin") {
      signedIn = true;
      return route.fulfill({
        status: 201,
        json: { access_token: "memory-only", user: { ...tenant, role: "admin" } },
      });
    }
    if (path === "/auth/refresh") {
      refreshHeaders.push(request.headers());
      return signedIn
        ? route.fulfill({ json: { access_token: "restored" } })
        : route.fulfill({ status: 401, json: {} });
    }
    if (path === "/auth/profile") {
      profileAuth.push(request.headers().authorization);
      return signedIn
        ? route.fulfill({ json: { ...tenant, role: "admin" } })
        : route.fulfill({ status: 401, json: {} });
    }
    return route.fulfill({ json: [] });
  });

  const response = await page.goto("/login");
  expect(response?.headers()["x-frame-options"]).toBe("DENY");
  expect(response?.headers()["x-powered-by"]).toBeUndefined();
  expect(response?.headers()["cross-origin-opener-policy"]).toBe("same-origin");
  expect(response?.headers()["content-security-policy"]).toContain(
    "frame-ancestors 'none'",
  );
  await page.getByLabel("อีเมล", { exact: true }).fill(tenant.email);
  await page
    .getByLabel("รหัสผ่าน", { exact: true })
    .fill("synthetic-password");
  // Loading /login already tried to restore a session (none existed).
  const refreshesBeforeSignIn = refreshHeaders.length;
  await page.getByRole("button", { name: "เข้าสู่ระบบ", exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
  // Sign-in navigates client-side with the in-memory token: no refresh yet.
  await expect.poll(() => profileAuth.at(-1)).toBe("Bearer memory-only");
  expect(refreshHeaders).toHaveLength(refreshesBeforeSignIn);

  // A reload loses memory and restores the session from the cookie.
  await page.reload();
  await expect.poll(() => profileAuth.at(-1)).toBe("Bearer restored");
  expect(refreshHeaders.at(-1)?.["x-requested-with"]).toBe("XMLHttpRequest");
  const stored = await page.evaluate(() => ({
    local: JSON.stringify(localStorage),
    session: JSON.stringify(sessionStorage),
    cookies: document.cookie,
  }));
  for (const value of Object.values(stored)) {
    expect(value).not.toContain("memory-only");
    expect(value).not.toContain("restored");
    expect(value).not.toContain("legacy-");
  }
});

test("login rejects wrong password with readable error and forgot/back works", async ({
  page,
}) => {
  await page.route("**/api/v1/auth/signin", (route) =>
    route.fulfill({ status: 401, json: { message: "Unauthorized" } }),
  );
  await page.goto("/login");
  await page.getByLabel("อีเมล", { exact: true }).fill("wrong@example.invalid");
  await page.getByLabel("รหัสผ่าน", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: "เข้าสู่ระบบ", exact: true }).click();
  await expect(page.getByRole("alert").first()).toContainText(
    "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
  );
  await page.getByRole("button", { name: "ลืมรหัสผ่าน?" }).click();
  await expect(
    page.getByText("หากคุณเป็นผู้เช่า", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "กลับเข้าสู่ระบบ" }).click();
  await expect(page.getByLabel("อีเมล", { exact: true })).toBeVisible();
});

test("registration retry reuses the created account after contract failure", async ({
  page,
}) => {
  const writes = await setup(page);
  let attempts = 0;
  await page.route("**/api/v1/contracts", async (route) => {
    if (route.request().method() === "GET") return route.fallback();
    attempts++;
    return route.fulfill({
      status: attempts === 1 ? 409 : 201,
      json:
        attempts === 1
          ? { message: "ห้องนี้ไม่ว่าง กรุณาเลือกห้องใหม่" }
          : contract,
    });
  });
  await page.goto("/admin/Register");
  await page.locator('select[name="roomNumber"]').selectOption("101");
  for (const [name, value] of Object.entries({
    fullName: "ทดสอบลงทะเบียน",
    idCard: "0000000000000",
    phone: "0800000000",
    email: "register@example.invalid",
    birthDate: "2000-01-01",
    deposit: "4000",
  }))
    await page.locator(`[name="${name}"]`).fill(value);
  await page
    .getByRole("button", { name: "ยืนยันการลงทะเบียน", exact: true })
    .click();
  await expect(page.getByRole("dialog", { name: "แจ้งเตือน" })).toContainText(
    "ห้องนี้ไม่ว่าง",
  );
  await page.keyboard.press("Escape");
  await expect(
    page.getByText("สร้างบัญชีผู้เช่าแล้ว แต่สัญญายังไม่สำเร็จ", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(page.locator('[name="email"]')).toBeDisabled();
  await page
    .getByRole("button", { name: "ยืนยันการลงทะเบียน", exact: true })
    .click();
  await expect(page.getByRole("dialog", { name: "แจ้งเตือน" })).toContainText(
    "ลงทะเบียนผู้เช่าสำเร็จ",
  );
  expect(attempts).toBe(2);
  expect(
    writes.filter((write) => write.path === "/users/admin/create-user"),
  ).toHaveLength(1);
});

test("invoice review history shows both submissions and reviewers after retry", async ({ page }) => {
  await setup(page);
  await page.route("**/api/v1/invoices", route => route.fulfill({
    json: [{ ...invoice, payment: { status: "paid" } }],
  }));
  const reviewerA = "22222222-2222-4222-8222-222222222222";
  const reviewerB = "33333333-3333-4333-8333-333333333333";
  const historyUrl = `**/api/v1/invoices/${id}/review-history`;
  let attempts = 0;
  await page.route(historyUrl, route => {
    if (++attempts === 1) return route.fulfill({ status: 503, json: {} });
    return route.fulfill({ json: {
      historyStartedAt: "2026-11-01T00:00:00Z",
      reviewEvents: [
        [id, "pending", "paid_pending_review"],
        [reviewerA, "paid_pending_review", "rejected"],
        [id, "rejected", "paid_pending_review"],
        [reviewerB, "paid_pending_review", "paid"],
      ].map(([actorId, fromStatus, toStatus], i) => ({
        id: i + 1, actorId, fromStatus, toStatus, recordedAt: `2026-11-02T0${i}:00:00Z`,
      })),
    }});
  });
  await page.goto("/admin/Invoices");
  await page.getByRole("button", { name: "ดูรายละเอียดบิล" }).click();
  const timeline = page.getByRole("region", { name: "ประวัติการตรวจสลิป" });
  await timeline.getByRole("button", { name: "ลองใหม่" }).click();
  const rows = timeline.getByRole("listitem");
  await expect(rows).toHaveCount(4);
  await expect(rows).toContainText(["ส่งสลิป", "ปฏิเสธสลิป", "ส่งสลิปใหม่", "อนุมัติการชำระเงิน"]);
  await expect(rows.nth(1)).toContainText(reviewerA);
  await expect(rows.nth(3)).toContainText(reviewerB);
  await expect(rows.nth(1).locator("time")).toHaveAttribute("datetime", "2026-11-02T01:00:00Z");
});

test("invoice search, detail and failed approval preserve the open detail", async ({
  page,
}) => {
  await setup(page);
  await page.route(`**/api/v1/invoices/${id}/confirm`, (route) =>
    route.fulfill({ status: 500, json: {} }),
  );
  await page.goto("/admin/Invoices");
  await page.getByLabel("ค้นหาใบแจ้งหนี้", { exact: true }).fill(tenant.email);
  await page.getByRole("button", { name: "ดูรายละเอียดบิล" }).click();
  const detail = page.getByRole("dialog", { name: "รายละเอียด", exact: true });
  await expect(detail).toBeVisible();
  await expect(detail.getByText("ยังไม่มีรายการส่งหรือตรวจสลิปหลังวันเริ่มเก็บประวัติ")).toBeVisible();
  await detail.getByRole("button", { name: "อนุมัติการชำระเงิน" }).click();
  await expect(page.getByRole("dialog", { name: "แจ้งเตือน" })).toContainText(
    "เซิร์ฟเวอร์ขัดข้อง",
  );
  await page.keyboard.press("Escape");
  await expect(detail).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(detail).not.toBeVisible();
});

test("contract cancellation confirmation submits once while pending", async ({
  page,
}) => {
  await setup(page);
  let requests = 0;
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(`**/api/v1/contracts/${id}`, async (route) => {
    if (route.request().method() !== "DELETE") return route.fallback();
    requests++;
    await pending;
    await route.fulfill({ json: { ...contract, status: "cancelled" } });
  });
  await page.goto("/admin/Contracts");
  await page.getByRole("button", { name: "ยกเลิกสัญญา", exact: true }).click();
  await page.getByRole("button", { name: "ยืนยัน", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "กำลังดำเนินการ..." }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "แจ้งเตือน" })).toBeVisible();
  expect(requests).toBe(1);
  release();
  await expect(page.getByRole("dialog", { name: "แจ้งเตือน" })).toContainText(
    "ยกเลิกสัญญาสำเร็จ",
  );
});

test("room details show current meters and amenities can be saved", async ({
  page,
}) => {
  const writes = await setup(page);
  await page.goto("/admin");
  await page.getByRole("button", { name: "101", exact: true }).click();
  const detail = page.getByRole("dialog", { name: "รายละเอียด", exact: true });
  await expect(detail.getByText("100 หน่วย", { exact: true })).toBeVisible();
  await detail.getByPlaceholder("เพิ่มรายการ...").fill("โต๊ะทดสอบ");
  await detail.getByRole("button", { name: "เพิ่มสิ่งอำนวยความสะดวก" }).click();
  await expect(page.getByRole("dialog", { name: "แจ้งเตือน" })).toContainText(
    "บันทึกข้อมูลสำเร็จ",
  );
  expect(
    writes.find((write) => write.path.endsWith("/amenities"))?.body.amenities,
  ).toEqual(["แอร์", "โต๊ะทดสอบ"]);
});

test("maintenance validation, submission and admin completion work", async ({
  page,
}) => {
  const writes = await setup(page, "tenant");
  await page.goto("/tenant/maintenance");
  await page.getByRole("button", { name: "ส่งเรื่องแจ้งซ่อม" }).click();
  await expect(page.getByRole("dialog", { name: "แจ้งเตือน" })).toContainText(
    "กรุณากรอกข้อมูล",
  );
  await page.keyboard.press("Escape");
  await page
    .getByPlaceholder("เช่น แอร์ไม่เย็น, ก๊อกน้ำรั่ว")
    .fill("ก๊อกน้ำรั่ว");
  await page.getByPlaceholder("อธิบายอาการ...").fill("น้ำหยดตลอดเวลา");
  await page.getByRole("button", { name: "ส่งเรื่องแจ้งซ่อม" }).click();
  await expect(page.getByRole("dialog", { name: "แจ้งเตือน" })).toContainText(
    "ส่งคำร้องแจ้งซ่อมเรียบร้อยแล้ว",
  );
  expect(writes.filter((write) => write.path === "/maintenance")).toHaveLength(
    1,
  );
  await page.unrouteAll({ behavior: "wait" });
  const adminWrites = await setup(page);
  await page.goto("/admin/maintenance");
  await page.getByRole("button", { name: "แอร์ไม่เย็น", exact: true }).click();
  await page.getByRole("button", { name: "ทำงานเสร็จแล้ว" }).click();
  await expect(page.getByRole("dialog", { name: "แจ้งเตือน" })).toContainText(
    "อัปเดตสถานะสำเร็จ",
  );
  expect(
    adminWrites.find((write) => write.path.endsWith("/status"))?.body.status,
  ).toBe("completed");
});

test("report download, recovery validation and logout work", async ({
  page,
}) => {
  const writes = await setup(page);
  await page.goto("/admin/reports");
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "ดาวน์โหลด CSV" }).click();
  expect((await downloaded).suggestedFilename()).toBe("invoices-2026-11.csv");
  await page.goto("/admin/account-recovery");
  const reset = page.getByRole("button", { name: "สร้างรหัสผ่านชั่วคราว" });
  await expect(reset).toBeDisabled();
  await page.getByLabel("อีเมลผู้เช่า", { exact: true }).fill(tenant.email);
  await page.getByRole("checkbox").check();
  await reset.click();
  await expect(
    page.getByLabel("รหัสผ่านชั่วคราว", { exact: true }),
  ).toHaveValue("test-only-password");
  await page.getByRole("button", { name: "ซ่อนรหัสผ่าน" }).click();
  await expect(
    page.getByLabel("รหัสผ่านชั่วคราว", { exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "ออกจากระบบ", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect(writes.some((write) => write.path === "/auth/logout")).toBe(true);
});

test("profile request failure offers retry without discarding the session", async ({
  page,
}) => {
  await setup(page);
  await page.route("**/api/v1/auth/profile", (route) =>
    route.fulfill({ status: 500, json: {} }),
  );
  await page.goto("/admin");
  await expect(page.getByRole("button", { name: "ลองใหม่" })).toBeVisible();
  await expect(page).toHaveURL(/\/admin$/);
});

test("password form validates confirmation and reports an incorrect current password", async ({
  page,
}) => {
  await setup(page, "tenant");
  await page.route("**/api/v1/users/me/password", (route) =>
    route.fulfill({ status: 400, json: { message: "Incorrect password" } }),
  );
  await page.goto("/tenant/account");
  const save = page.getByRole("button", {
    name: "เปลี่ยนรหัสผ่าน",
    exact: true,
  });
  await expect(save).toBeDisabled();
  await page
    .getByPlaceholder("รหัสผ่านปัจจุบัน", { exact: true })
    .fill("wrong-password");
  await page
    .getByPlaceholder("รหัสผ่านใหม่", { exact: true })
    .fill("new-password");
  await page
    .getByPlaceholder("ยืนยันรหัสผ่านใหม่", { exact: true })
    .fill("different-password");
  await save.click();
  await expect(page.getByRole("dialog", { name: "แจ้งเตือน" })).toContainText(
    "รหัสผ่านใหม่ไม่ตรงกัน",
  );
  await page.keyboard.press("Escape");
  await page
    .getByPlaceholder("ยืนยันรหัสผ่านใหม่", { exact: true })
    .fill("new-password");
  await save.click();
  await expect(page.getByRole("dialog", { name: "แจ้งเตือน" })).toContainText(
    "รหัสผ่านปัจจุบันไม่ถูกต้อง",
  );
});

test("upload failures are actionable and invalid files are rejected before sending", async ({
  page,
}) => {
  await setup(page);
  let uploads = 0;
  await page.route("**/api/v1/upload/avatars", (route) => {
    uploads++;
    return route.fulfill({ status: 503, json: {} });
  });
  await page.goto("/admin/profile");
  const file = page.locator('input[type="file"]');
  await file.setInputFiles({
    name: "document.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("not an image"),
  });
  await expect(page.getByRole("dialog", { name: "แจ้งเตือน" })).toContainText(
    "กรุณาเลือกรูป",
  );
  expect(uploads).toBe(0);
  await page.keyboard.press("Escape");
  await file.setInputFiles({
    name: "test.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  await page
    .getByRole("button", { name: "บันทึกรูปโปรไฟล์", exact: true })
    .click();
  await expect(page.getByRole("dialog", { name: "แจ้งเตือน" })).toContainText(
    "บริการยังไม่พร้อมใช้งาน",
  );
  expect(uploads).toBe(1);
});

test("payment upload disables repeated submission and shows awaiting review", async ({
  page,
}) => {
  await setup(page, "tenant");
  let status = "pending";
  let uploads = 0;
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(`**/api/v1/invoices/${id}`, (route) =>
    route.fulfill({ json: { ...invoice, payment: { status } } }),
  );
  await page.route(`**/api/v1/invoices/${id}/pay`, async (route) => {
    uploads++;
    await pending;
    status = "paid_pending_review";
    return route.fulfill({ json: { ...invoice, payment: { status } } });
  });
  await page.goto(`/tenant/bills/${id}`);
  await page.getByLabel("เลือกไฟล์สลิป").setInputFiles({
    name: "test.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  const upload = page.getByRole("button", {
    name: /^(ยืนยันการชำระเงิน|กำลังส่งหลักฐาน…)$/,
  });
  await upload.click();
  await expect(upload).toBeDisabled();
  await expect(upload).toHaveAttribute("aria-busy", "true");
  expect(uploads).toBe(1);
  release();
  await expect(page.getByRole("dialog", { name: "แจ้งเตือน" })).toContainText(
    "อัพโหลดสลิปเรียบร้อยแล้ว",
  );
  await page.keyboard.press("Escape");
  await expect(page.getByText("รอตรวจสอบ", { exact: true })).toBeVisible();
  await expect(page.getByLabel("เลือกไฟล์สลิป")).toHaveCount(0);
});
