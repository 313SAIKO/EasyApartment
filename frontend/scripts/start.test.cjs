const { test } = require("node:test");
const assert = require("node:assert/strict");
const { startOptions } = require("./start.cjs");

test("local start keeps port 3001", () => {
  assert.deepEqual(startOptions({}, []), [
    "start",
    "--port",
    "3001",
    "--hostname",
    "0.0.0.0",
  ]);
});

test("hosted start uses provider PORT and HOST", () => {
  assert.deepEqual(startOptions({ PORT: "10000", HOST: "0.0.0.0" }, []), [
    "start",
    "--port",
    "10000",
    "--hostname",
    "0.0.0.0",
  ]);
});

test("explicit flags keep local preview commands compatible", () => {
  assert.deepEqual(
    startOptions({ PORT: "10000" }, [
      "--port",
      "3101",
      "--hostname",
      "127.0.0.1",
    ]),
    ["start", "--port", "3101", "--hostname", "127.0.0.1"],
  );
});

test("invalid provider ports fail before attempting a bind", () => {
  for (const PORT of ["", "0", "-1", "65536", "10000x", "1.5"]) {
    assert.throws(() => startOptions({ PORT }, []), /PORT must be an integer/);
  }
});

test("invalid hostname fails without invoking a shell", () => {
  for (const HOST of ["", "bad host"])
    assert.throws(() => startOptions({ HOST }, []), /HOST must be/);
});
