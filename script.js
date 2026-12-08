/* script.js */
const cleanStr = (str) => str ? str.replace(/\s+/g, ' ').trim() : '';

function parseDateString(str) {
  if (!str) return null;
  
  // ตัดเวลาออก รองรับทั้งแบบมี T และแบบเว้นวรรค
  let clean = str.trim().split('T')[0].split(' ')[0]; 
  
  // รูปแบบมีขีด (เช่น 2026-09-16 หรือ 16-09-2026)
  if (clean.includes('-')) {
    let parts = clean.split('-');
    if (parts.length === 3) {
      let y = parseInt(parts[0], 10), m = parseInt(parts[1], 10), d = parseInt(parts[2], 10);
      if (parts[0] < 1000) { // ถ้ารูปแบบเป็น DD-MM-YYYY
         d = parseInt(parts[0], 10);
         m = parseInt(parts[1], 10);
         y = parseInt(parts[2], 10);
      }
      if (y > 2400) y -= 543;
      return { day: d, month: m, year: y };
    }
  }
  
  // รูปแบบมีสแลช (เช่น 14/10/2026)
  if (clean.includes('/')) {
    let parts = clean.split('/');
    if (parts.length === 3) {
      let p0 = parseInt(parts[0], 10);
      let p1 = parseInt(parts[1], 10);
      let p2 = parseInt(parts[2], 10);
      let y, m, d;
      
      if (p0 > 1000) { 
        // กรณี YYYY/MM/DD
        y = p0; m = p1; d = p2;
      } else {
        // กรณี DD/MM/YYYY (พบบ่อยสุดในไทย)
        d = p0; m = p1; y = p2;
      }
      
      if (y > 2400) y -= 543; 
      return { day: d, month: m, year: y };
    }
  }
  return null;
}

function formatMonthThai(dateObj) {
  if (!dateObj) return "";
  const months = ["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];
  return `ประจำเดือน${months[dateObj.month - 1]} ${dateObj.year + 543}`;
}

function formatThaiDateFromObj(dateObj) {
  if (!dateObj) return "";
  const months = ["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];
  return `${dateObj.day} ${months[dateObj.month - 1]} ${dateObj.year + 543}`;
}

function isSameDateObj(d1, d2) {
  if (!d1 || !d2) return false;
  return d1.day === d2.day && d1.month === d2.month && d1.year === d2.year;
}

    // -------------------------------------------------------------
// เริ่มโหลดข้อมูล (ตั้งค่าเริ่มต้นเป็นเดือนปัจจุบัน)
// -------------------------------------------------------------
window.onload = function() {
  let today = new Date();
  let yyyy = today.getFullYear();
  let mm = String(today.getMonth() + 1).padStart(2, '0');
  
  // ใส่ค่าเริ่มต้นให้ input type="month"
  document.getElementById('monthPicker').value = `${yyyy}-${mm}`;
  updateReport();
};

function getMonthYearThai(dateObj) {
  if (!dateObj) return "";
  const months = ["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];
  return `${months[dateObj.month - 1]} ${dateObj.year + 543}`;
}

const reportSources = {
  traffic: { label:'จำนวนรถและหมวกนิรภัย', ids:['car','moto','nohelm'].flatMap(p => [1,3,4,5,6,'total'].map(n => p+'-'+n)) },
  incident:{ label:'รายงานเหตุ', ids:['wheel-clamp-total','inc-general','inc-work','inc-vehicle','inc-medical'] },
  lost:{ label:'ของหายและของที่พบ', ids:['inc-lost','inc-found','inc-return'] },
  cctv:{ label:'CCTV', ids:['cctv-total','cctv-found','cctv-notfound'] },
  vehicle:{ label:'ยานพาหนะและอุปกรณ์', ids:[] },
  fire:{ label:'ถังดับเพลิง', ids:['status-fire-ext'] }
};
let reportRun = null;
function reportCells(ids, text) {
  ids.forEach(id => { const cell = document.getElementById(id); if (cell) { cell.innerText = text; cell.title = ''; } });
}
function showReportProgress() {
  const run = reportRun, btn = document.getElementById('report-print'), msg = document.getElementById('report-load-status');
  const key = document.getElementById('monthPicker').value;
  const ready = !!run && run.key === key && Object.values(run.state).every(v => v === 'ok');
  if (btn) btn.disabled = !ready;
  document.body.classList.toggle('report-incomplete', !ready);
  if (msg) {
    if (!run || run.key !== key) msg.textContent = 'กรุณาเลือกเดือน';
    else {
      const failed = Object.keys(run.state).filter(k => run.state[k] === 'error').map(k => reportSources[k].label);
      const waiting = Object.values(run.state).includes('pending');
      msg.textContent = failed.length ? 'โหลดไม่สำเร็จ: ' + failed.join(', ') + ' กรุณาโหลดใหม่ก่อนพิมพ์' :
        waiting ? 'กำลังโหลดข้อมูลของเดือนที่เลือก…' : 'ข้อมูลพร้อมพิมพ์';
    }
  }
  return ready;
}
function printMonthlyReport() {
  if (showReportProgress()) window.print();
}
function reportPending(run,key) {
  return !!run && run === reportRun && run.key === document.getElementById('monthPicker').value && run.state[key] === 'pending';
}
function finishReportSource(run,key,ok) {
  if (!reportPending(run,key)) return;
  run.state[key] = ok ? 'ok' : 'error';
  if (!ok) {
    reportCells(key === 'vehicle' ? OPPE11_VEHICLE_IDS : reportSources[key].ids, 'โหลดข้อมูลไม่ได้');
    if(key === 'cctv') renderCCTVCounts(['—','—','—'],'โหลดสรุป CCTV ไม่สำเร็จ กรุณาลองใหม่ก่อนใช้รายงาน');
  }
  if (!Object.values(run.state).includes('pending')) clearTimeout(run.timeout);
  showReportProgress();
}
function reportLegacyCsv(run, key, url, minWidth, render) {
  function fail() { finishReportSource(run,key,false); }
  try { Papa.parse(url, {download:true, header:false, error:fail,
    complete(results) {
      if (!reportPending(run,key)) return;
      try {
        if (results?.meta?.aborted || results?.errors?.length || !Array.isArray(results?.data?.[0]) ||
            results.data[0].length < minWidth) throw Error('Invalid source');
        render(results);
        finishReportSource(run,key,true);
      } catch (_) { fail(); }
    }
  }); } catch (_) { fail(); }
}

function updateReport() {
  const picker = document.getElementById('monthPicker');
  if (reportRun) clearTimeout(reportRun.timeout);
  reportRun = null;
  for (const [key,source] of Object.entries(reportSources)) reportCells(key === 'vehicle' ? OPPE11_VEHICLE_IDS : source.ids,'—');
  renderCCTVCounts(['—','—','—'],'');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(picker.value)) { showReportProgress(); return; }
  const run = reportRun = { key:picker.value, state:Object.fromEntries(Object.keys(reportSources).map(k => [k,'pending'])) };
  run.timeout = setTimeout(() => Object.keys(run.state).forEach(k => finishReportSource(run,k,false)),45000);
  showReportProgress();

  const parts = picker.value.split('-');
  const selectedDateObj = {
    year: parseInt(parts[0], 10),
    month: parseInt(parts[1], 10),
    day: new Date().getDate()
  };

  const monthYearStr = getMonthYearThai(selectedDateObj);

  if(document.getElementById('subjectMonthText')) {
      document.getElementById('subjectMonthText').innerText = monthYearStr;
  }
  
  if(document.getElementById('monthText')) {
      document.getElementById('monthText').innerText = "ประจำเดือน" + monthYearStr;
  }

  // ดึงข้อมูลจราจรมาลงตาราง
  fetchTrafficData(selectedDateObj, run);
  
  // 🌟 เพิ่มบรรทัดนี้: ดึงข้อมูลเหตุการณ์ (เช่น บังคับล้อ) มาลงตาราง
  fetchIncidentData(selectedDateObj, run);
  fetchLostAndFoundData(selectedDateObj, run);
  fetchCCTVData(selectedDateObj, run);
  // 🌟 เพิ่มบรรทัดนี้: ดึงข้อมูลตรวจยานพาหนะ
  fetchVehicleCheckData(selectedDateObj, run);
  fetchFireExtinguisherData(selectedDateObj, run);
}

// -------------------------------------------------------------
// ดึงข้อมูลการจราจรและนำไปหยอดลงในตาราง (เพิ่มระบบเคลียร์แคช)
// -------------------------------------------------------------
function fetchTrafficData(selectedDateObj, run) {
  // เพิ่มเวลาปัจจุบันต่อท้าย URL เพื่อบังคับให้เบราว์เซอร์ดึงข้อมูลใหม่ (ไม่ใช้แคชเก่า)
  const noCacheUrl = TRAFFIC_URL + "&t=" + new Date().getTime();

  reportLegacyCsv(run,'traffic',noCacheUrl,17, function(results) {
      const data = results.data;
      
      let td = {
        car: [0,0,0,0,0],
        moto: [0,0,0,0,0],
        nohelm: [0,0,0,0,0]
      };

      for (let i = 1; i < data.length; i++) { 
        let row = data[i];
        if (row && row[0]) {
          let rowDateObj = parseDateString(row[0]);
          
          if (rowDateObj && rowDateObj.month === selectedDateObj.month && rowDateObj.year === selectedDateObj.year) {
            
            // คอลัมน์ C-G (Index 2-6) : รถยนต์
            td.car[0] += (parseInt(row[2]) || 0);
            td.car[1] += (parseInt(row[3]) || 0);
            td.car[2] += (parseInt(row[4]) || 0);
            td.car[3] += (parseInt(row[5]) || 0);
            td.car[4] += (parseInt(row[6]) || 0);
            
            // คอลัมน์ H-L (Index 7-11) : รถจักรยานยนต์
            td.moto[0] += (parseInt(row[7]) || 0);
            td.moto[1] += (parseInt(row[8]) || 0);
            td.moto[2] += (parseInt(row[9]) || 0);
            td.moto[3] += (parseInt(row[10]) || 0);
            td.moto[4] += (parseInt(row[11]) || 0);
            
            // คอลัมน์ M-Q (Index 12-16) : ไม่สวมหมวกนิรภัย
            td.nohelm[0] += (parseInt(row[12]) || 0);
            td.nohelm[1] += (parseInt(row[13]) || 0);
            td.nohelm[2] += (parseInt(row[14]) || 0);
            td.nohelm[3] += (parseInt(row[15]) || 0);
            td.nohelm[4] += (parseInt(row[16]) || 0);
          }
        }
      }

      renderTrafficToTable(td);
  });
}

function renderTrafficToTable(td) {
  // ฟังก์ชันคำนวณผลรวม
  const sum = (arr) => arr.reduce((a, b) => a + b, 0);

  // หยอดตัวเลขรถยนต์ (เอา || '' ออก เพื่อให้แสดงเลข 0 ได้)
  if(document.getElementById('car-1')) {
    document.getElementById('car-1').innerText = td.car[0];
    document.getElementById('car-3').innerText = td.car[1];
    document.getElementById('car-4').innerText = td.car[2];
    document.getElementById('car-5').innerText = td.car[3];
    document.getElementById('car-6').innerText = td.car[4];
    document.getElementById('car-total').innerText = sum(td.car);
  }

  // หยอดตัวเลขมอเตอร์ไซค์
  if(document.getElementById('moto-1')) {
    document.getElementById('moto-1').innerText = td.moto[0];
    document.getElementById('moto-3').innerText = td.moto[1];
    document.getElementById('moto-4').innerText = td.moto[2];
    document.getElementById('moto-5').innerText = td.moto[3];
    document.getElementById('moto-6').innerText = td.moto[4];
    document.getElementById('moto-total').innerText = sum(td.moto);
  }

  // หยอดตัวเลขไม่สวมหมวกนิรภัย
  if(document.getElementById('nohelm-1')) {
    document.getElementById('nohelm-1').innerText = td.nohelm[0];
    document.getElementById('nohelm-3').innerText = td.nohelm[1];
    document.getElementById('nohelm-4').innerText = td.nohelm[2];
    document.getElementById('nohelm-5').innerText = td.nohelm[3];
    document.getElementById('nohelm-6').innerText = td.nohelm[4];
    document.getElementById('nohelm-total').innerText = sum(td.nohelm);
  }
}

// -------------------------------------------------------------
// ระบบคลิกเพื่อพิมพ์แก้ข้อความในตารางได้เอง
// -------------------------------------------------------------
function makeAllTablesEditable() {
  const allTableCells = document.querySelectorAll('table td, table th');
  allTableCells.forEach(td => {
    if (!td.hasAttribute('contenteditable')) {
      td.setAttribute('contenteditable', 'true');
      td.addEventListener('focus', function() {
        this.style.outline = '1px dashed #999';
        this.style.backgroundColor = '#fafafa';
      });
      td.addEventListener('blur', function() {
        this.style.outline = 'none';
        this.style.backgroundColor = '';
      });
    }
  });
}

const tableObserver = new MutationObserver(() => { makeAllTablesEditable(); });
tableObserver.observe(document.body, { childList: true, subtree: true });
makeAllTablesEditable();

// -------------------------------------------------------------
// ดึงข้อมูลเหตุการณ์ต่างๆ (เช่น บังคับล้อ และเหตุความปลอดภัย)
// -------------------------------------------------------------
function fetchIncidentData(selectedDateObj, run) {
  // INCIDENT_URL ถูกประกาศไว้ใน config.js แล้ว (gid=480256005)
  const noCacheUrl = INCIDENT_URL + "&t=" + new Date().getTime();

  reportLegacyCsv(run,'incident',noCacheUrl,15, function(results) {
      const data = results.data;
      
      // สร้างตัวแปรเก็บจำนวนของแต่ละเหตุการณ์
      let counts = {
        wheelClamp: 0,
        general: 0,
        work: 0,
        vehicle: 0,
        medical: 0,
      };

      for (let i = 1; i < data.length; i++) { 
        let row = data[i];
        
        if (row && row[0]) {
          let rowDateObj = parseDateString(row[0]); 
          
          if (rowDateObj && rowDateObj.month === selectedDateObj.month && rowDateObj.year === selectedDateObj.year) {
            
            // คอลัมน์ O คือ Index 14 
            let incidentType = row[14] ? row[14].trim() : "";
            
            // ตรวจสอบและบวกจำนวนตามประเภทเหตุการณ์
            if (incidentType === "บังคับล้อ") counts.wheelClamp++;
            else if (incidentType === "อุบัติเหตุทั่วไป") counts.general++;
            else if (incidentType === "อุบัติเหตุจากการทำงาน") counts.work++;
            else if (incidentType === "อุบัติเหตุจากยานพาหนะ") counts.vehicle++;
            // รองรับทั้งชื่อแบบเก่าและใหม่ใน Google Sheet
            else if (incidentType === "รับส่งผู้ป่วย" || incidentType === "เหตุเจ็บป่วย รับ-ส่งผู้ป่วยทั่วไป") counts.medical++;
          }
        }
      }

      // นำจำนวนที่นับได้ไปแสดงในตารางบนหน้าเว็บ
      if(document.getElementById('wheel-clamp-total')) document.getElementById('wheel-clamp-total').innerText = counts.wheelClamp || 0;
      if(document.getElementById('inc-general')) document.getElementById('inc-general').innerText = counts.general || 0;
      if(document.getElementById('inc-work')) document.getElementById('inc-work').innerText = counts.work || 0;
      if(document.getElementById('inc-vehicle')) document.getElementById('inc-vehicle').innerText = counts.vehicle || 0;
      if(document.getElementById('inc-medical')) document.getElementById('inc-medical').innerText = counts.medical || 0;
  });
}

// -------------------------------------------------------------
// ดึงข้อมูลแจ้งของหาย / เก็บของได้ จากอีกไฟล์ Sheet
// -------------------------------------------------------------
function fetchLostAndFoundData(selectedDateObj, run) {
  const noCacheUrl = LOST_FOUND_URL + "&t=" + new Date().getTime();

  reportLegacyCsv(run,'lost',noCacheUrl,3, function(results) {
      const data = results.data;
      
      let counts = {
        lost: 0,
        found: 0,
        returnItem: 0
      };

      for (let i = 1; i < data.length; i++) { 
        let row = data[i];
        
        if (row && row[0]) {
          // คอลัมน์ A เป็นวันที่ในรูปแบบเดียวกัน (เช่น 2026-10-06 21:55:34)
          // สามารถใช้ฟังก์ชัน parseDateString เดิมได้เลย
          let rowDateObj = parseDateString(row[0]); 
          
          if (rowDateObj && rowDateObj.month === selectedDateObj.month && rowDateObj.year === selectedDateObj.year) {
            
            // ประเภท (สิ่งของสูญหาย, พบสิ่งของ, รับของคืน) อยู่ในคอลัมน์ C (Index 2)
            let incidentType = row[2] ? row[2].trim() : "";
            
            if (incidentType === "สิ่งของสูญหาย") counts.lost++;
            else if (incidentType === "พบสิ่งของ") counts.found++;
            else if (incidentType === "รับของคืน") counts.returnItem++;
          }
        }
      }

      // นำไปหยอดลงตาราง
      if(document.getElementById('inc-lost')) document.getElementById('inc-lost').innerText = counts.lost || 0;
      if(document.getElementById('inc-found')) document.getElementById('inc-found').innerText = counts.found || 0;
      if(document.getElementById('inc-return')) document.getElementById('inc-return').innerText = counts.returnItem || 0;
  });
}
// -------------------------------------------------------------
// ดึงข้อมูลการขอดูกล้อง CCTV
// -------------------------------------------------------------
let cctvRequestSequence = 0;
let cctvPendingRequest = null;

function renderCCTVCounts(values, message) {
  ['cctv-total','cctv-found','cctv-notfound'].forEach((id, i) => {
    const cell = document.getElementById(id);
    if (cell) cell.textContent = String(values[i]);
  });
  const note = document.getElementById('cctv-note');
  if (note) { note.textContent = message; note.closest('tr').hidden = !message; }
}

async function fetchCCTVData(selectedDateObj, run) {
  const requestNo = ++cctvRequestSequence;
  if (cctvPendingRequest) cctvPendingRequest.abort();
  const controller = new AbortController();
  cctvPendingRequest = controller;
  const timeout = setTimeout(() => controller.abort(), 15000);
  const month = selectedDateObj.year + '-' + String(selectedDateObj.month).padStart(2, '0');
  renderCCTVCounts(['—','—','—'], 'กำลังโหลดสรุปข้อมูล CCTV…');
  try {
    const endpoint = new URL(CCTV_SUMMARY_URL);
    endpoint.searchParams.set('month', month);
    const response = await fetch(endpoint.toString(), {credentials:'omit',cache:'no-store',signal:controller.signal});
    if (!response.ok) throw Error('CCTV unavailable');
    const r = await response.json();
    if (!r || r.ok !== true || r.month !== month ||
        ![r.total,r.found,r.notFound,r.unclassified].every(n => Number.isSafeInteger(n) && n >= 0) ||
        r.total !== r.found + r.notFound + r.unclassified) throw Error('Invalid CCTV summary');
    if (requestNo !== cctvRequestSequence || !reportPending(run,'cctv')) return;
    renderCCTVCounts([r.total,r.found,r.notFound], r.unclassified ?
      'ไม่ระบุผลพบภาพ/ไม่พบภาพในต้นทาง ' + r.unclassified + ' เคส' : '');
    finishReportSource(run,'cctv',true);
  } catch (_) {
    if (requestNo === cctvRequestSequence) finishReportSource(run,'cctv',false);
  } finally {
    clearTimeout(timeout);
    if (requestNo === cctvRequestSequence) cctvPendingRequest = null;
  }
}
// -------------------------------------------------------------
// ดึงข้อมูลการตรวจสภาพยานพาหนะและอุปกรณ์ตามวันที่ตรวจจริง
// -------------------------------------------------------------
const OPPE11_EQUIPMENT_TEXT = {
  ready: "พร้อมใช้งาน", notReady: "ไม่พร้อมใช้งาน",
  noData: "ไม่มีผลตรวจ", error: "โหลดข้อมูลไม่ได้", loading: "กำลังโหลดข้อมูล"
};
const OPPE11_EQUIPMENT_FIELDS = {
  "eq-light": "checkBody", "eq-wheel": "checkTires", "eq-radio": "checkBrakes",
  "eq-barrier": "checkLights", "eq-cone": "checkHorn", "eq-baton": "checkFluids",
  "eq-firstaid": "checkBattery"
};
const OPPE11_VEHICLE_FIELDS = [
  ["status-golf8", "รถกอล์ฟEVT8ที่นั่ง"], ["status-golfmed", "รถกอล์ฟEVTพยาบาล"], ["status-moto1", "1กฮ1385นฐ"],
  ["status-moto2", "1กฮ1384นฐ"], ["status-moto3", "1กฮ1383นฐ"]
];
const OPPE11_TRAFFIC_UNIT = "งานจราจรและความปลอดภัย";
const OPPE11_MIN_READY_EXTINGUISHERS = 15; // เกณฑ์เดิมของรายงาน
const OPPE11_VEHICLE_IDS = OPPE11_VEHICLE_FIELDS.map(x => x[0]).concat(Object.keys(OPPE11_EQUIPMENT_FIELDS), ["eq-aed", "eq-board"]);
let oppe11VehicleRequest = 0;
let oppe11FireRequest = 0;

function oppe11InspectionDate(value) {
  const text = String(value ?? "").trim().replace(/[๐-๙]/g, digit => String("๐๑๒๓๔๕๖๗๘๙".indexOf(digit)));
  const m = text.match(/^(\d{1,4})([/-])(\d{1,2})\2(\d{1,4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?(?:Z|[+-]\d{2}:?\d{2})?$/);
  if (!m || (m[1].length !== 4 && m[4].length !== 4)) return null;
  let year = Number(m[1].length === 4 ? m[1] : m[4]);
  if (year >= 2400) year -= 543;
  const month = Number(m[3]), day = Number(m[1].length === 4 ? m[4] : m[1]);
  const hour = Number(m[5] || 0), minute = Number(m[6] || 0), second = Number(m[7] || 0);
  const utc = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  if (utc.getUTCFullYear() !== year || utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day ||
      hour > 23 || minute > 59 || second > 59) return null;
  return { year, month, key: utc.getTime() };
}

function oppe11InspectionSortKey(inspection, recorded, order, selected) {
  // ใช้เวลาในคอลัมน์ A เฉพาะระเบียนเก่าที่ไม่เคยเก็บวันที่ตรวจจริง
  const entryDate = oppe11InspectionDate(recorded);
  const inspectionDate = String(inspection ?? "").trim() ? oppe11InspectionDate(inspection) : entryDate;
  if (!inspectionDate || inspectionDate.year !== selected.year || inspectionDate.month !== selected.month) return null;
  return [inspectionDate.key, entryDate?.key ?? -Infinity, order];
}

function oppe11IsLater(a, b) {
  if (!b) return true;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}

function oppe11StatusText(value) {
  const item = String(value ?? "").trim().replace(/^(?:ไฟฉุกเฉิน|ที่ล็อคล้อ|วิทยุสื่อสาร|แผง(?:กั้น)?|กรวยยาง|กระบองไฟ|ชุดปฐมพยาบาล|AED|บอร์ด)(?:\s*[:：]\s*)/i, "");
  if (/^(?:ไม่\s*พร้อม|ไม่\s*ปกติ|ชำรุด|มีชำรุด)/.test(item)) return OPPE11_EQUIPMENT_TEXT.notReady;
  if (/^(?:พร้อม(?:ใช้งาน)?|ปกติ)(?:$|[\s:：-])/.test(item)) return OPPE11_EQUIPMENT_TEXT.ready;
  return "";
}

function oppe11EquipmentColumns(data, required) {
  if (!Array.isArray(data?.[0])) throw new Error("Missing inspection headers");
  const header = data[0].map(v => String(v ?? "").replace(/^\uFEFF/, "").trim());
  return Object.fromEntries(required.map(name => {
    const index = header.indexOf(name);
    if (index < 0 || index !== header.lastIndexOf(name)) throw new Error("Invalid inspection column: " + name);
    return [name, index];
  }));
}

function oppe11SetEquipmentCell(id, value, note = "") {
  const target = document.getElementById(id);
  if (target) {
    target.innerText = value;
    target.title = note;
  }
}

function oppe11MonthlyVehicleStatuses(data, selected) {
  const c = oppe11EquipmentColumns(data, ["timestamp", "department", "inspectDate", "vehiclePlate", "finalStatus", "checkEngine", ...Object.values(OPPE11_EQUIPMENT_FIELDS)]);
  const latest = {};
  function add(id, raw, sortKey) {
    const value = oppe11StatusText(raw);
    if (value && oppe11IsLater(sortKey, latest[id]?.sortKey)) latest[id] = { value, sortKey };
  }
  data.slice(1).forEach((row, order) => {
    if (!Array.isArray(row)) return;
    const department = String(row[c.department] ?? "").trim();
    const key = oppe11InspectionSortKey(row[c.inspectDate], row[c.timestamp], order, selected);
    if (!key) return;
    const vehicle = String(row[c.vehiclePlate] ?? "").replace(/\s+/g, "");
    if (vehicle.includes("ตรวจอุปกรณ์จราจรและฉุกเฉิน")) {
      if (department !== "อุปกรณ์ความปลอดภัย" && department !== OPPE11_TRAFFIC_UNIT) return;
      for (const [id, field] of Object.entries(OPPE11_EQUIPMENT_FIELDS)) add(id, row[c[field]], key);
      const combined = String(row[c.checkEngine] ?? "");
      const pair = combined.split("/");
      if (pair.length >= 2) {
        add("eq-aed", pair[0], key);
        add("eq-board", pair[1], key);
      } else if (/^\s*AED\s*[:：]/i.test(combined)) add("eq-aed", combined, key);
      else if (/^\s*บอร์ด\s*[:：]/.test(combined)) add("eq-board", combined, key);
      else {
        add("eq-aed", combined, key);
        add("eq-board", combined, key);
      }
    } else if (department === OPPE11_TRAFFIC_UNIT) {
      const id = OPPE11_VEHICLE_FIELDS.find(([, label]) => vehicle.includes(label))?.[0];
      if (id) add(id, row[c.finalStatus], key);
    }
  });
  return Object.fromEntries(OPPE11_VEHICLE_IDS.map(id => [id, latest[id]?.value ?? OPPE11_EQUIPMENT_TEXT.noData]));
}

function oppe11MonthlyExtinguisherStatus(data, selected) {
  const c = oppe11EquipmentColumns(data, ["Column 1", "วันที่ตรวจ", "หน่วยงาน", "เลขที่ถัง", "รหัสครุภัณฑ์", "สรุปผล"]);
  const latest = new Map();
  const assetKey = value => {
    const key = String(value ?? "").replace(/\s+/g, "").trim();
    return !key || /^[-–—]+$/.test(key) ? "" : key;
  };
  data.slice(1).forEach((row, order) => {
    if (!Array.isArray(row) || String(row[c["หน่วยงาน"]] ?? "").trim() !== OPPE11_TRAFFIC_UNIT) return;
    const key = oppe11InspectionSortKey(row[c["วันที่ตรวจ"]], row[c["Column 1"]], order, selected);
    const asset = assetKey(row[c["รหัสครุภัณฑ์"]]) || assetKey(row[c["เลขที่ถัง"]]);
    if (!key || !asset || !oppe11IsLater(key, latest.get(asset)?.key)) return;
    latest.set(asset, { key, status: oppe11StatusText(row[c["สรุปผล"]]) });
  });
  const results = [...latest.values()].map(x => x.status).filter(Boolean);
  const ready = results.filter(x => x === OPPE11_EQUIPMENT_TEXT.ready).length;
  return {
    ready, inspected: results.length,
    value: !results.length ? OPPE11_EQUIPMENT_TEXT.noData :
      ready >= OPPE11_MIN_READY_EXTINGUISHERS ? OPPE11_EQUIPMENT_TEXT.ready : OPPE11_EQUIPMENT_TEXT.notReady
  };
}

function oppe11ParseInspectionCsv(url, onResult, onError) {
  Papa.parse(url + "&t=" + Date.now(), {
    download: true, header: false, skipEmptyLines: "greedy",
    complete(results) {
      if (results?.meta?.aborted || results?.errors?.length || !Array.isArray(results?.data)) {
        onError();
        return;
      }
      try { onResult(results.data); } catch (_) { onError(); }
    },
    error: onError
  });
}

function fetchVehicleCheckData(selectedDateObj, run) {
  const request = ++oppe11VehicleRequest;
  OPPE11_VEHICLE_IDS.forEach(id => oppe11SetEquipmentCell(id, OPPE11_EQUIPMENT_TEXT.loading));
  oppe11ParseInspectionCsv(VEHICLE_CHECK_URL, data => {
    if (request !== oppe11VehicleRequest || !reportPending(run,'vehicle')) return;
    const values = oppe11MonthlyVehicleStatuses(data, selectedDateObj);
    Object.entries(values).forEach(([id, value]) => oppe11SetEquipmentCell(id, value));
    finishReportSource(run,'vehicle',true);
  }, () => finishReportSource(run,'vehicle',false));
}

function fetchFireExtinguisherData(selectedDateObj, run) {
  const request = ++oppe11FireRequest, id = "status-fire-ext";
  oppe11SetEquipmentCell(id, OPPE11_EQUIPMENT_TEXT.loading);
  oppe11ParseInspectionCsv(FIRE_EXT_URL, data => {
    if (request !== oppe11FireRequest || !reportPending(run,'fire')) return;
    const result = oppe11MonthlyExtinguisherStatus(data, selectedDateObj);
    const note = result.inspected ? "พร้อมใช้งาน " + result.ready + " จาก " + result.inspected +
      " ถังที่มีผลตรวจ (เกณฑ์เดิม: พร้อมใช้งานอย่างน้อย " + OPPE11_MIN_READY_EXTINGUISHERS + " ถัง)" : "";
    oppe11SetEquipmentCell(id, result.value, note);
    finishReportSource(run,'fire',true);
  }, () => finishReportSource(run,'fire',false));
}
