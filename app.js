(() => {
  const STORAGE_KEY = "rme_pasien_anggi";
  const app = document.getElementById("app-content");
  const modalContainer = document.getElementById("modal-container");
  const menu = document.getElementById("primary-menu");
  const menuButton = document.getElementById("mobile-menu-button");
  let currentPage = "dashboard";
  let clockInterval = null;
  let clockElement = null;
  let dateElement = null;
  let renderedDayKey = "";
  let previousBodyOverflow = "";
  let modalKeyHandler = null;

  function element(tag, classes = "", text = null) {
    const node = document.createElement(tag);
    if (classes) node.className = classes;
    if (text !== null) node.textContent = text;
    return node;
  }

  function append(parent, ...children) {
    children.forEach((child) => parent.appendChild(child));
    return parent;
  }

  function button(label, classes, page) {
    const node = element("button", classes, label);
    node.type = "button";
    if (page) node.dataset.page = page;
    return node;
  }

  function readPatients() {
    let raw;
    try {
      raw = window.localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      throw new Error(`LocalStorage tidak dapat dibaca: ${error.message}`);
    }
    if (raw === null) return [];

    let patients;
    try {
      patients = JSON.parse(raw);
    } catch (error) {
      throw new Error(`Data pasien di localStorage bukan JSON yang valid: ${error.message}`);
    }
    if (!Array.isArray(patients) || patients.some((patient) => !patient || typeof patient !== "object" || Array.isArray(patient))) {
      throw new Error(`Data pada "${STORAGE_KEY}" harus berupa array objek pasien.`);
    }
    return patients;
  }

  function savePatients(patients) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(patients));
    } catch (error) {
      throw new Error(`Data pasien gagal disimpan ke localStorage: ${error.message}`);
    }
  }

  function firstValue(patient, keys) {
    for (const key of keys) {
      const value = patient[key];
      if (value !== undefined && value !== null && String(value).trim() !== "") return value;
    }
    return "";
  }

  function displayValue(value) {
    if (value === undefined || value === null || value === "") return "—";
    if (Array.isArray(value)) return value.map((item) => typeof item === "object" && item !== null ? JSON.stringify(item) : String(item)).join(", ");
    if (typeof value === "object") return JSON.stringify(value);
    return String(value);
  }

  const FIELD_KEYS = {
    medicalRecord: ["noRM", "nomorRM", "no_rm", "nomor_rm", "medicalRecordNumber", "medical_record_number", "idPasien", "id"],
    nationalId: ["nik", "NIK", "noNIK", "no_nik", "nomorIndukKependudukan", "nomor_induk_kependudukan", "noKTP", "no_ktp"],
    name: ["nama", "name", "namaPasien", "nama_pasien"],
    birthDate: ["tanggalLahir", "tanggal_lahir", "birthDate", "birth_date"],
    gender: ["jenisKelamin", "jenis_kelamin", "gender"],
    age: ["usia", "umur", "age"],
    address: ["alamat", "address"],
    phone: ["telepon", "noTelepon", "no_telepon", "noHp", "no_hp", "phone", "nomorTelepon"],
    email: ["email", "alamatEmail", "alamat_email"],
    bloodType: ["golonganDarah", "golongan_darah", "bloodType", "blood_type"],
    entryDate: ["tanggalMasuk", "tanggal_masuk", "tanggal", "createdAt", "created_at"],
    emergencyName: ["namaKontakDarurat", "nama_kontak_darurat", "kontakDarurat", "kontak_darurat", "emergencyContact", "emergency_contact"],
    emergencyRelation: ["hubunganKontakDarurat", "hubungan_kontak_darurat", "hubunganDarurat", "hubungan_darurat", "emergencyRelation", "emergency_relation"],
    emergencyPhone: ["teleponKontakDarurat", "telepon_kontak_darurat", "noTelpDarurat", "no_telp_darurat", "emergencyPhone", "emergency_phone"],
    emergencyAddress: ["alamatKontakDarurat", "alamat_kontak_darurat", "emergencyAddress", "emergency_address"],
    bloodPressure: ["tekananDarah", "tekanan_darah", "bloodPressure", "blood_pressure"],
    temperature: ["suhu", "suhuTubuh", "suhu_tubuh", "temperature"],
    pulse: ["nadi", "denyutNadi", "denyut_nadi", "pulse"],
    respiration: ["frekuensiNapas", "frekuensi_napas", "respirasi", "respiratoryRate", "respiratory_rate"],
    oxygen: ["saturasiOksigen", "saturasi_oksigen", "spo2", "SpO2", "oxygenSaturation", "oxygen_saturation"],
    weight: ["beratBadan", "berat_badan", "weight"],
    height: ["tinggiBadan", "tinggi_badan", "height"],
    consciousness: ["tingkatKesadaran", "tingkat_kesadaran", "kesadaran", "statusKesadaran", "status_kesadaran"],
    complaint: ["keluhan", "keluhanUtama", "keluhan_utama", "chiefComplaint", "chief_complaint"],
    diagnosis: ["diagnosis", "diagnosa", "diagnosisKerja", "diagnosis_kerja"],
    treatment: ["rencanaTerapi", "rencana_terapi", "rencanaPengobatan", "rencana_pengobatan", "treatmentPlan", "treatment_plan"],
    medication: ["obat", "terapi", "resep", "medications", "prescription"],
    allergy: ["alergi", "riwayatAlergi", "riwayat_alergi", "allergies"],
    notes: ["catatan", "catatanMedis", "catatan_medis", "notes"],
  };

  function patientId(patient, index) {
    return String(firstValue(patient, FIELD_KEYS.medicalRecord) || `P-${String(index + 1).padStart(3, "0")}`);
  }

  function patientName(patient) {
    return String(firstValue(patient, FIELD_KEYS.name) || "Tanpa nama");
  }

  function patientDate(patient) {
    const raw = firstValue(patient, FIELD_KEYS.entryDate);
    if (!raw) return null;
    const value = String(raw).trim();
    const dateOnly = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const date = dateOnly
      ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
      : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function dateKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }

  function patientsForToday(patients) {
    const today = dateKey(new Date());
    return patients
      .map((patient, index) => ({ patient, index, date: patientDate(patient) }))
      .filter((entry) => entry.date && dateKey(entry.date) === today)
      .sort((a, b) => b.date - a.date);
  }

  function patientConsciousness(patient) {
    return String(firstValue(patient, FIELD_KEYS.consciousness) || "Tidak dicatat").trim();
  }

  function patientProviders(patient) {
    const fields = ["dokter", "namaDokter", "dokterPenanggungJawab", "tenagaKesehatan", "petugasMedis", "tenagaKesehatanMenangani", "staff", "nakes", "perawat"];
    const names = [];
    fields.forEach((field) => {
      const value = patient[field];
      if (Array.isArray(value)) value.forEach((name) => names.push(String(name).trim()));
      else if (value !== undefined && value !== null) names.push(...String(value).split(",").map((name) => name.trim()));
    });
    return names.filter(Boolean);
  }

  function providerCount(todayPatients) {
    const unique = new Set();
    todayPatients.forEach(({ patient }) => {
      patientProviders(patient).forEach((name) => unique.add(name.toLocaleLowerCase("id")));
    });
    return unique.size;
  }

  function showAlert(options) {
    if (window.Swal) {
      window.Swal.fire({ target: modalContainer, confirmButtonColor: "#0f766e", ...options });
    } else {
      window.alert(options.text || options.title || "Terjadi kesalahan.");
    }
  }

  function showStorageError(error) {
    console.error(error);
    app.replaceChildren();
    const panel = element("section", "rounded-2xl border border-red-200 bg-white p-6 shadow-sm");
    append(panel,
      element("h1", "text-xl font-bold text-red-700", "Data pasien tidak dapat dimuat"),
      element("p", "mt-2 text-sm leading-6 text-slate-600", error.message),
      element("p", "mt-3 text-sm text-slate-500", `Periksa JSON pada localStorage dengan key "${STORAGE_KEY}" lalu muat ulang halaman.`),
    );
    app.appendChild(panel);
  }

  function updateClock() {
    const now = new Date();
    if (dateElement) {
      dateElement.textContent = new Intl.DateTimeFormat("id-ID", {
        weekday: "long", day: "numeric", month: "long", year: "numeric",
      }).format(now);
    }
    if (clockElement) {
      clockElement.textContent = new Intl.DateTimeFormat("id-ID", {
        hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
      }).format(now);
    }
  }

  function stopClock() {
    if (clockInterval !== null) window.clearInterval(clockInterval);
    clockInterval = null;
    clockElement = null;
    dateElement = null;
  }

  function pageHeader(eyebrow, title, description, action = null) {
    const header = element("div", "mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between");
    const copy = element("div");
    append(copy,
      element("p", "mb-2 text-sm font-semibold text-clinic-700", eyebrow),
      element("h1", "text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl", title),
      element("p", "mt-2 text-sm text-slate-500", description),
    );
    append(header, copy);
    if (action) header.appendChild(action);
    return header;
  }

  function statCard(title, value, note) {
    const card = element("article", "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm");
    const line = element("div", "flex items-start justify-between gap-3");
    const copy = element("div");
    append(copy,
      element("p", "text-sm font-medium text-slate-500", title),
      element("p", "mt-3 text-3xl font-bold tracking-tight text-slate-900", String(value)),
    );
    const marker = element("span", "mt-1 h-3 w-3 shrink-0 rounded-full bg-clinic-500");
    marker.setAttribute("aria-hidden", "true");
    append(line, copy, marker);
    append(card, line, element("p", "mt-4 text-xs leading-5 text-slate-500", note));
    return card;
  }

  function renderPatientRows(entries, tbody, includeActions = false) {
    tbody.replaceChildren();
    if (!entries.length) {
      const row = element("tr");
      const cell = element("td", "px-5 py-10 text-center text-sm text-slate-500 sm:px-6", includeActions ? "Belum ada data pasien." : "Belum ada pasien masuk hari ini.");
      cell.colSpan = includeActions ? 5 : 5;
      append(tbody, append(row, cell));
      return;
    }
    entries.forEach(({ patient, index, date }) => {
      const row = element("tr", "transition hover:bg-slate-50");
      const time = date
        ? new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false }).format(date)
        : "—";
      const admissionDate = date
        ? new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(date)
        : "—";
      const values = includeActions
        ? [patientId(patient, index), patientName(patient), displayValue(firstValue(patient, FIELD_KEYS.nationalId)), admissionDate]
        : [patientId(patient, index), patientName(patient), time, patientConsciousness(patient), patientProviders(patient).join(", ") || "Belum dicatat"];
      values.forEach((value) => row.appendChild(element("td", "whitespace-nowrap px-5 py-4 text-slate-600 sm:px-6", value)));
      if (includeActions) {
        const actions = element("td", "whitespace-nowrap px-5 py-4 sm:px-6");
        const actionGroup = element("div", "flex items-center gap-2");
        const detailButton = button("Detail Pasien", "rounded-md border border-clinic-200 px-3 py-1.5 text-xs font-semibold text-clinic-700 transition hover:bg-clinic-50");
        detailButton.dataset.action = "detail";
        detailButton.dataset.patientId = patientId(patient, index);
        const deleteButton = button("Hapus", "rounded-md border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50");
        deleteButton.dataset.action = "delete";
        deleteButton.dataset.patientIndex = String(index);
        append(actionGroup, detailButton, deleteButton);
        append(actions, actionGroup);
        row.appendChild(actions);
      }
      tbody.appendChild(row);
    });
  }

  function patientTable(entries, includeActions = false) {
    const wrapper = element("div", "overflow-x-auto");
    const table = element("table", "min-w-full divide-y divide-slate-100 text-left text-sm");
    const thead = element("thead", "bg-slate-50/70 text-xs uppercase tracking-wide text-slate-500");
    const headerRow = element("tr");
    const headers = includeActions
      ? ["No. RM", "Nama Pasien", "NIK", "Tanggal Masuk", "Aksi"]
      : ["No. RM", "Nama Pasien", "Jam Masuk", "Tingkat Kesadaran", "Dokter / Tenaga Kesehatan"];
    headers.forEach((title) => headerRow.appendChild(element("th", "whitespace-nowrap px-5 py-3.5 font-semibold sm:px-6", title)));
    append(thead, headerRow);
    const tbody = element("tbody", "divide-y divide-slate-100");
    renderPatientRows(entries, tbody, includeActions);
    append(table, thead, tbody);
    return append(wrapper, table);
  }

  function renderDashboard() {
    stopClock();
    let patients;
    try {
      patients = readPatients();
    } catch (error) {
      showStorageError(error);
      return;
    }

    const todayPatients = patientsForToday(patients);
    const emergencyCount = patients.filter((patient) => {
      const awareness = patientConsciousness(patient).toLocaleLowerCase("id").replace(/\s+/g, " ");
      return awareness !== "tidak dicatat" && awareness !== "compos mentis";
    }).length;

    app.replaceChildren();
    const heading = pageHeader(
      "Ringkasan klinik",
      "Dashboard",
      "Pantau aktivitas pasien dan pelayanan Klinik Anggi hari ini.",
      button("Input Pasien Baru", "inline-flex items-center justify-center rounded-lg bg-clinic-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-clinic-800", "new-patient"),
    );
    const dateTime = element("section", "mb-6 flex flex-col gap-2 rounded-2xl border border-clinic-100 bg-clinic-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between");
    dateElement = element("p", "text-sm font-medium capitalize text-clinic-800");
    clockElement = element("p", "font-mono text-2xl font-semibold tabular-nums tracking-tight text-clinic-800");
    clockElement.setAttribute("aria-label", "Jam digital");
    append(dateTime, dateElement, clockElement);
    updateClock();
    renderedDayKey = dateKey(new Date());
    clockInterval = window.setInterval(() => {
      updateClock();
      if (dateKey(new Date()) !== renderedDayKey) renderDashboard();
    }, 1000);

    const stats = element("section", "grid gap-4 sm:grid-cols-2 xl:grid-cols-4");
    stats.setAttribute("aria-label", "Statistik pasien hari ini");
    append(stats,
      statCard("Pasien masuk hari ini", todayPatients.length, "Berdasarkan tanggal masuk pasien"),
      statCard("Total pasien terdaftar", patients.length, "Seluruh data pasien tersimpan"),
      statCard("Pasien darurat", emergencyCount, "Kesadaran selain Compos Mentis"),
      statCard("Tenaga kesehatan hari ini", providerCount(todayPatients), "Dokter / tenaga kesehatan unik"),
    );

    const tableCard = element("section", "mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm");
    const tableHeading = element("div", "flex flex-col gap-3 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6");
    const tableCopy = element("div");
    append(tableCopy,
      element("h2", "font-semibold text-slate-900", "Pasien masuk hari ini"),
      element("p", "mt-1 text-sm text-slate-500", `${todayPatients.length} pasien tercatat hari ini`),
    );
    append(tableHeading, tableCopy, button("Daftar Pasien", "self-start text-sm font-semibold text-clinic-700 hover:text-clinic-800", "patients"));
    append(tableCard, tableHeading, patientTable(todayPatients));

    const quickActions = element("div", "mt-5 flex flex-col gap-3 sm:flex-row");
    append(quickActions,
      button("Lihat Daftar Pasien", "rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50", "patients"),
      button("Input Pasien Baru", "rounded-lg bg-clinic-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-clinic-800", "new-patient"),
    );
    append(app, heading, dateTime, stats, tableCard, quickActions);
  }

  function renderDaftarPasien() {
    stopClock();
    let patients;
    try {
      patients = readPatients();
    } catch (error) {
      showStorageError(error);
      return;
    }

    app.replaceChildren();
    const actions = element("div", "flex flex-col gap-2 sm:flex-row");
    append(actions,
      button("Kembali ke Dashboard", "rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50", "dashboard"),
      button("Input Pasien", "rounded-lg bg-clinic-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-clinic-800", "new-patient"),
    );
    const heading = pageHeader("Data klinik", "Daftar Pasien", "Cari berdasarkan nama, nomor rekam medis, atau NIK.", actions);
    const card = element("section", "overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm");
    const toolbar = element("div", "border-b border-slate-100 p-4 sm:p-5");
    const searchLabel = element("label", "block max-w-xl");
    searchLabel.appendChild(element("span", "mb-2 block text-sm font-medium text-slate-700", "Pencarian pasien"));
    const search = element("input", "w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-clinic-600 focus:ring-2 focus:ring-clinic-100");
    search.type = "search";
    search.id = "patient-search";
    search.placeholder = "Nama, No. RM, atau NIK...";
    search.autocomplete = "off";
    search.setAttribute("aria-label", "Cari pasien berdasarkan nama, nomor rekam medis, atau NIK");
    searchLabel.appendChild(search);
    const resultCount = element("p", "mt-3 text-xs text-slate-500", `${patients.length} pasien terdaftar`);
    append(toolbar, searchLabel, resultCount);

    const tableHost = element("div", "");
    const entries = patients.map((patient, index) => ({ patient, index, date: patientDate(patient) })).sort((a, b) => (b.date || 0) - (a.date || 0));
    tableHost.appendChild(patientTable(entries, true));
    append(card, toolbar, tableHost);
    append(app, heading, card);

    search.addEventListener("input", () => {
      const query = search.value.trim().toLocaleLowerCase("id");
      const filtered = entries.filter(({ patient, index }) => {
        const searchable = [
          patientName(patient),
          ...FIELD_KEYS.medicalRecord.map((key) => patient[key]),
          ...FIELD_KEYS.nationalId.map((key) => patient[key]),
          patientId(patient, index),
        ].filter((value) => value !== undefined && value !== null).join(" ").toLocaleLowerCase("id");
        return searchable.includes(query);
      });
      tableHost.replaceChildren(patientTable(filtered, true));
      resultCount.textContent = `${filtered.length} dari ${patients.length} pasien ditampilkan`;
    });
  }

  function detailGroups() {
    return [
      { title: "Identitas", fields: [["No. RM", FIELD_KEYS.medicalRecord], ["NIK", FIELD_KEYS.nationalId], ["Nama", FIELD_KEYS.name], ["Tanggal lahir", FIELD_KEYS.birthDate], ["Jenis kelamin", FIELD_KEYS.gender], ["Usia", FIELD_KEYS.age], ["Alamat", FIELD_KEYS.address], ["Nomor telepon", FIELD_KEYS.phone], ["Email", FIELD_KEYS.email], ["Golongan darah", FIELD_KEYS.bloodType], ["Tanggal masuk", FIELD_KEYS.entryDate]] },
      { title: "Kontak Darurat", fields: [["Nama kontak darurat", FIELD_KEYS.emergencyName], ["Hubungan", FIELD_KEYS.emergencyRelation], ["Nomor telepon", FIELD_KEYS.emergencyPhone], ["Alamat", FIELD_KEYS.emergencyAddress]] },
      { title: "Tanda Vital", fields: [["Tekanan darah", FIELD_KEYS.bloodPressure], ["Suhu tubuh", FIELD_KEYS.temperature], ["Nadi", FIELD_KEYS.pulse], ["Frekuensi napas", FIELD_KEYS.respiration], ["Saturasi oksigen", FIELD_KEYS.oxygen], ["Berat badan", FIELD_KEYS.weight], ["Tinggi badan", FIELD_KEYS.height], ["Tingkat kesadaran", FIELD_KEYS.consciousness]] },
      { title: "Diagnosis & Rencana Terapi", fields: [["Keluhan utama", FIELD_KEYS.complaint], ["Diagnosis", FIELD_KEYS.diagnosis], ["Rencana terapi", FIELD_KEYS.treatment], ["Obat / resep", FIELD_KEYS.medication], ["Alergi", FIELD_KEYS.allergy], ["Catatan", FIELD_KEYS.notes]] },
    ];
  }

  function detailField(label, value) {
    const item = element("div", "min-w-0 border-b border-slate-100 py-3 sm:grid sm:grid-cols-[minmax(9rem,0.7fr)_minmax(0,1.3fr)] sm:gap-4");
    append(item,
      element("dt", "text-xs font-medium uppercase tracking-wide text-slate-500", label),
      element("dd", "mt-1 break-words text-sm text-slate-800 sm:mt-0", displayValue(value)),
    );
    return item;
  }

  function showDetailModal(id) {
    let patients;
    try {
      patients = readPatients();
    } catch (error) {
      showAlert({ icon: "error", title: "Data pasien tidak dapat dibuka", text: error.message });
      return;
    }
    const index = patients.findIndex((patient, position) => patientId(patient, position) === String(id));
    if (index < 0) {
      showAlert({ icon: "error", title: "Pasien tidak ditemukan", text: `Tidak ada pasien dengan No. RM ${id}.` });
      return;
    }
    const patient = patients[index];
    closeDetailModal();

    const overlay = element("div", "fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-6");
    overlay.setAttribute("role", "presentation");
    const dialog = element("section", "flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "patient-detail-title");
    const header = element("div", "flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-7");
    const titleBlock = element("div");
    append(titleBlock,
      element("p", "text-xs font-semibold uppercase tracking-wide text-clinic-700", "Ringkasan rekam pasien"),
      element("h2", "mt-1 text-xl font-bold text-slate-900", patientName(patient)),
      element("p", "mt-1 text-sm text-slate-500", `No. RM: ${patientId(patient, index)}`),
    );
    titleBlock.children[1].id = "patient-detail-title";
    const closeTop = button("Tutup", "rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50");
    closeTop.setAttribute("aria-label", "Tutup detail pasien");
    closeTop.dataset.action = "close-detail";
    append(header, titleBlock, closeTop);

    const content = element("div", "overflow-y-auto px-5 py-2 sm:px-7");
    const consumed = new Set();
    detailGroups().forEach((group) => {
      const section = element("section", "py-4");
      section.appendChild(element("h3", "mb-2 text-sm font-semibold text-clinic-800", group.title));
      const list = element("dl", "");
      group.fields.forEach(([label, keys]) => {
        keys.forEach((key) => consumed.add(key));
        append(list, detailField(label, firstValue(patient, keys)));
      });
      append(section, list);
      content.appendChild(section);
    });
    const otherFields = Object.entries(patient).filter(([key]) => !consumed.has(key));
    if (otherFields.length) {
      const section = element("section", "py-4");
      section.appendChild(element("h3", "mb-2 text-sm font-semibold text-clinic-800", "Data Lainnya"));
      const list = element("dl", "");
      otherFields.forEach(([key, value]) => append(list, detailField(key, value)));
      append(section, list);
      content.appendChild(section);
    }

    const footer = element("div", "flex justify-end border-t border-slate-100 px-5 py-4 sm:px-7");
    const closeBottom = button("Tutup", "rounded-lg bg-clinic-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-clinic-800");
    closeBottom.dataset.action = "close-detail";
    footer.appendChild(closeBottom);
    append(dialog, header, content, footer);
    overlay.appendChild(dialog);
    modalContainer.replaceChildren(overlay);

    previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeButtons = dialog.querySelectorAll('[data-action="close-detail"]');
    closeButtons.forEach((closeButton) => closeButton.addEventListener("click", closeDetailModal));
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) closeDetailModal();
    });
    modalKeyHandler = (event) => {
      if (event.key === "Escape") closeDetailModal();
    };
    document.addEventListener("keydown", modalKeyHandler);
    closeTop.focus();
  }

  function closeDetailModal() {
    if (modalKeyHandler) document.removeEventListener("keydown", modalKeyHandler);
    modalKeyHandler = null;
    if (modalContainer.querySelector('[role="dialog"]')) {
      modalContainer.replaceChildren();
      document.body.style.overflow = previousBodyOverflow;
    }
  }

  async function deletePatient(index) {
    let patients;
    try {
      patients = readPatients();
    } catch (error) {
      showAlert({ icon: "error", title: "Data pasien tidak dapat dibaca", text: error.message });
      return;
    }
    const patient = patients[index];
    if (!patient) {
      showAlert({ icon: "error", title: "Pasien tidak ditemukan", text: "Muat ulang daftar pasien lalu coba kembali." });
      return;
    }

    let confirmed = false;
    if (window.Swal) {
      const result = await window.Swal.fire({
        target: modalContainer,
        icon: "warning",
        title: "Hapus pasien?",
        text: `Data ${patientName(patient)} akan dihapus dari perangkat ini. Tindakan ini tidak dapat dibatalkan.`,
        showCancelButton: true,
        confirmButtonText: "Ya, hapus",
        cancelButtonText: "Batal",
        confirmButtonColor: "#b91c1c",
        cancelButtonColor: "#64748b",
      });
      confirmed = result.isConfirmed;
    } else {
      confirmed = window.confirm(`Hapus data pasien ${patientName(patient)}?`);
    }
    if (!confirmed) return;

    try {
      const latestPatients = readPatients();
      const snapshot = JSON.stringify(patient);
      const latestIndex = latestPatients.findIndex((entry) => JSON.stringify(entry) === snapshot);
      if (latestIndex < 0) throw new Error("Data pasien telah berubah. Muat ulang daftar sebelum menghapus.");
      latestPatients.splice(latestIndex, 1);
      savePatients(latestPatients);
    } catch (error) {
      showAlert({ icon: "error", title: "Gagal menghapus pasien", text: error.message });
      return;
    }
    renderDaftarPasien();
    showAlert({ icon: "success", title: "Pasien dihapus", text: "Data pasien berhasil dihapus dari localStorage." });
  }

  function renderPatients() {
    stopClock();
    let patients;
    try {
      patients = readPatients();
    } catch (error) {
      showStorageError(error);
      return;
    }
    app.replaceChildren();
    const heading = pageHeader("Data klinik", "Daftar Pasien", "Seluruh pasien yang tersimpan di perangkat ini.", button("Input Pasien Baru", "rounded-lg bg-clinic-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-clinic-800", "new-patient"));
    const entries = patients.map((patient, index) => ({ patient, index, date: patientDate(patient) })).filter((entry) => entry.date).sort((a, b) => b.date - a.date);
    const card = element("section", "overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm");
    const tableHeading = element("div", "border-b border-slate-100 px-5 py-5");
    append(tableHeading,
      element("h2", "font-semibold text-slate-900", "Daftar pasien"),
      element("p", "mt-1 text-sm text-slate-500", `${patients.length} pasien terdaftar`),
    );
    append(card, tableHeading, patientTable(entries));
    append(app, heading, card);
  }

  function field(labelText, name, type, options = {}) {
    const label = element("label", "block");
    label.appendChild(element("span", "mb-2 block text-sm font-medium text-slate-700", labelText));
    let input;
    if (type === "select") {
      input = element("select", "w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-clinic-600 focus:ring-2 focus:ring-clinic-100");
      const placeholder = element("option", "", options.placeholder || "Pilih opsi");
      placeholder.value = "";
      input.appendChild(placeholder);
      options.values.forEach((value) => {
        const option = element("option", "", value);
        option.value = value;
        input.appendChild(option);
      });
    } else {
      input = element("input", "w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-clinic-600 focus:ring-2 focus:ring-clinic-100");
      input.type = type;
      if (options.placeholder) input.placeholder = options.placeholder;
      if (options.min !== undefined) input.min = String(options.min);
      if (options.max !== undefined) input.max = String(options.max);
      if (options.maxLength) input.maxLength = options.maxLength;
      if (options.autocomplete) input.autocomplete = options.autocomplete;
    }
    input.name = name;
    input.required = true;
    label.appendChild(input);
    return label;
  }

  function renderPatientForm() {
    stopClock();
    app.replaceChildren();
    const heading = pageHeader("Data klinik", "Input Pasien Baru", "Masukkan data pasien untuk disimpan di localStorage.");
    const form = element("form", "max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8");
    form.appendChild(element("div", "mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-5 text-amber-800", "Data disimpan hanya pada browser/perangkat ini. Jangan masukkan data pasien nyata tanpa perlindungan dan otorisasi yang sesuai."));
    const fields = element("div", "grid gap-5 sm:grid-cols-2");
    append(fields,
      field("Nama lengkap", "nama", "text", { placeholder: "Masukkan nama lengkap", maxLength: 100, autocomplete: "name" }),
      field("Jenis kelamin", "jenisKelamin", "select", { values: ["Perempuan", "Laki-laki"] }),
      field("Usia", "usia", "number", { placeholder: "Contoh: 30", min: 0, max: 120 }),
      field("Tingkat kesadaran", "tingkatKesadaran", "select", { values: ["Compos Mentis", "Apatis", "Somnolen", "Sopor", "Koma"] }),
      field("Dokter / tenaga kesehatan", "tenagaKesehatan", "text", { placeholder: "Nama petugas yang menangani", maxLength: 100 }),
    );
    fields.lastElementChild.classList.add("sm:col-span-2");
    const actions = element("div", "mt-8 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end");
    const cancel = button("Batal", "rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50", "dashboard");
    const submit = element("button", "rounded-lg bg-clinic-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-clinic-800", "Simpan Pasien");
    submit.type = "submit";
    append(actions, cancel, submit);
    append(form, fields, actions);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      try {
        const patients = readPatients();
        patients.push({
          id: `P-${String(Date.now()).slice(-8)}`,
          nama: String(data.get("nama")).trim(),
          jenisKelamin: String(data.get("jenisKelamin")),
          usia: Number(data.get("usia")),
          tingkatKesadaran: String(data.get("tingkatKesadaran")),
          tenagaKesehatan: String(data.get("tenagaKesehatan")).trim(),
          tanggalMasuk: new Date().toISOString(),
        });
        savePatients(patients);
      } catch (error) {
        showAlert({ icon: "error", title: "Gagal menyimpan pasien", text: error.message });
        return;
      }
      showAlert({ icon: "success", title: "Pasien tersimpan", text: "Data pasien berhasil disimpan di localStorage." });
      setPage("dashboard");
    });
    append(app, heading, form);
  }

  function setPage(page) {
    currentPage = page;
    if (menu) {
      menu.classList.remove("block");
      menu.classList.add("hidden");
    }
    if (menuButton) menuButton.setAttribute("aria-expanded", "false");
    document.querySelectorAll(".nav-link").forEach((link) => {
      const active = link.dataset.page === page;
      link.classList.toggle("bg-clinic-50", active);
      link.classList.toggle("font-semibold", active);
      link.classList.toggle("text-clinic-700", active);
      link.classList.toggle("text-slate-600", !active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    if (page === "patients") renderDaftarPasien();
    else if (page === "new-patient") renderPatientForm();
    else renderDashboard();
  }

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target.closest("[data-page], [data-action]") : null;
    if (!target) return;
    if (target.dataset.page) {
      setPage(target.dataset.page);
    } else if (target.dataset.action === "detail") {
      showDetailModal(target.dataset.patientId);
    } else if (target.dataset.action === "delete") {
      deletePatient(Number(target.dataset.patientIndex));
    } else if (target.dataset.action === "close-detail") {
      closeDetailModal();
    }
  });
  if (menuButton && menu) {
    menuButton.addEventListener("click", () => {
      const opening = menu.classList.contains("hidden");
      menu.classList.toggle("hidden", !opening);
      menu.classList.toggle("block", opening);
      menuButton.setAttribute("aria-expanded", String(opening));
    });
  }
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY) return;
    if (currentPage === "dashboard") renderDashboard();
    else if (currentPage === "patients") renderDaftarPasien();
  });

  window.renderDashboard = renderDashboard;
  window.renderDaftarPasien = renderDaftarPasien;
  window.showDetailModal = showDetailModal;
  setPage("dashboard");
})();
