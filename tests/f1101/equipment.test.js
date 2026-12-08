const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
const { test } = require("node:test");
const script = readFileSync(join(__dirname, "..", "..", "script.js"), "utf8");
function api() {
  const cells = new Map(), pending = [];
  const document = {
    body: {},
    querySelectorAll: () => [],
    getElementById(id) {
      if (!cells.has(id)) cells.set(id, {});
      return cells.get(id);
    }
  };
  const sandbox = {
    window: {}, document, MutationObserver: class { observe() {} },
    Papa: { parse(_url, opts) { pending.push(opts); } },
    VEHICLE_CHECK_URL: "https://fixture.invalid/vehicle?csv=1", FIRE_EXT_URL: "https://fixture.invalid/fire?csv=1"
  };
  const helpers = runInNewContext(script +
    "\n({oppe11MonthlyVehicleStatuses,oppe11MonthlyExtinguisherStatus,fetchVehicleCheckData,fetchFireExtinguisherData})", sandbox);
  return { ...helpers, cells, pending };
}
const november = { year: 2026, month: 11 }, september = { year: 2026, month: 9 };
const ready = "พร้อมใช้งาน", notReady = "ไม่พร้อมใช้งาน";
const unit = "งานจราจรและความปลอดภัย";
const vh = ["timestamp", "department", "vehicleAssetCode", "vehiclePlate", "", "checkBody", "checkTires", "checkBrakes", "checkLights", "checkHorn", "checkFluids", "checkBattery", "checkEngine", "finalStatus", "", "", "inspectDate"];
function equipment(recorded, actual, barrier, cone) {
  return [recorded, "อุปกรณ์ความปลอดภัย", "", "ตรวจอุปกรณ์จราจรและฉุกเฉิน", "", "", "", "", "แผงกั้น: " + barrier, "กรวยยาง: " + cone, "", "", "", "", "", "", actual];
}
const fh = ["Column 1", "เลขที่ถัง", "ผู้ตรวจ", "แรงดัน", "สลักและซีล", "สภาพถัง", "สายฉีด", "คันบีบ", "ป้ายแนะนำ", "ตำแหน่งติดตั้ง", "ฐาน/ที่แขวน", "สรุปผล", "หมายเหตุ", "หน่วยงาน", "รหัสครุภัณฑ์", "ผลการตรวจ", "วันที่ตรวจ"];
function fire(n, status = "ปกติ", actual = "2026-11-26", recorded = "28/11/2026 09:00:00", department = unit, note = "-") {
  return [recorded, String(n), "", "", "", "", "", "", "", "", "", status, note, department, String(n), "", actual];
}
const range = n => Array.from({ length: n }, (_, i) => fire(i + 1));

test("ย้อนหลัง: the late November upload of the September defects stays in September", () => {
  const { oppe11MonthlyVehicleStatuses: evalV } = api();
  const src = [vh, equipment("27/11/2026 19:46:43", "2026-11-27", ready, ready), equipment("27/11/2026 20:04:17", "2026-09-30", "ชำรุด: ล้อชำรุด", "ชำรุด: แตกหัก")];
  const nov = evalV(src, november), sep = evalV(src, september);
  assert.equal(nov["eq-barrier"], ready);
  assert.equal(nov["eq-cone"], ready);
  assert.equal(sep["eq-barrier"], notReady);
  assert.equal(sep["eq-cone"], notReady);
});
test("legacy missing actual date uses upload date; invalid actual is never put in upload month", () => {
  const { oppe11MonthlyVehicleStatuses: evalV } = api();
  const data = [vh, equipment("22/11/2026 16:00:00", "", ready, ready), equipment("30/11/2026 00:04:17", "2026-11-31", notReady, notReady)];
  assert.equal(evalV(data, november)["eq-cone"], ready);
  assert.equal(evalV(data, september)["eq-cone"], "ไม่มีผลตรวจ");
});
test("newest actual day and same-day upload time win irrespective of storage order", () => {
  const { oppe11MonthlyVehicleStatuses: evalV } = api();
  const data = [vh, equipment("26/11/2569 21:00:00", "๒๖/๑๑/๒๕๖๙", "ไม่ปกติ", "ชำรุด"), equipment("30/11/2026 00:04:17", "2026-11-25", ready, ready), equipment("26/11/2026 08:00:00", "2026-11-26", ready, ready)];
  assert.equal(evalV(data, november)["eq-cone"], notReady);
});
test("vehicle labels prevent TADA LIFE medical status from replacing EVT medical", () => {
  const { oppe11MonthlyVehicleStatuses: evalV } = api();
  const evt = ["26/11/2026 08:03:41", unit, "", "รถกอล์ฟ EVT พยาบาล", "", "", "", "", "", "", "", "", "", "ปกติ", "", "", "2026-11-26"];
  const tada = evt.slice(); tada[0] = "26/11/2026 08:05:40"; tada[3] = "รถกอล์ฟ TADA LIFE พยาบาล"; tada[13] = "ชำรุด";
  assert.equal(evalV([vh, evt, tada], november)["status-golfmed"], ready);
});
test("extinguishers: L determines readiness and 15 distinct TAS tanks meet the existing minimum", () => {
  const { oppe11MonthlyExtinguisherStatus: evalF } = api();
  let result = evalF([fh, ...range(15)], november);
  assert.equal(result.value, ready);
  assert.equal(result.ready, 15);
  result = evalF([fh, ...range(14), fire(1), fire(15, "ชำรุด", undefined, undefined, unit, "ปกติ"), fire(16, "ปกติ", undefined, undefined, "หน่วยงานอื่น")], november);
  assert.equal(result.value, notReady);
  assert.equal(result.ready, 14);
  assert.equal(result.inspected, 15);
});
test("extinguishers: latest on an asset wins, and a backdated record is not November's result", () => {
  const { oppe11MonthlyExtinguisherStatus: evalF } = api();
  const first = [fh, ...range(15), fire(15, "ชำรุด: แรงดันตก", "2026-11-27"), fire(1, "ชำรุด", "2026-09-30", "30/11/2026 09:00:00")];
  const result = evalF(first, november);
  assert.equal(result.value, notReady);
  assert.equal(result.ready, 14);
  assert.equal(result.inspected, 15);
  assert.equal(evalF([fh, ...range(15)], september).value, "ไม่มีผลตรวจ");
});
test("load errors are not defects; stale month callbacks cannot overwrite the new month", () => {
  const ctx = api();
  ctx.fetchVehicleCheckData(november);
  ctx.fetchVehicleCheckData(september);
  ctx.pending[1].complete({ data: [vh, equipment("28/11/2026 12:00:00", "2026-09-30", notReady, notReady)], errors: [] });
  ctx.pending[0].complete({ data: [vh, equipment("28/11/2026 12:00:00", "2026-11-30", ready, ready)], errors: [] });
  assert.equal(ctx.cells.get("eq-barrier").innerText, notReady);
  ctx.fetchFireExtinguisherData(november);
  ctx.pending[2].complete({ data: [["<html>Login"]], errors: [] });
  assert.equal(ctx.cells.get("status-fire-ext").innerText, "โหลดข้อมูลไม่ได้");
});