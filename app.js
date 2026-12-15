(() => {
  const app = document.getElementById("app-content");
  const modalContainer = document.getElementById("modal-container");
  const menu = document.getElementById("primary-menu");
  const menuButton = document.getElementById("mobile-menu-button");
  const patients = [
    { id: "P-001", name: "Dewi Lestari", gender: "Perempuan", age: 32, visit: "Hari ini" },
    { id: "P-002", name: "Budi Santoso", gender: "Laki-laki", age: 45, visit: "Kemarin" },
    { id: "P-003", name: "Siti Rahmawati", gender: "Perempuan", age: 27, visit: "12 Jun 2025" },
  ];
  let currentPage = "dashboard";

  const icon = (name, classes = "h-5 w-5") => {
    const paths = {
      patients: '<path stroke-linecap="round" stroke-linejoin="round" d="M16 19h6v-1a4 4 0 0 0-6.7-2.9M16 19H8m8 0v-1c0-.7-.2-1.4-.5-2M8 19H2v-1a4 4 0 0 1 6.7-2.9M8 19v-1c0-.7.2-1.4.5-2m0 0a6 6 0 0 1 11 0M15 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM6 9a2 2 0 1 1 0-4m12 4a2 2 0 1 0 0-4"/>',
      calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path stroke-linecap="round" d="M16 3v4M8 3v4M3 11h18"/>',
      plus: '<path stroke-linecap="round" d="M12 5v14M5 12h14"/>',
      search: '<circle cx="11" cy="11" r="7"/><path stroke-linecap="round" d="m20 20-4-4"/>',
      arrow: '<path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14m-6-6 6 6-6 6"/>',
    };
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" class="${classes}" aria-hidden="true">${paths[name] || ""}</svg>`;
  };

  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);

  function setPage(page) {
    currentPage = page;
    menu.classList.remove("block");
    menu.classList.add("hidden");
    menuButton.setAttribute("aria-expanded", "false");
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

  function pageHeader(eyebrow, title, description, action = "") {
    return `<div class="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p class="mb-2 text-sm font-semibold text-clinic-700">${eyebrow}</p><h1 class="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">${title}</h1><p class="mt-2 text-sm text-slate-500">${description}</p></div>${action}</div>`;
  }

  function renderDashboard() {
    app.innerHTML = `${pageHeader("Selamat datang", "Dashboard", "Ringkasan aktivitas Klinik Anggi hari ini.", `<button type="button" data-page="new-patient" class="inline-flex items-center justify-center gap-2 rounded-lg bg-clinic-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-clinic-800">${icon("plus", "h-4 w-4")} Input pasien</button>`)}
      <section class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Ringkasan klinik">
        ${statCard("Total pasien", patients.length, "Terdaftar di demo ini", "patients")}
        ${statCard("Kunjungan hari ini", "08", "Jadwal pelayanan klinik", "calendar")}
        ${statCard("Pasien baru", "03", "Pada bulan ini", "plus")}
      </section>
      <section class="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div class="flex flex-col gap-3 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6"><div><h2 class="font-semibold text-slate-900">Pasien terbaru</h2><p class="mt-1 text-sm text-slate-500">Daftar pasien yang terakhir tercatat</p></div><button type="button" data-page="patients" class="inline-flex items-center gap-2 self-start text-sm font-semibold text-clinic-700 hover:text-clinic-800">Lihat semua ${icon("arrow", "h-4 w-4")}</button></div>
        <div class="overflow-x-auto">${patientTable(patients.slice(0, 3))}</div>
      </section>
      <p class="mt-5 text-xs leading-5 text-slate-400">Informasi di halaman ini hanya contoh untuk demonstrasi. Jangan gunakan untuk menyimpan rekam medis atau data pribadi pasien.</p>`;
  }

  function statCard(title, value, note, iconName) {
    return `<article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div class="flex items-start justify-between"><div><p class="text-sm font-medium text-slate-500">${title}</p><p class="mt-3 text-3xl font-bold tracking-tight text-slate-900">${value}</p></div><span class="flex h-11 w-11 items-center justify-center rounded-xl bg-clinic-50 text-clinic-700">${icon(iconName)}</span></div><p class="mt-4 text-xs text-slate-500">${note}</p></article>`;
  }

  function patientTable(rows) {
    if (!rows.length) return '<div class="px-6 py-12 text-center text-sm text-slate-500">Pasien tidak ditemukan.</div>';
    return `<table class="min-w-full divide-y divide-slate-100 text-left text-sm"><thead class="bg-slate-50/70 text-xs uppercase tracking-wide text-slate-500"><tr><th class="px-5 py-3.5 font-semibold sm:px-6">ID Pasien</th><th class="px-5 py-3.5 font-semibold">Nama</th><th class="px-5 py-3.5 font-semibold">Jenis kelamin</th><th class="px-5 py-3.5 font-semibold">Usia</th><th class="px-5 py-3.5 font-semibold sm:px-6">Kunjungan terakhir</th></tr></thead><tbody class="divide-y divide-slate-100">${rows.map((patient) => `<tr class="hover:bg-slate-50/70"><td class="whitespace-nowrap px-5 py-4 font-medium text-clinic-700 sm:px-6">${escapeHtml(patient.id)}</td><td class="whitespace-nowrap px-5 py-4 font-medium text-slate-800">${escapeHtml(patient.name)}</td><td class="whitespace-nowrap px-5 py-4 text-slate-600">${escapeHtml(patient.gender)}</td><td class="whitespace-nowrap px-5 py-4 text-slate-600">${escapeHtml(patient.age)} tahun</td><td class="whitespace-nowrap px-5 py-4 text-slate-600 sm:px-6">${escapeHtml(patient.visit)}</td></tr>`).join("")}</tbody></table>`;
  }

  function renderPatients() {
    app.innerHTML = `${pageHeader("Data klinik", "Daftar Pasien", "Cari dan lihat daftar pasien yang terdaftar.", `<button type="button" data-page="new-patient" class="inline-flex items-center justify-center gap-2 rounded-lg bg-clinic-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-clinic-800">${icon("plus", "h-4 w-4")} Input pasien</button>`)}
      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div class="border-b border-slate-100 p-4 sm:p-5"><label class="relative block max-w-md">${icon("search", "pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400")}<span class="sr-only">Cari pasien</span><input id="patient-search" type="search" placeholder="Cari nama atau ID pasien..." class="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-clinic-600 focus:ring-2 focus:ring-clinic-100" /></label></div><div id="patient-table" class="overflow-x-auto">${patientTable(patients)}</div></section>
      <p class="mt-5 text-xs leading-5 text-slate-400">Data contoh hanya tersimpan sementara di browser dan akan direset saat halaman dimuat ulang.</p>`;
    document.getElementById("patient-search").addEventListener("input", (event) => {
      const query = event.target.value.trim().toLocaleLowerCase("id");
      const filtered = patients.filter((patient) => `${patient.id} ${patient.name}`.toLocaleLowerCase("id").includes(query));
      document.getElementById("patient-table").innerHTML = patientTable(filtered);
    });
  }

  function renderPatientForm() {
    app.innerHTML = `${pageHeader("Data klinik", "Input Pasien", "Tambahkan data dasar pasien ke daftar demo.")}
      <form id="patient-form" class="max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <div class="grid gap-5 sm:grid-cols-2">
          <label class="block sm:col-span-2"><span class="mb-2 block text-sm font-medium text-slate-700">Nama lengkap</span><input name="name" required maxlength="100" autocomplete="name" placeholder="Masukkan nama lengkap" class="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-clinic-600 focus:ring-2 focus:ring-clinic-100" /></label>
          <label class="block"><span class="mb-2 block text-sm font-medium text-slate-700">Jenis kelamin</span><select name="gender" required class="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-clinic-600 focus:ring-2 focus:ring-clinic-100"><option value="">Pilih jenis kelamin</option><option>Perempuan</option><option>Laki-laki</option></select></label>
          <label class="block"><span class="mb-2 block text-sm font-medium text-slate-700">Usia</span><div class="relative"><input name="age" type="number" min="0" max="120" required placeholder="Contoh: 30" class="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 pr-14 text-sm outline-none transition placeholder:text-slate-400 focus:border-clinic-600 focus:ring-2 focus:ring-clinic-100" /><span class="absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">tahun</span></div></label>
        </div>
        <div class="mt-8 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end"><button type="button" data-page="patients" class="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50">Batal</button><button type="submit" class="rounded-lg bg-clinic-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-clinic-800">Simpan pasien</button></div>
        <p class="mt-4 text-xs leading-5 text-slate-400">Demo saja: jangan masukkan informasi kesehatan atau data pasien sebenarnya.</p>
      </form>`;
    document.getElementById("patient-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const formData = new FormData(event.currentTarget);
      const nextId = `P-${String(patients.length + 1).padStart(3, "0")}`;
      patients.unshift({ id: nextId, name: String(formData.get("name")).trim(), gender: String(formData.get("gender")), age: Number(formData.get("age")), visit: "Hari ini" });
      modalContainer.innerHTML = "";
      if (window.Swal) {
        window.Swal.fire({ icon: "success", title: "Pasien ditambahkan", text: "Data contoh berhasil ditambahkan ke sesi ini.", confirmButtonColor: "#0f766e" }).then(() => setPage("patients"));
      } else {
        window.alert("Data contoh berhasil ditambahkan.");
        setPage("patients");
      }
    });
  }

  document.addEventListener("click", (event) => {
    const pageButton = event.target.closest("[data-page]");
    if (pageButton) setPage(pageButton.dataset.page);
  });
  menuButton.addEventListener("click", () => {
    const opening = menu.classList.contains("hidden");
    menu.classList.toggle("hidden", !opening);
    menu.classList.toggle("block", opening);
    menuButton.setAttribute("aria-expanded", String(opening));
  });
  setPage(currentPage);
})();
