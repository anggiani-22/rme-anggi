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
    maritalStatus: ["statusPernikahan", "status_pernikahan", "maritalStatus", "marital_status"],
    religion: ["agama", "religion"],
    address: ["alamat", "address"],
    phone: ["telepon", "noTelepon", "no_telepon", "noHp", "no_hp", "phone", "nomorTelepon"],
    email: ["email", "alamatEmail", "alamat_email"],
    occupation: ["pekerjaan", "occupation"],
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
    history: ["riwayatPenyakit", "riwayat_penyakit", "medicalHistory", "medical_history"],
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
      { title: "Identitas", fields: [["No. RM", FIELD_KEYS.medicalRecord], ["NIK", FIELD_KEYS.nationalId], ["Nama", FIELD_KEYS.name], ["Tanggal lahir", FIELD_KEYS.birthDate], ["Jenis kelamin", FIELD_KEYS.gender], ["Umur", FIELD_KEYS.age], ["Status pernikahan", FIELD_KEYS.maritalStatus], ["Agama", FIELD_KEYS.religion], ["Nomor telepon", FIELD_KEYS.phone], ["Email", FIELD_KEYS.email], ["Pekerjaan", FIELD_KEYS.occupation], ["Golongan darah", FIELD_KEYS.bloodType], ["Alamat lengkap", FIELD_KEYS.address], ["Tanggal masuk", FIELD_KEYS.entryDate]] },
      { title: "Kontak Darurat", fields: [["Nama kontak darurat", FIELD_KEYS.emergencyName], ["Hubungan", FIELD_KEYS.emergencyRelation], ["Nomor telepon", FIELD_KEYS.emergencyPhone], ["Alamat", FIELD_KEYS.emergencyAddress]] },
      { title: "Tanda Vital", fields: [["Tekanan darah", FIELD_KEYS.bloodPressure], ["Suhu tubuh", FIELD_KEYS.temperature], ["Nadi", FIELD_KEYS.pulse], ["Frekuensi napas", FIELD_KEYS.respiration], ["Saturasi oksigen", FIELD_KEYS.oxygen], ["Berat badan", FIELD_KEYS.weight], ["Tinggi badan", FIELD_KEYS.height], ["Tingkat kesadaran", FIELD_KEYS.consciousness]] },
      { title: "Diagnosis & Rencana Terapi", fields: [["Keluhan utama", FIELD_KEYS.complaint], ["Riwayat penyakit", FIELD_KEYS.history], ["Diagnosis", FIELD_KEYS.diagnosis], ["Rencana terapi & tindak lanjut", FIELD_KEYS.treatment], ["Obat / resep", FIELD_KEYS.medication], ["Alergi", FIELD_KEYS.allergy], ["Catatan", FIELD_KEYS.notes]] },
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

  function wizardField(labelText, name, type, options = {}) {
    const wrapper = element("label", options.fullWidth ? "block sm:col-span-2" : "block");
    wrapper.appendChild(element("span", "mb-2 block text-sm font-medium text-slate-700", labelText));
    let control;
    if (type === "select") {
      control = element("select", "w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-clinic-600 focus:ring-2 focus:ring-clinic-100");
      const placeholder = element("option", "", options.placeholder || "Pilih opsi");
      placeholder.value = "";
      control.appendChild(placeholder);
      options.choices.forEach((choice) => {
        const option = element("option", "", choice);
        option.value = choice;
        control.appendChild(option);
      });
    } else if (type === "textarea") {
      control = element("textarea", "w-full resize-y rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-clinic-600 focus:ring-2 focus:ring-clinic-100");
      control.rows = options.rows || 3;
    } else {
      control = element("input", "w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-clinic-600 focus:ring-2 focus:ring-clinic-100");
      control.type = type;
      if (options.placeholder) control.placeholder = options.placeholder;
      if (options.min !== undefined) control.min = String(options.min);
      if (options.max !== undefined) control.max = String(options.max);
      if (options.step !== undefined) control.step = String(options.step);
      if (options.maxLength) control.maxLength = options.maxLength;
      if (options.pattern) control.pattern = options.pattern;
      if (options.inputMode) control.inputMode = options.inputMode;
      if (options.autocomplete) control.autocomplete = options.autocomplete;
      if (options.readOnly) {
        control.readOnly = true;
        control.classList.add("bg-slate-50", "text-slate-500");
      }
    }
    control.name = name;
    control.id = `wizard-${name}`;
    control.required = Boolean(options.required);
    if (options.value) control.value = options.value;
    wrapper.htmlFor = control.id;
    wrapper.appendChild(control);
    return wrapper;
  }

  function localDateTimeValue(date = new Date()) {
    const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return localDate.toISOString().slice(0, 16);
  }

  function generateMedicalRecordNumber(patients) {
    const now = new Date();
    const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
    const prefix = `RM-${datePart}-`;
    const existing = new Set(patients.map((patient) => String(firstValue(patient, FIELD_KEYS.medicalRecord)).toUpperCase()));
    let sequence = 1;
    let candidate = `${prefix}${String(sequence).padStart(4, "0")}`;
    while (existing.has(candidate.toUpperCase())) {
      sequence += 1;
      candidate = `${prefix}${String(sequence).padStart(4, "0")}`;
    }
    return candidate;
  }

  function calculateAge(birthDateValue) {
    const match = birthDateValue.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return null;
    const birthDate = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    if (
      birthDate.getFullYear() !== Number(match[1]) ||
      birthDate.getMonth() !== Number(match[2]) - 1 ||
      birthDate.getDate() !== Number(match[3])
    ) return null;

    const today = new Date();
    if (birthDate > today) return null;
    let years = today.getFullYear() - birthDate.getFullYear();
    let months = today.getMonth() - birthDate.getMonth();
    if (today.getDate() < birthDate.getDate()) months -= 1;
    if (months < 0) {
      years -= 1;
      months += 12;
    }
    return `${years} tahun ${months} bulan`;
  }

  async function validateWizardPanel(panel) {
    const invalidControls = [...panel.querySelectorAll("input, select, textarea")]
      .filter((control) => !control.checkValidity() || (control.required && !control.value.trim()));
    if (!invalidControls.length) return true;

    const missing = [];
    const invalid = [];
    invalidControls.forEach((control) => {
      const label = control.closest("label");
      const fieldName = label?.querySelector("span")?.textContent || control.name;
      if (control.required && !control.value.trim()) {
        missing.push(fieldName);
      } else if (control.name === "nik" && !/^\d{16}$/.test(control.value.trim())) {
        invalid.push(`${fieldName} harus terdiri dari 16 digit angka`);
      } else {
        invalid.push(`${fieldName} perlu diperiksa`);
      }
    });

    const messages = [];
    if (missing.length) messages.push(`Belum diisi: ${missing.join(", ")}`);
    if (invalid.length) messages.push(`Format tidak valid: ${invalid.join(", ")}`);
    const firstInvalid = invalidControls[0];
    if (window.Swal) {
      await window.Swal.fire({
        target: modalContainer,
        icon: "warning",
        title: "Periksa formulir",
        text: messages.join(". "),
        confirmButtonColor: "#0f766e",
      });
    } else {
      window.alert(messages.join(". "));
    }
    firstInvalid.focus();
    return false;
  }

  function renderFormWizard() {
    stopClock();
    app.replaceChildren();
    const heading = pageHeader("Data klinik", "Input Pasien Baru", "Lengkapi tiga langkah formulir untuk mendaftarkan pasien.");
    const wizard = element("div", "max-w-4xl");
    const indicator = element("ol", "mb-6 grid grid-cols-3 gap-2 sm:gap-4");
    const stepLabels = ["Identitas Pasien", "Kontak Darurat", "Pemeriksaan Klinis"];
    const indicators = stepLabels.map((label, index) => {
      const item = element("li", "flex min-w-0 items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 sm:gap-3 sm:p-3");
      const number = element("span", "flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-500", String(index + 1));
      const text = element("span", "min-w-0 text-[11px] font-medium leading-4 text-slate-500 sm:text-sm", label);
      append(item, number, text);
      indicator.appendChild(item);
      return { item, number, text };
    });

    const form = element("form", "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8");
    form.noValidate = true;
    form.appendChild(element("div", "mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-5 text-amber-800", "Data disimpan hanya pada browser/perangkat ini. Jangan masukkan data pasien nyata tanpa perlindungan dan otorisasi yang sesuai."));
    const panels = stepLabels.map((label, index) => {
      const panel = element("section", index === 0 ? "" : "hidden");
      panel.dataset.wizardPanel = String(index + 1);
      append(panel,
        element("h2", "mb-1 text-lg font-semibold text-slate-900", `Langkah ${index + 1}: ${label}`),
        element("p", "mb-5 text-sm text-slate-500", index === 0
          ? "Masukkan identitas dan informasi dasar pasien."
          : index === 1
            ? "Tambahkan orang yang dapat dihubungi dalam keadaan darurat."
            : "Catat kunjungan, pemeriksaan, dan rencana tindak lanjut."),
      );
      return panel;
    });

    const identityFields = element("div", "grid gap-5 sm:grid-cols-2");
    const medicalRecordLabel = element("label", "block sm:col-span-2");
    medicalRecordLabel.appendChild(element("span", "mb-2 block text-sm font-medium text-slate-700", "Nomor Rekam Medis"));
    const medicalRecordControl = element("div", "flex gap-2");
    const medicalRecordInput = element("input", "min-w-0 flex-1 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-clinic-600 focus:ring-2 focus:ring-clinic-100");
    medicalRecordInput.type = "text";
    medicalRecordInput.name = "noRM";
    medicalRecordInput.id = "wizard-noRM";
    medicalRecordInput.required = true;
    medicalRecordInput.autocomplete = "off";
    medicalRecordInput.setAttribute("aria-label", "Nomor Rekam Medis");
    const generateButton = button("Buat RM", "shrink-0 rounded-lg border border-clinic-200 px-3 py-2 text-sm font-semibold text-clinic-700 transition hover:bg-clinic-50");
    generateButton.setAttribute("aria-label", "Buat Nomor Rekam Medis otomatis");
    append(medicalRecordControl, medicalRecordInput, generateButton);
    append(medicalRecordLabel, medicalRecordControl);
    const identityControls = [
      medicalRecordLabel,
      wizardField("Nama Lengkap", "nama", "text", { required: true, placeholder: "Nama sesuai identitas", maxLength: 120, autocomplete: "name" }),
      wizardField("NIK (16 digit)", "nik", "text", { required: true, placeholder: "Masukkan 16 digit NIK", maxLength: 16, pattern: "[0-9]{16}", inputMode: "numeric", autocomplete: "off" }),
      wizardField("Jenis Kelamin", "jenisKelamin", "select", { required: true, choices: ["Perempuan", "Laki-laki"] }),
      wizardField("Tanggal Lahir", "tanggalLahir", "date", { required: true }),
      wizardField("Umur", "usia", "text", { readOnly: true, placeholder: "Terisi otomatis setelah tanggal lahir dipilih" }),
      wizardField("Status Pernikahan", "statusPernikahan", "select", { required: true, choices: ["Belum Menikah", "Menikah", "Cerai Hidup", "Cerai Mati"] }),
      wizardField("Agama", "agama", "select", { required: true, choices: ["Islam", "Kristen Protestan", "Katolik", "Hindu", "Buddha", "Konghucu", "Lainnya"] }),
      wizardField("Nomor Telepon", "telepon", "tel", { required: true, placeholder: "Contoh: 081234567890", autocomplete: "tel" }),
      wizardField("Email", "email", "email", { placeholder: "nama@contoh.com", autocomplete: "email" }),
      wizardField("Pekerjaan", "pekerjaan", "text", { placeholder: "Pekerjaan pasien" }),
      wizardField("Golongan Darah", "golonganDarah", "select", { placeholder: "Pilih golongan darah", choices: ["A", "B", "AB", "O"] }),
      wizardField("Alamat Lengkap", "alamat", "textarea", { required: true, rows: 3, fullWidth: true, placeholder: "Alamat lengkap pasien" }),
    ];
    append(identityFields, ...identityControls);
    append(panels[0], identityFields);

    const emergencyFields = element("div", "grid gap-5 sm:grid-cols-2");
    append(emergencyFields,
      wizardField("Nama Kontak Darurat", "namaKontakDarurat", "text", { required: true, placeholder: "Nama kontak darurat", maxLength: 120 }),
      wizardField("Hubungan Dengan Pasien", "hubunganKontakDarurat", "select", { required: true, choices: ["Suami/Istri", "Orang Tua", "Anak", "Saudara", "Kerabat", "Teman", "Lainnya"] }),
      wizardField("Nomor Telepon Kontak Darurat", "teleponKontakDarurat", "tel", { required: true, placeholder: "Contoh: 081234567890", autocomplete: "tel", fullWidth: true }),
    );
    append(panels[1], emergencyFields);

    const clinicalFields = element("div", "grid gap-5 sm:grid-cols-2");
    append(clinicalFields,
      wizardField("Tanggal & Waktu Kunjungan", "tanggalWaktuKunjungan", "datetime-local", { required: true, value: localDateTimeValue(), fullWidth: true }),
      wizardField("Dokter/Tenaga Kesehatan", "dokter", "text", { required: true, placeholder: "Nama dokter atau tenaga kesehatan", maxLength: 120, fullWidth: true }),
      wizardField("Tekanan Darah (mmHg)", "tekananDarah", "text", { required: true, placeholder: "Contoh: 120/80" }),
      wizardField("Nadi (kali/menit)", "nadi", "number", { required: true, min: 0, max: 300, step: 1 }),
      wizardField("Suhu Tubuh (°C)", "suhuTubuh", "number", { required: true, min: 25, max: 45, step: 0.1, placeholder: "Contoh: 36.5" }),
      wizardField("Berat Badan (Kg)", "beratBadan", "number", { required: true, min: 0, max: 500, step: 0.1 }),
      wizardField("Tinggi Badan (cm)", "tinggiBadan", "number", { required: true, min: 0, max: 300, step: 0.1 }),
      wizardField("Frekuensi Nafas (kali/menit)", "frekuensiNapas", "number", { required: true, min: 0, max: 100, step: 1 }),
      wizardField("Saturasi Oksigen (%)", "saturasiOksigen", "number", { required: true, min: 0, max: 100, step: 1 }),
      wizardField("Tingkat Kesadaran", "tingkatKesadaran", "select", { required: true, choices: ["Compos Mentis", "Somnolen", "Sopor", "Koma"], fullWidth: true }),
      wizardField("Keluhan Utama", "keluhanUtama", "textarea", { required: true, rows: 3, fullWidth: true, placeholder: "Keluhan utama pasien" }),
      wizardField("Riwayat Penyakit", "riwayatPenyakit", "textarea", { rows: 3, fullWidth: true, placeholder: "Riwayat penyakit terdahulu (opsional)" }),
      wizardField("Alergi", "alergi", "text", { placeholder: "Alergi obat atau lainnya (opsional)", fullWidth: true }),
      wizardField("Diagnosis", "diagnosis", "textarea", { required: true, rows: 3, fullWidth: true, placeholder: "Diagnosis pasien" }),
      wizardField("Rencana Terapi & Tindak Lanjut", "rencanaTerapi", "textarea", { required: true, rows: 3, fullWidth: true, placeholder: "Rencana terapi dan tindak lanjut" }),
    );
    append(panels[2], clinicalFields);

    const navigation = element("div", "mt-8 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between");
    const backButton = button("Sebelumnya", "rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50");
    const backToDashboard = button("Kembali ke Dashboard", "rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50", "dashboard");
    const nextButton = button("Selanjutnya", "rounded-lg bg-clinic-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-clinic-800");
    const submitButton = element("button", "rounded-lg bg-clinic-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-clinic-800", "Simpan Rekam Medis");
    submitButton.type = "submit";
    const leftActions = element("div", "flex flex-col gap-3 sm:flex-row");
    const rightActions = element("div", "flex justify-end");
    append(leftActions, backToDashboard, backButton);
    append(rightActions, nextButton, submitButton);
    append(navigation, leftActions, rightActions);
    append(form, ...panels, navigation);
    append(wizard, indicator, form);
    append(app, heading, wizard);

    let currentStep = 1;
    function updateStep(step) {
      currentStep = step;
      panels.forEach((panel, index) => panel.classList.toggle("hidden", index + 1 !== step));
      indicators.forEach(({ item, number, text }, index) => {
        const active = index + 1 === step;
        const complete = index + 1 < step;
        item.classList.toggle("border-clinic-200", active || complete);
        item.classList.toggle("bg-clinic-50", active);
        number.classList.toggle("bg-clinic-700", active || complete);
        number.classList.toggle("text-white", active || complete);
        number.classList.toggle("bg-slate-100", !active && !complete);
        number.classList.toggle("text-slate-500", !active && !complete);
        text.classList.toggle("text-clinic-800", active || complete);
        text.classList.toggle("text-slate-500", !active && !complete);
        if (active) item.setAttribute("aria-current", "step");
        else item.removeAttribute("aria-current");
      });
      backButton.classList.toggle("hidden", step === 1);
      backToDashboard.classList.toggle("hidden", step !== 1);
      nextButton.classList.toggle("hidden", step === panels.length);
      submitButton.classList.toggle("hidden", step !== panels.length);
    }

    const birthDateInput = form.elements.namedItem("tanggalLahir");
    const ageInput = form.elements.namedItem("usia");
    birthDateInput.max = dateKey(new Date());
    birthDateInput.addEventListener("input", () => {
      const age = calculateAge(birthDateInput.value);
      ageInput.value = age || "";
      birthDateInput.setCustomValidity(birthDateInput.value && !age ? "Masukkan tanggal lahir yang valid dan tidak di masa depan." : "");
    });
    generateButton.addEventListener("click", () => {
      try {
        medicalRecordInput.value = generateMedicalRecordNumber(readPatients());
      } catch (error) {
        showAlert({ icon: "error", title: "Nomor RM gagal dibuat", text: error.message });
      }
    });
    nextButton.addEventListener("click", async () => {
      if (await validateWizardPanel(panels[currentStep - 1])) updateStep(currentStep + 1);
    });
    backButton.addEventListener("click", () => updateStep(Math.max(1, currentStep - 1)));
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (currentStep !== panels.length || !(await validateWizardPanel(panels[currentStep - 1]))) return;
      const data = new FormData(form);
      try {
        const patients = readPatients();
        const noRM = String(data.get("noRM")).trim();
        const nik = String(data.get("nik")).trim();
        if (patients.some((patient) => String(firstValue(patient, FIELD_KEYS.medicalRecord)).toLocaleLowerCase("id") === noRM.toLocaleLowerCase("id"))) {
          throw new Error("Nomor Rekam Medis sudah digunakan. Gunakan nomor lain atau buat nomor baru.");
        }
        if (patients.some((patient) => String(firstValue(patient, FIELD_KEYS.nationalId)).trim() === nik)) {
          throw new Error("NIK sudah terdaftar pada data pasien.");
        }
        const visitDate = new Date(String(data.get("tanggalWaktuKunjungan")));
        if (Number.isNaN(visitDate.getTime())) throw new Error("Tanggal dan waktu kunjungan tidak valid.");
        patients.push({
          id: noRM,
          noRM,
          nama: String(data.get("nama")).trim(),
          nik,
          jenisKelamin: String(data.get("jenisKelamin")),
          tanggalLahir: String(data.get("tanggalLahir")),
          usia: String(data.get("usia")),
          statusPernikahan: String(data.get("statusPernikahan")),
          agama: String(data.get("agama")),
          telepon: String(data.get("telepon")).trim(),
          email: String(data.get("email")).trim(),
          pekerjaan: String(data.get("pekerjaan")).trim(),
          golonganDarah: String(data.get("golonganDarah")),
          alamat: String(data.get("alamat")).trim(),
          namaKontakDarurat: String(data.get("namaKontakDarurat")).trim(),
          hubunganKontakDarurat: String(data.get("hubunganKontakDarurat")),
          teleponKontakDarurat: String(data.get("teleponKontakDarurat")).trim(),
          tanggalMasuk: visitDate.toISOString(),
          dokter: String(data.get("dokter")).trim(),
          tekananDarah: String(data.get("tekananDarah")).trim(),
          nadi: Number(data.get("nadi")),
          suhuTubuh: Number(data.get("suhuTubuh")),
          beratBadan: Number(data.get("beratBadan")),
          tinggiBadan: Number(data.get("tinggiBadan")),
          frekuensiNapas: Number(data.get("frekuensiNapas")),
          saturasiOksigen: Number(data.get("saturasiOksigen")),
          tingkatKesadaran: String(data.get("tingkatKesadaran")),
          keluhanUtama: String(data.get("keluhanUtama")).trim(),
          riwayatPenyakit: String(data.get("riwayatPenyakit")).trim(),
          alergi: String(data.get("alergi")).trim(),
          diagnosis: String(data.get("diagnosis")).trim(),
          rencanaTerapi: String(data.get("rencanaTerapi")).trim(),
        });
        savePatients(patients);
      } catch (error) {
        if (window.Swal) {
          await window.Swal.fire({
            target: modalContainer,
            icon: "error",
            title: "Gagal menyimpan rekam medis",
            text: error.message,
            confirmButtonColor: "#0f766e",
          });
        } else {
          window.alert(`Gagal menyimpan rekam medis: ${error.message}`);
        }
        return;
      }
      if (window.Swal) {
        await window.Swal.fire({
          target: modalContainer,
          icon: "success",
          title: "Rekam medis tersimpan",
          text: "Data pasien berhasil disimpan di localStorage.",
          confirmButtonColor: "#0f766e",
        });
      } else {
        window.alert("Rekam medis berhasil disimpan di localStorage.");
      }
      setPage("dashboard");
    });
    updateStep(1);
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
    else if (page === "new-patient") renderFormWizard();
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
  window.renderFormWizard = renderFormWizard;
  setPage("dashboard");
})();
