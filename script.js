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

function updateReport() {
  const picker = document.getElementById('monthPicker');
  if (!picker.value) return;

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
  fetchTrafficData(selectedDateObj);
  
  // 🌟 เพิ่มบรรทัดนี้: ดึงข้อมูลเหตุการณ์ (เช่น บังคับล้อ) มาลงตาราง
  fetchIncidentData(selectedDateObj);
  fetchLostAndFoundData(selectedDateObj);
  fetchCCTVData(selectedDateObj);
  // 🌟 เพิ่มบรรทัดนี้: ดึงข้อมูลตรวจยานพาหนะ
  fetchVehicleCheckData(selectedDateObj);
  fetchFireExtinguisherData(selectedDateObj);
}

// -------------------------------------------------------------
// ดึงข้อมูลการจราจรและนำไปหยอดลงในตาราง (เพิ่มระบบเคลียร์แคช)
// -------------------------------------------------------------
function fetchTrafficData(selectedDateObj) {
  // เพิ่มเวลาปัจจุบันต่อท้าย URL เพื่อบังคับให้เบราว์เซอร์ดึงข้อมูลใหม่ (ไม่ใช้แคชเก่า)
  const noCacheUrl = TRAFFIC_URL + "&t=" + new Date().getTime();

  Papa.parse(noCacheUrl, {
    download: true,
    header: false, 
    complete: function(results) {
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
    }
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
function fetchIncidentData(selectedDateObj) {
  // INCIDENT_URL ถูกประกาศไว้ใน config.js แล้ว (gid=480256005)
  const noCacheUrl = INCIDENT_URL + "&t=" + new Date().getTime();

  Papa.parse(noCacheUrl, {
    download: true,
    header: false, 
    complete: function(results) {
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
    }
  });
}

// -------------------------------------------------------------
// ดึงข้อมูลแจ้งของหาย / เก็บของได้ จากอีกไฟล์ Sheet
// -------------------------------------------------------------
function fetchLostAndFoundData(selectedDateObj) {
  const noCacheUrl = LOST_FOUND_URL + "&t=" + new Date().getTime();

  Papa.parse(noCacheUrl, {
    download: true,
    header: false, 
    complete: function(results) {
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
    }
  });
}
// -------------------------------------------------------------
// ดึงข้อมูลการขอดูกล้อง CCTV
// -------------------------------------------------------------
function fetchCCTVData(selectedDateObj) {
  const noCacheUrl = CCTV_URL + "&t=" + new Date().getTime();

  Papa.parse(noCacheUrl, {
    download: true,
    header: false, 
    complete: function(results) {
      const data = results.data;
      
      let counts = {
        total: 0,
        found: 0,
        notFound: 0
      };

      for (let i = 1; i < data.length; i++) { 
        let row = data[i];
        
        // วันที่อยู่คอลัมน์ B (Index 1)
        if (row && row[1]) {
          let rowDateObj = parseDateString(row[1]); 
          
          if (rowDateObj && rowDateObj.month === selectedDateObj.month && rowDateObj.year === selectedDateObj.year) {
            
            // นับจำนวนเคสทั้งหมดที่เกิดขึ้นในเดือนนั้น
            counts.total++; 
            
            // ผลการตรวจสอบอยู่คอลัมน์ AR (Index 43: A=0, B=1, ... AR=43)
            let result = row[43] ? row[43].trim() : "";
            
            // 🌟 แก้ไขให้ตรงกับคำในชีตคือ "พบ" และ "ไม่พบ"
            if (result === "พบ") counts.found++;
            else if (result === "ไม่พบ") counts.notFound++;
          }
        }
      }

      // นำข้อมูลไปหยอดลงตาราง
      if(document.getElementById('cctv-total')) document.getElementById('cctv-total').innerText = counts.total || 0;
      if(document.getElementById('cctv-found')) document.getElementById('cctv-found').innerText = counts.found || 0;
      if(document.getElementById('cctv-notfound')) document.getElementById('cctv-notfound').innerText = counts.notFound || 0;
    }
  });
}
// -------------------------------------------------------------
// ดึงข้อมูลการตรวจสภาพยานพาหนะ และ อุปกรณ์ต่างๆ (ดึงล่าสุด)
// -------------------------------------------------------------
function fetchVehicleCheckData(selectedDateObj) {
  const noCacheUrl = VEHICLE_CHECK_URL + "&t=" + new Date().getTime();

  Papa.parse(noCacheUrl, {
    download: true,
    header: false, 
    complete: function(results) {
      const data = results.data;
      
      // ตัวแปรเก็บสถานะยานพาหนะ
      let vehicleStatus = { golf8: "", golfmed: "", moto1: "", moto2: "", moto3: "" };
      
      // ตัวแปรเก็บสถานะอุปกรณ์
      let eqStatus = { light: "", wheel: "", radio: "", barrier: "", cone: "", baton: "", firstaid: "", aed: "", board: "" };

      // ฟังก์ชันช่วยแปลงข้อความเป็น พร้อมใช้งาน / ไม่พร้อมใช้งาน
      const getStatusText = (text) => {
        if (!text) return "";
        if (text.includes("ชำรุด") || text.includes("ไม่พร้อม")) return "ไม่พร้อมใช้งาน";
        if (text.includes("ปกติ") || text.includes("พร้อม")) return "พร้อมใช้งาน";
        return ""; 
      };

      // วนลูปจากล่างขึ้นบนเพื่อเอาข้อมูลล่าสุด
      for (let i = data.length - 1; i >= 1; i--) { 
        let row = data[i];
        
        if (row && row[0]) {
          let rowDateObj = parseDateString(row[0]); 
          
          if (rowDateObj && rowDateObj.month === selectedDateObj.month && rowDateObj.year === selectedDateObj.year) {
            
            let vehicleName = row[3] ? row[3].replace(/\s+/g, '') : ""; // คอลัมน์ D
            let rawStatus = row[13] ? row[13].trim() : ""; // คอลัมน์ N (สถานะรวม)
            let displayStatus = getStatusText(rawStatus);

            // ==========================================
            // 1. หมวดหมู่: ยานพาหนะ
            // ==========================================
            if (vehicleName.includes("8ที่นั่ง") && vehicleStatus.golf8 === "") vehicleStatus.golf8 = displayStatus;
            else if (vehicleName.includes("พยาบาล") && vehicleStatus.golfmed === "") vehicleStatus.golfmed = displayStatus;
            else if (vehicleName.includes("1กฮ1385นฐ") && vehicleStatus.moto1 === "") vehicleStatus.moto1 = displayStatus;
            else if (vehicleName.includes("1กฮ1384นฐ") && vehicleStatus.moto2 === "") vehicleStatus.moto2 = displayStatus;
            else if (vehicleName.includes("1กฮ1383นฐ") && vehicleStatus.moto3 === "") vehicleStatus.moto3 = displayStatus;

            // ==========================================
            // 2. หมวดหมู่: อุปกรณ์ (ตรวจอุปกรณ์จราจรและฉุกเฉิน)
            // ==========================================
            else if (vehicleName.includes("ตรวจอุปกรณ์จราจรและฉุกเฉิน")) {
                // คอลัมน์ F ถึง L
                if (eqStatus.light === "") eqStatus.light = getStatusText(row[5]);
                if (eqStatus.wheel === "") eqStatus.wheel = getStatusText(row[6]);
                if (eqStatus.radio === "") eqStatus.radio = getStatusText(row[7]);
                if (eqStatus.barrier === "") eqStatus.barrier = getStatusText(row[8]);
                if (eqStatus.cone === "") eqStatus.cone = getStatusText(row[9]);
                if (eqStatus.baton === "") eqStatus.baton = getStatusText(row[10]);
                if (eqStatus.firstaid === "") eqStatus.firstaid = getStatusText(row[11]);
                
                // คอลัมน์ M (Index 12) มีทั้ง AED และ บอร์ด คั่นด้วย "/"
                let m_col = row[12] ? row[12] : "";
                if (eqStatus.aed === "" || eqStatus.board === "") {
                    let parts = m_col.split('/');
                    if (parts.length >= 2) {
                        if (eqStatus.aed === "") eqStatus.aed = getStatusText(parts[0]);
                        if (eqStatus.board === "") eqStatus.board = getStatusText(parts[1]);
                    } else {
                        // กรณีไม่ได้พิมพ์ "/" คั่น ให้เช็กข้อความรวมไปเลย
                        if (eqStatus.aed === "") eqStatus.aed = getStatusText(m_col);
                        if (eqStatus.board === "") eqStatus.board = getStatusText(m_col);
                    }
                }
            }
          }
        }
      }

      // หยอดสถานะยานพาหนะลงตาราง
      if(document.getElementById('status-golf8')) document.getElementById('status-golf8').innerText = vehicleStatus.golf8;
      if(document.getElementById('status-golfmed')) document.getElementById('status-golfmed').innerText = vehicleStatus.golfmed;
      if(document.getElementById('status-moto1')) document.getElementById('status-moto1').innerText = vehicleStatus.moto1;
      if(document.getElementById('status-moto2')) document.getElementById('status-moto2').innerText = vehicleStatus.moto2;
      if(document.getElementById('status-moto3')) document.getElementById('status-moto3').innerText = vehicleStatus.moto3;

      // หยอดสถานะอุปกรณ์ลงตาราง
      if(document.getElementById('eq-light')) document.getElementById('eq-light').innerText = eqStatus.light;
      if(document.getElementById('eq-wheel')) document.getElementById('eq-wheel').innerText = eqStatus.wheel;
      if(document.getElementById('eq-radio')) document.getElementById('eq-radio').innerText = eqStatus.radio;
      if(document.getElementById('eq-barrier')) document.getElementById('eq-barrier').innerText = eqStatus.barrier;
      if(document.getElementById('eq-cone')) document.getElementById('eq-cone').innerText = eqStatus.cone;
      if(document.getElementById('eq-baton')) document.getElementById('eq-baton').innerText = eqStatus.baton;
      if(document.getElementById('eq-firstaid')) document.getElementById('eq-firstaid').innerText = eqStatus.firstaid;
      if(document.getElementById('eq-aed')) document.getElementById('eq-aed').innerText = eqStatus.aed;
      if(document.getElementById('eq-board')) document.getElementById('eq-board').innerText = eqStatus.board;
    }
  });
}

// -------------------------------------------------------------
// ดึงข้อมูลการตรวจถังดับเพลิง (มากกว่า 15 ถัง = พร้อมใช้งาน)
// -------------------------------------------------------------
function fetchFireExtinguisherData(selectedDateObj) {
  const noCacheUrl = FIRE_EXT_URL + "&t=" + new Date().getTime();

  Papa.parse(noCacheUrl, {
    download: true,
    header: false, 
    complete: function(results) {
      const data = results.data;
      
      let passCount = 0; // ตัวนับจำนวนถังที่พร้อมใช้งาน

      for (let i = 1; i < data.length; i++) { 
        let row = data[i];
        
        // วันที่อยู่คอลัมน์ A (Index 0)
        if (row && row[0]) {
          let rowDateObj = parseDateString(row[0]); 
          
          if (rowDateObj && rowDateObj.month === selectedDateObj.month && rowDateObj.year === selectedDateObj.year) {
            
            // สมมติว่าสถานะสรุปผลการตรวจอยู่ที่คอลัมน์ M (Index 12) ของชีตถังดับเพลิง
            // จากภาพตัวอย่างคอลัมน์ M คือ "สรุปผล" (คุณสามารถเปลี่ยน Index 12 ให้ตรงกับคอลัมน์ "สรุปผล" จริงๆ ของชีตได้ครับ)
            let finalStatus = row[12] ? row[12].trim() : "";
            
            // เช็กว่าสถานะมีคำว่า "ปกติ" หรือไม่
            if (finalStatus.includes("ปกติ")) {
              passCount++;
            }
          }
        }
      }

      // ประมวลผลตามเงื่อนไข: ปกติ 15 ถังขึ้นไป = พร้อมใช้งาน
      let displayStatus = "";
      if (passCount >= 15) {
         displayStatus = "พร้อมใช้งาน";
      } else {
         displayStatus = "ไม่พร้อมใช้งาน";
      }

      // นำผลลัพธ์ไปแสดงบนหน้าเว็บ
      if(document.getElementById('status-fire-ext')) {
         document.getElementById('status-fire-ext').innerText = displayStatus;
      }
    }
  });
}