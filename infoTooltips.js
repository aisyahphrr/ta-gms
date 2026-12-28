// =============================================================================
// GENSET MONITORING SYSTEM (GMS) — MODUL TOOLTIP INFORMASI PRESENTASI
// File terpisah untuk menjaga app.js tetap fokus pada telemetri & DOM render.
//
// CARA ON / OFF FITUR TOOLTIP:
// Ubah nilai ENABLE_INFO_TOOLTIPS menjadi false untuk mematikan seluruh tooltip.
// =============================================================================

(function () {
  'use strict';

  const ENABLE_INFO_TOOLTIPS = true;
  if (typeof window !== 'undefined') {
    window.ENABLE_INFO_TOOLTIPS = ENABLE_INFO_TOOLTIPS;
  }

  if (!ENABLE_INFO_TOOLTIPS) return;

  // Kamus deskripsi reset reason ESP32-S3 (esp_reset_reason_t)
  const RESET_REASON_INFO = {
    POWERON: 'Menyala normal akibat sumber daya listrik baru terhubung (Power-On Reset).',
    SW_RESET: 'Restart terprogram via perangkat lunak (misal selesai update firmware OTA atau perintah reboot).',
    TASK_WDT: 'Task Watchdog Timer aktif — salah satu task FreeRTOS macet melebihi batas waktu.',
    INT_WDT: 'Interrupt Watchdog Timer aktif — gangguan pada handler interupsi CPU.',
    WDT: 'Watchdog Timer memicu reset otomatis untuk memulihkan sistem yang hang.',
    BROWNOUT: 'Tegangan catu daya ESP32-S3 turun di bawah ambang batas aman (< 2.4V) sehingga sistem mereset diri.',
    PANIC: 'Terjadi exception/panic pada kernel FreeRTOS sebelum reboot.',
    DEEPSLEEP: 'Bangun dari mode hemat daya Deep Sleep.',
    EXT_RESET: 'Reset manual melalui pin/tombol fisik EN (Reset) pada board.'
  };

  function formatHoursToHMS(hoursVal) {
    const num = parseFloat(hoursVal);
    if (isNaN(num) || num < 0) return null;
    const totalSec = Math.round(num * 3600);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${h} jam ${m} menit ${s} detik`;
  }

  function getSharedAttr(key, fallback) {
    const attrs = (typeof window !== 'undefined' && window.GMS_SHARED_ATTRIBUTES) ? window.GMS_SHARED_ATTRIBUTES : null;
    if (attrs && attrs[key] !== undefined && attrs[key] !== null && attrs[key] !== '') {
      return { val: attrs[key], isLive: true };
    }
    return { val: fallback, isLive: false };
  }

  function attrVal(key, fallback) {
    return getSharedAttr(key, fallback).val;
  }

  function attrSourceTag() {
    const attrs = (typeof window !== 'undefined' && window.GMS_SHARED_ATTRIBUTES) ? window.GMS_SHARED_ATTRIBUTES : null;
    return (attrs && Object.keys(attrs).length > 0)
      ? '[Sumber: Shared Attributes Mastify]'
      : '[Sumber: Nilai Default]';
  }

  // Konfigurasi tooltip statis & dinamis untuk seluruh panel dashboard
  const TOOLTIP_ITEMS = [
    // === HEADER ===
    {
      selector: '.brand-logo',
      title: 'Logo Sistem GMS (IPB × PT MASCH)',
      body: () => 'Genset Monitoring System (GMS) 3-Fasa Industri — Read-Only HMI berbasis ESP32-S3 FreeRTOS & Mastify IoT Cloud.'
    },
    {
      selector: '#btnModeLive',
      title: 'Mode Live REST API',
      body: () => `Mengambil data telemetri, alarm, & Shared Attributes resmi dari Mastify Cloud.\n• LED Hijau: Perangkat aktif & sinkron\n• LED Kuning: Data usang (>60s, HW Standby)\n• LED Abu-abu: Perangkat inactive di Mastify\n• LED Merah: Koneksi API/Proxy terputus\nInterval ESP32 (publish_interval_s): ${attrVal('publish_interval_s', 10)} detik`
    },
    {
      selector: '#btnModeOffline',
      title: 'Mode Simulasi Offline (Data Lab)',
      body: () => 'Menggunakan dataset lokal dataLab.js untuk demonstrasi tanpa koneksi internet.\nHotkey keyboard: 0 (Normal), 1 (Suhu), 2 (Oli), 3 (Tegangan), 4 (Frekuensi), 5 (Imbalance Arus), 6/7/8 (Sensor Fault AI1/AI2/AI3).'
    },
    {
      selector: '#lastSyncLabel',
      title: 'Status & Detail Durasi Sinkronisasi',
      body: (el) => {
        const detail = el.getAttribute('data-sync-detail') || 'Menampilkan waktu polling REST API terakhir dari browser ke server Mastify.';
        const rawTs = Number(el.getAttribute('data-sync-ts'));
        if (!rawTs || isNaN(rawTs) || rawTs <= 0) return detail;

        const diffSec = Math.max(0, Math.floor((Date.now() - rawTs) / 1000));
        const d = Math.floor(diffSec / 86400);
        const h = Math.floor((diffSec % 86400) / 3600);
        const m = Math.floor((diffSec % 3600) / 60);
        const s = diffSec % 60;
        const parts = [];
        if (d > 0) parts.push(`${d} hari`);
        if (h > 0 || d > 0) parts.push(`${h} jam`);
        if (m > 0 || h > 0 || d > 0) parts.push(`${m} menit`);
        parts.push(`${s} detik`);

        const lastHwTime = new Date(rawTs).toLocaleString('id-ID');
        return `${detail}\n\nData hardware terakhir masuk:\n• Waktu: ${lastHwTime} WIB\n• Selisih durasi: ${parts.join(' ')} yang lalu`;
      }
    },

    // === PANEL 01: STATUS & NILAI REAL-TIME ===
    {
      selector: '#engineStateCard',
      title: 'Engine State Machine (FSM)',
      body: () => 'Status operasi mesin genset dievaluasi oleh firmware ESP32-S3:\n• STOPPED: Mesin mati / siaga\n• STARTING: Proses starter & sinkronisasi (5s stabil)\n• RUNNING: Beroperasi nominal\n• STOPPING: Proses cooldown (10s)\n• FAULT: Trip proteksi kritis aktif'
    },
    {
      selector: '#valEngSpeedRpm',
      closest: '.aux-meta-badge',
      title: 'Putaran Mesin (RPM)',
      body: () => 'Kecepatan putar poros engkol generator 4-kutub (nominal 1500 RPM @ 50 Hz).\n\nRumus:\nRPM = (120 × Frekuensi) / Jumlah Kutub\nRPM = 30 × freq_hz'
    },
    {
      selector: '#valBatteryV',
      closest: '.aux-meta-badge',
      title: 'Tegangan Aki Starter (VB)',
      body: () => 'Tegangan DC baterai starter 24V (pembagi tegangan).\n• Normal: 25.0 – 28.0 V\n• Warning: 22.0 – 24.9 V\n• Critical: < 22.0 V atau > 29.5 V'
    },
    {
      selector: '#valFreqHz',
      closest: '.aux-meta-badge',
      title: 'Frekuensi Alternator (Hz)',
      body: () => {
        const wLo = attrVal('thr_freq_warn_lo', 49.0);
        const wHi = attrVal('thr_freq_warn_hi', 51.0);
        const cLo = attrVal('thr_freq_crit_lo', 48.0);
        const cHi = attrVal('thr_freq_crit_hi', 52.0);
        return `Frekuensi keluaran AC generator (nominal 50.0 Hz).\n• Normal: ${wLo} – ${wHi} Hz\n• Warning: ${cLo}–${wLo} atau ${wHi}–${cHi} Hz (debounce 5s)\n• Critical: ≤ ${cLo} atau ≥ ${cHi} Hz (debounce 5s)\n${attrSourceTag()}`;
      }
    },
    {
      selector: '#cardTemp',
      title: 'Suhu Coolant Engine (AI2 • PT100)',
      body: () => {
        const w = attrVal('thr_temp_warn', 90);
        const c = attrVal('thr_temp_crit', 100);
        const clr = attrVal('thr_temp_clr', 88);
        return `Sensor RTD PT100 (4–20 mA).\n• Normal: ≤ ${clr} °C (Clear)\n• Major/Warning: ≥ ${w} °C (debounce 10s)\n• Critical: ≥ ${c} °C (debounce 10s)\n• NAMUR NE43 Fault: ≤ 3.6 mA atau ≥ 21.0 mA\n\nRumus Konversi 4–20 mA:\nT = T_min + ((I_mA - 4) / 16) × (T_max - T_min)\n${attrSourceTag()}`;
      }
    },
    {
      selector: '#cardOil',
      title: 'Tekanan Oli Pelumas (AI1 • 4–20 mA)',
      body: () => {
        const wLo = attrVal('thr_oil_press_warn_lo', 3.5);
        const wHi = attrVal('thr_oil_press_warn_hi', 4.5);
        const cLo = attrVal('thr_oil_press_crit_lo', 2.5);
        const cHi = attrVal('thr_oil_press_crit_hi', 5.0);
        const clrLo = attrVal('thr_oil_press_clr_lo', 3.6);
        const clrHi = attrVal('thr_oil_press_clr_hi', 4.4);
        return `Transducer tekanan oli 0–10 bar.\n• Normal (Auto-Clear): ${clrLo} – ${clrHi} bar\n• Warning: ≤ ${wLo} atau ≥ ${wHi} bar (debounce 30s)\n• Critical: ≤ ${cLo} atau ≥ ${cHi} bar (saat RUNNING, 30s)\n• NAMUR NE43 Fault: ≤ 3.6 mA atau ≥ 21.0 mA\n\nRumus Konversi 4–20 mA:\nP = ((I_mA - 4) / 16) × 10 bar\n${attrSourceTag()}`;
      }
    },
    {
      selector: '#cardFuel',
      title: 'Level Solar Tangki (AI3 • Hydrostatic)',
      body: () => {
        const wLo = attrVal('thr_fuel_warn_lo', 400);
        const cLo = attrVal('thr_fuel_crit_lo', 200);
        const clrLo = attrVal('thr_fuel_clr_lo', 450);
        const cal = attrVal('level_calibrated', true);
        return `Sensor hidrostatik 4–20 mA (0–5 m).\n• Normal (Auto-Clear): > ${clrLo} mm\n• Warning: ≤ ${wLo} mm | Critical: ≤ ${cLo} mm\n• Kalibrasi Aktif (level_calibrated): ${cal}\n• NAMUR NE43 Fault: ≤ 3.6 mA atau ≥ 21.0 mA\n\nRumus:\nLevel (mm) = ((I_mA - 4) / 16) × 5000\n${attrSourceTag()}`;
      }
    },
    {
      selector: '#valLoadPct',
      closest: '.telemetry-card',
      title: 'Persentase Beban Genset (RS485)',
      body: () => {
        const rated = attrVal('rated_kva', 200);
        const w = attrVal('thr_load_warn', 70);
        const c = attrVal('thr_load_crit', 80);
        const clr = attrVal('thr_load_clr', 68);
        return `Rasio beban terhadap kapasitas nominal (${rated} kVA).\n• Normal (Auto-Clear): ≤ ${clr}%\n• Warning: ≥ ${w}% | Critical: ≥ ${c}% (debounce 60s)\n\nRumus:\nLoad (%) = (S_kVA / ${rated}) × 100%\n${attrSourceTag()}`;
      }
    },
    {
      selector: '#badgeVoltageBalance',
      title: 'Deviasi Tegangan 3-Fasa (NEMA MG-1)',
      body: () => {
        const wLo = attrVal('thr_volt_warn_lo', 200);
        const wHi = attrVal('thr_volt_warn_hi', 230);
        const cLo = attrVal('thr_volt_crit_lo', 190);
        const cHi = attrVal('thr_volt_crit_hi', 235);
        return `Ketidakseimbangan tegangan fasa R-S-T:\n• Seimbang: ≤ 2.0% | Asimetris: > 2.0% | Kritis: > 3.0%\n• Batas Fasa (V): Warn ${wLo}–${wHi}V | Crit ≤${cLo} / ≥${cHi}V\n\nRumus NEMA:\nV_unbal (%) = (max(|V_i - V_avg|) / V_avg) × 100%\n${attrSourceTag()}`;
      }
    },
    {
      selector: '#badgeIUnbal',
      title: 'Ketidakseimbangan Arus 3-Fasa (NEMA)',
      body: () => {
        const w = attrVal('thr_i_unbal_warn', 20);
        const c = attrVal('thr_i_unbal_crit', 40);
        const clr = attrVal('thr_i_unbal_clr', 18);
        return `Deviasi arus antar fasa R-S-T:\n• Seimbang (Auto-Clear): ≤ ${clr}%\n• Asimetris (Warning): ≥ ${w}%\n• Kritis (Fault): ≥ ${c}%\n\nRumus NEMA:\nI_unbal (%) = (max(|I_i - I_avg|) / I_avg) × 100%\n${attrSourceTag()}`;
      }
    },
    {
      selector: '#valPKw',
      closest: '.power-metric-item',
      title: 'Daya Aktif Total (kW)',
      body: () => 'Daya nyata yang dikonsumsi beban 3-fasa.\n\nRumus:\nP (kW) = S (kVA) × PF'
    },
    {
      selector: '#valSKva',
      closest: '.power-metric-item',
      title: 'Daya Semu Total (kVA)',
      body: () => 'Kapasitas daya total 3-fasa.\n\nRumus:\nS (kVA) = (V_L1×I_L1 + V_L2×I_L2 + V_L3×I_L3) / 1000'
    },
    {
      selector: '#valPf',
      closest: '.power-metric-item',
      title: 'Faktor Daya (Power Factor)',
      body: () => 'Rasio daya aktif terhadap daya semu (ideal 0.80 – 1.00).\n\nRumus:\nPF = P (kW) / S (kVA)'
    },

    // === PANEL 02: GRAFIK HISTORI TIMESERIES ===
    {
      selector: '#chartMetricToggles',
      title: 'Filter Metrik Grafik Multi-Axis',
      body: () => '• Semua: Menampilkan 4 kurva sekaligus (Suhu & Beban di sumbu kiri, Oli di sumbu kanan, Tegangan di sumbu tersembunyi).\n• Suhu / Oli / Beban / Tegangan: Fokus 1 parameter dengan skala sumbu Y spesifik.'
    },
    {
      selector: '#gmsTimeseriesChart',
      title: 'Grafik Tren Real-Time (Maks. 50 Titik)',
      body: () => 'Arahkan kursor ke titik garis untuk melihat angka eksak per waktu sampling (3 detik/titik). Grafik dimulai kosong saat halaman dimuat.'
    },

    // === PANEL 03: SISTEM ALARM & MONITORING RULE ===
    {
      selector: '#panel-alarms .panel-header',
      title: 'Sistem Alarm Mastify Rule Chain',
      body: () => 'Menampilkan alarm aktif & riwayat transisi CLEARED secara real-time.\nEvaluasi ambang batas, histeresis, dan waktu debounce dikerjakan penuh di server Mastify (Read-Only HMI).'
    },
    {
      selector: '#alarmSourceNote',
      title: 'Sumber Evaluasi Alarm',
      body: () => 'Menunjukkan sumber aturan alarm yang aktif saat ini (Mastify Cloud Alarm API pada Mode Live, atau DATA_LAB pada Mode Offline).'
    },

    // === PANEL 04: HOUR METER & MAINTENANCE ===
    {
      selector: '.odometer-card',
      title: 'Akumulasi Jam Kerja (Hour Meter NVS)',
      body: () => {
        const digitsEl = document.getElementById('odometerDigits');
        const rawText = digitsEl ? digitsEl.textContent.replace(/\s+/g, '') : '';
        const hms = formatHoursToHMS(rawText);
        const hmsLine = hms ? `Akumulasi tepat: ${hms}\n` : '';
        return `${hmsLine}Disimpan persisten di memori non-volatile (NVS) ESP32-S3 saat mesin RUNNING.\n\nRumus:\nrun_hours = total_detik_running / 3600`;
      }
    },
    {
      selector: '#valMaintDue',
      closest: '.maint-card',
      title: 'Hitung Mundur Interval Servis 250 Jam',
      body: () => 'Sisa jam operasi menuju jadwal perawatan berkala (250 jam).\n• > 20 Jam: Terjadwal | ≤ 20 Jam: Segera | ≤ 0 Jam: Jatuh Tempo\n\nRumus:\nmaint_due_h = 250 - (run_hours mod 250)'
    },
    {
      selector: '#valFuelEst',
      closest: '.maint-card',
      title: 'Estimasi Konsumsi BBM (Model SFC)',
      body: () => 'Perkiraan akumulasi konsumsi solar (Liter) berdasarkan Specific Fuel Consumption (SFC).\n\nRumus:\nBBM (L) = run_hours × P_kW × 0.24 L/kWh'
    },
    {
      selector: '#valFwVer',
      closest: '.diag-item',
      title: 'Versi Firmware OTA',
      body: () => 'Versi firmware yang sedang aktif berjalan pada partisi OTA ESP32-S3 (terverifikasi lolos self-test 60 detik pasca-reboot).'
    },
    {
      selector: '#valUptime',
      closest: '.diag-item',
      title: 'Uptime Perangkat ESP32-S3',
      body: () => 'Lama waktu mikrokontroler menyala terus-menerus sejak restart terakhir tanpa terputus.'
    },
    {
      selector: '#valBufCount',
      closest: '.diag-item',
      title: 'Antrean Offline Buffer MQTT',
      body: () => 'Jumlah paket telemetri yang tertahan di memori buffer ESP32-S3 saat jaringan/broker terputus. Nilai 0 berarti seluruh data terkirim lancar.'
    },
    {
      selector: '#valResetReason',
      closest: '.diag-item',
      title: 'Penyebab Restart Terakhir (Reset Reason)',
      body: () => {
        const valEl = document.getElementById('valResetReason');
        const val = String(valEl ? valEl.textContent : '').trim().toUpperCase();
        const reasonDesc = RESET_REASON_INFO[val] || 'Menunggu data penyebab restart terakhir dari firmware ESP32-S3.';
        return `Status saat ini (${val || '--'}): ${reasonDesc}\n\nOpsi umum ESP32-S3:\n• POWERON: Nyala normal dari daya listrik\n• SW_RESET: Reboot via software / OTA\n• BROWNOUT: Tegangan suplai drop\n• TASK_WDT / WDT: Watchdog pemulihan sistem\n• PANIC: Exception kernel`;
      }
    }
  ];

  function createTooltipElement() {
    let tip = document.getElementById('gmsInfoTooltip');
    if (tip) return tip;
    tip = document.createElement('div');
    tip.id = 'gmsInfoTooltip';
    tip.className = 'gms-info-tooltip hidden';
    tip.setAttribute('role', 'tooltip');
    tip.innerHTML = '<div class="gms-tooltip-title"></div><div class="gms-tooltip-body"></div>';
    document.body.appendChild(tip);
    return tip;
  }

  function positionTooltip(tipEl, targetEl) {
    const rect = targetEl.getBoundingClientRect();
    const tipRect = tipEl.getBoundingClientRect();
    const margin = 10;

    let top = rect.top - tipRect.height - margin;
    if (top < 8) {
      top = rect.bottom + margin;
    }

    let left = rect.left + (rect.width / 2) - (tipRect.width / 2);
    const maxLeft = window.innerWidth - tipRect.width - 12;
    if (left < 12) left = 12;
    if (left > maxLeft) left = Math.max(12, maxLeft);

    tipEl.style.top = `${Math.round(top)}px`;
    tipEl.style.left = `${Math.round(left)}px`;
  }

  function initInfoTooltips() {
    const tipEl = createTooltipElement();
    const titleEl = tipEl.querySelector('.gms-tooltip-title');
    const bodyEl = tipEl.querySelector('.gms-tooltip-body');
    let activeTarget = null;

    function showFor(targetEl, item) {
      const content = typeof item.body === 'function' ? item.body(targetEl) : item.body;
      if (!content) return;
      titleEl.textContent = item.title || 'Informasi';
      bodyEl.textContent = content;
      tipEl.classList.remove('hidden');
      activeTarget = targetEl;
      positionTooltip(tipEl, targetEl);
    }

    function hideTooltip() {
      tipEl.classList.add('hidden');
      activeTarget = null;
    }

    TOOLTIP_ITEMS.forEach((item) => {
      const baseEl = document.querySelector(item.selector);
      if (!baseEl) return;
      const targetEl = item.closest ? (baseEl.closest(item.closest) || baseEl) : baseEl;

      // Hapus native title agar tidak bertumpuk dengan tooltip custom
      if (targetEl.hasAttribute('title')) {
        targetEl.removeAttribute('title');
      }
      targetEl.classList.add('has-gms-tooltip');

      targetEl.addEventListener('mouseenter', () => showFor(targetEl, item));
      targetEl.addEventListener('mouseleave', () => {
        if (activeTarget === targetEl) hideTooltip();
      });
    });

    window.addEventListener('scroll', hideTooltip, true);
    window.addEventListener('resize', hideTooltip);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initInfoTooltips);
  } else {
    initInfoTooltips();
  }
})();
