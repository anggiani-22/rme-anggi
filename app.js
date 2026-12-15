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
    node.dataset.page = page;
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
    if (!Array.isArray(patients)) {
      throw new Error(`Data pada "${STORAGE_KEY}" harus berupa array JSON.`);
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

  function patientName(patient) {
    return String(firstValue(patient, ["nama", "name", "namaPasien"]) || "Tanpa nama");
  }

  function patientId(patient, index) {
    return String(firstValue(patient, ["id", "idPasien", "nomorRM", "noRM"]) || `P-${String(index + 1).padStart(3, "0")}`);
  }

  function patientDate(patient) {
    const raw = firstValue(patient, ["tanggalMasuk", "tanggal_masuk", "tanggal", "createdAt", "created_at"]);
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
    return String(firstValue(patient, ["tingkatKesadaran", "kesadaran", "statusKesadaran"]) || "Tidak dicatat").trim();
  }

  function patientProviders(patient) {
    const fields = ["dokter", "namaDokter", "dokterPenanggungJawab", "tenagaKesehatan", "petugasMedis", "tenagaKesehatanMenangani", "staff"];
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
    append(app,
      element("section", "rounded-2xl border border-red-200 bg-white p-6 shadow-sm", null),
    );
    const panel = app.firstElementChild;
    append(panel,
      element("h1", "text-xl font-bold text-red-700", "Data pasien tidak dapat dimuat"),
      element("p", "mt-2 text-sm leading-6 text-slate-600", error.message),
      element("p", "mt-3 text-sm text-slate-500", `Periksa JSON pada localStorage dengan key "${STORAGE_KEY}" lalu muat ulang halaman.`),
    );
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

  function statCard(title, value, note, accent) {
    const card = element("article", "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm");
    const line = element("div", "flex items-start justify-between gap-3");
    const copy = element("div");
    append(copy,
      element("p", "text-sm font-medium text-slate-500", title),
      element("p", "mt-3 text-3xl font-bold tracking-tight text-slate-900", String(value)),
    );
    append(line, copy, element("span", "mt-1 h-3 w-3 shrink-0 rounded-full bg-clinic-500"));
    line.lastElementChild.setAttribute("aria-hidden", "true");
    append(card, line, element("p", "mt-4 text-xs leading-5 text-slate-500", note));
    card.setAttribute("data-accent", accent);
    return card;
  }

  function renderPatientRows(entries, tbody) {
    tbody.replaceChildren();
    if (!entries.length) {
      const row = element("tr");
      const cell = element("td", "px-5 py-10 text-center text-sm text-slate-500 sm:px-6", "Belum ada pasien masuk hari ini.");
      cell.colSpan = 5;
      append(tbody, append(row, cell));
      return;
    }
    entries.forEach(({ patient, index, date }) => {
      const row = element("tr", "transition hover:bg-slate-50");
      const providers = patientProviders(patient).join(", ") || "Belum dicatat";
      const time = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false }).format(date);
      [
        [patientId(patient, index), "whitespace-nowrap px-5 py-4 font-medium text-clinic-700 sm:px-6"],
        [patientName(patient), "whitespace-nowrap px-5 py-4 font-medium text-slate-800"],
        [time, "whitespace-nowrap px-5 py-4 text-slate-600"],
        [patientConsciousness(patient), "whitespace-nowrap px-5 py-4 text-slate-600"],
        [providers, "whitespace-nowrap px-5 py-4 text-slate-600 sm:px-6"],
      ].forEach(([value, classes]) => row.appendChild(element("td", classes, value)));
      tbody.appendChild(row);
    });
  }

  function patientTable(entries) {
    const wrapper = element("div", "overflow-x-auto");
    const table = element("table", "min-w-full divide-y divide-slate-100 text-left text-sm");
    const thead = element("thead", "bg-slate-50/70 text-xs uppercase tracking-wide text-slate-500");
    const headerRow = element("tr");
    ["ID Pasien", "Nama Pasien", "Jam Masuk", "Tingkat Kesadaran", "Dokter / Tenaga Kesehatan"].forEach((title) => {
      headerRow.appendChild(element("th", "whitespace-nowrap px-5 py-3.5 font-semibold sm:px-6", title));
    });
    append(thead, headerRow);
    const tbody = element("tbody", "divide-y divide-slate-100");
    renderPatientRows(entries, tbody);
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
    const dateTime = element("section", "mb-6 flex flex-col gap-2 rounded-2xl border border-clinic-100 bg-clinic-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between", null);
    dateElement = element("p", "text-sm font-medium capitalize text-clinic-800");
    clockElement = element("p", "font-mono text-2xl font-semibold tabular-nums tracking-tight text-clinic-800");
    clockElement.setAttribute("aria-label", "Jam digital");
    append(dateTime, dateElement, clockElement);
    updateClock();
    clockInterval = window.setInterval(() => {
      updateClock();
      if (dateKey(new Date()) !== dateKeyFromDateText(dateElement.textContent)) renderDashboard();
    }, 1000);

    const stats = element("section", "grid gap-4 sm:grid-cols-2 xl:grid-cols-4");
    stats.setAttribute("aria-label", "Statistik pasien hari ini");
    append(stats,
      statCard("Pasien masuk hari ini", todayPatients.length, "Berdasarkan tanggal masuk pasien", "today"),
      statCard("Total pasien terdaftar", patients.length, "Seluruh data pasien tersimpan", "total"),
      statCard("Pasien darurat", emergencyCount, "Kesadaran selain Compos Mentis", "emergency"),
      statCard("Tenaga kesehatan hari ini", providerCount(todayPatients), "Dokter / tenaga kesehatan unik", "providers"),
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

  function dateKeyFromDateText(text) {
    const parts = text.match(/(\d{1,2})\s+([^\s]+)\s+(\d{4})/);
    if (!parts) return dateKey(new Date());
    const month = new Map([
      ["januari", 0], ["februari", 1], ["maret", 2], ["april", 3], ["mei", 4], ["juni", 5],
      ["juli", 6], ["agustus", 7], ["september", 8], ["oktober", 9], ["november", 10], ["desember", 11],
    ]).get(parts[2].toLocaleLowerCase("id"));
    if (month === undefined) return dateKey(new Date());
    return dateKey(new Date(Number(parts[3]), month, Number(parts[1])));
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
      let patients;
      try {
        patients = readPatients();
        const patient = {
          id: `P-${String(Date.now()).slice(-8)}`,
          nama: String(data.get("nama")).trim(),
          jenisKelamin: String(data.get("jenisKelamin")),
          usia: Number(data.get("usia")),
          tingkatKesadaran: String(data.get("tingkatKesadaran")),
          tenagaKesehatan: String(data.get("tenagaKesehatan")).trim(),
          tanggalMasuk: new Date().toISOString(),
        };
        patients.push(patient);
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
    if (page === "patients") renderPatients();
    else if (page === "new-patient") renderPatientForm();
    else renderDashboard();
  }

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target.closest("[data-page]") : null;
    if (target) setPage(target.dataset.page);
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
    if (event.key === STORAGE_KEY && currentPage === "dashboard") renderDashboard();
  });

  window.renderDashboard = renderDashboard;
  setPage("dashboard");
})();
