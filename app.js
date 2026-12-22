let allMatches = [];
let allBagan = [];
let availableWeeks = [];
let selectedWeekIndex = 0;
let hasInitializedWeek = false;

document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.tab).classList.add("active");
  });
});

document.getElementById("refreshBtn").addEventListener("click", loadMatches);
document.getElementById("categoryFilter").addEventListener("change", renderFilteredMatches);
document.getElementById("searchInput").addEventListener("input", renderFilteredMatches);
document.getElementById("prevWeekBtn").addEventListener("click", () => changeWeek(-1));
document.getElementById("nextWeekBtn").addEventListener("click", () => changeWeek(1));

const bracketJenisFilter = document.getElementById("bracketJenisFilter");
const bracketKategoriFilter = document.getElementById("bracketKategoriFilter");

if (bracketJenisFilter) {
  bracketJenisFilter.addEventListener("change", renderFilteredBagan);
}

if (bracketKategoriFilter) {
  bracketKategoriFilter.addEventListener("change", renderFilteredBagan);
}

async function loadMatches() {
  const container = document.getElementById("liveScoreContainer");

  if (!API_URL || API_URL.includes("PASTE_URL")) {
    container.innerHTML = `<div class="empty">Masukkan URL Web App Apps Script di file config.js</div>`;
    document.getElementById("lastUpdated").textContent = "Belum terkoneksi";
    return;
  }

  try {
    const res = await fetch(API_URL + "?sheet=MATCH&t=" + Date.now());
    const json = await res.json();

    if (!json.success) throw new Error(json.message || "API gagal");

    allMatches = json.data || [];
    await loadBagan();
    setupWeeks();
    renderFilteredMatches();
    renderStandings(allMatches);
    renderTopScores(allMatches);
    document.getElementById("lastUpdated").textContent = "Update: " + new Date().toLocaleString("id-ID");
  } catch (err) {
    console.error(err);
    container.innerHTML = `<div class="empty">Gagal membaca data. Cek URL Apps Script dan deployment akses publik.</div>`;
  }
}

/* =========================
   WEEK SLIDER
========================= */

function getWeekValue(match) {
  const raw = String(match.pekan || "").trim();
  const found = raw.match(/\d+/);
  return found ? Number(found[0]) : null;
}

function setupWeeks() {
  const weeks = [...new Set(
    allMatches
      .map(getWeekValue)
      .filter(v => v !== null)
  )].sort((a, b) => a - b);

  availableWeeks = weeks;

  if (!availableWeeks.length) {
    selectedWeekIndex = 0;
    updateWeekSlider([]);
    return;
  }

  if (!hasInitializedWeek) {
    selectedWeekIndex = getInitialWeekIndex();
    hasInitializedWeek = true;
  } else {
    selectedWeekIndex = Math.min(selectedWeekIndex, availableWeeks.length - 1);
  }

  updateWeekSlider(getMatchesForSelectedWeek());
}

function getInitialWeekIndex() {
  const liveMatch = allMatches.find(m => statusClass(m.status) === "status-live" && getWeekValue(m) !== null);
  if (liveMatch) {
    const liveWeek = getWeekValue(liveMatch);
    return Math.max(0, availableWeeks.indexOf(liveWeek));
  }

  const activeMatch = allMatches.find(m => getWeekValue(m) !== null && m.home && m.away);
  if (activeMatch) {
    const activeWeek = getWeekValue(activeMatch);
    return Math.max(0, availableWeeks.indexOf(activeWeek));
  }

  return availableWeeks.length - 1;
}

function getSelectedWeek() {
  return availableWeeks[selectedWeekIndex] ?? null;
}

function getMatchesForSelectedWeek() {
  const week = getSelectedWeek();
  if (week === null) return [];
  return allMatches.filter(m => getWeekValue(m) === week);
}

function changeWeek(direction) {
  if (!availableWeeks.length) return;
  selectedWeekIndex += direction;
  selectedWeekIndex = Math.max(0, Math.min(selectedWeekIndex, availableWeeks.length - 1));
  renderFilteredMatches();
}

function getWeekStatus(matches) {
  if (matches.some(m => statusClass(m.status) === "status-live")) return "live";
  if (matches.length && matches.every(m => isFinished(m.status))) return "done";
  return "next";
}

function updateWeekSlider(weekMatches) {
  const label = document.getElementById("weekLabel");
  const meta = document.getElementById("weekMeta");
  const dots = document.getElementById("weekDots");
  const prev = document.getElementById("prevWeekBtn");
  const next = document.getElementById("nextWeekBtn");

  const week = getSelectedWeek();

  if (week === null) {
    label.textContent = "HARI -";
    label.className = "week-label";
    meta.textContent = "Belum ada data pekan";
    dots.innerHTML = "";
    prev.disabled = true;
    next.disabled = true;
    return;
  }

  const status = getWeekStatus(weekMatches);
  const icon = status === "live" ? "🟢" : status === "done" ? "✔" : "📅";

  label.textContent = `${icon} HARI KE ${week}`;
  label.className = `week-label ${status}`;
  meta.textContent = `${weekMatches.length} Pertandingan`;
  prev.disabled = selectedWeekIndex === 0;
  next.disabled = selectedWeekIndex === availableWeeks.length - 1;

  dots.innerHTML = availableWeeks.map((w, i) => `
    <span class="week-dot ${i === selectedWeekIndex ? "active" : ""}" title="Pekan ${w}"></span>
  `).join("");
}

function renderFilteredMatches() {
  const category = document.getElementById("categoryFilter").value.toUpperCase();
  const search = document.getElementById("searchInput").value.toUpperCase();

  let data = getMatchesForSelectedWeek();

  if (category) {
    data = data.filter(m => String(m.kategori).toUpperCase().includes(category));
  }

  if (search) {
    data = data.filter(m =>
      String(m.home).toUpperCase().includes(search) ||
      String(m.away).toUpperCase().includes(search)
    );
  }

  updateWeekSlider(getMatchesForSelectedWeek());
  renderMatches(data);
}

function statusClass(status) {
  const s = String(status || "").toUpperCase();
  if (s.includes("BERLANGSUNG") || s.includes("LIVE")) return "status-live";
  if (s.includes("SELESAI") || s.includes("FULL") || s.includes("FT")) return "status-done";
  return "status-next";
}

function statusLabel(status) {
  const s = String(status || "").toUpperCase();
  if (s.includes("BERLANGSUNG") || s.includes("LIVE")) return "BERLANGSUNG";
  if (s.includes("SELESAI") || s.includes("FULL") || s.includes("FT")) return "SELESAI";
  return "MENDATANG";
}

function isFinished(status) {
  const s = String(status || "").toUpperCase();
  return s.includes("SELESAI") || s.includes("FULL") || s.includes("FT");
}

function splitNames(value) {
  return String(value || "")
    .split(/\n|,|;/)
    .map(v => v.trim())
    .filter(Boolean);
}

function renderEvents(leftValue, rightValue, icon) {
  const left = splitNames(leftValue);
  const right = splitNames(rightValue);
  const max = Math.max(left.length, right.length, 1);
  let html = "";

  for (let i = 0; i < max; i++) {
    const l = left[i] ? `<div class="event-item">${icon} ${left[i]}</div>` : "";
    const r = right[i] ? `<div class="event-item">${right[i]} ${icon}</div>` : "";
    if (l || r) {
      html += `
        <div class="event-line">
          <div class="event-left">${l}</div>
          <div class="event-right">${r}</div>
        </div>
      `;
    }
  }

  return html;
}

function logoView(teamName, logoFile) {
  if (logoFile) {
    return `
      <div class="logo-circle">
        <img src="assets/logo/${logoFile}" alt="${teamName || "Logo"}"
        onerror="this.parentElement.textContent='${getInitial(teamName)}'">
      </div>
    `;
  }

  return `<div class="logo-circle">${getInitial(teamName)}</div>`;
}

function miniLogo(teamName, logoFile) {
  if (logoFile) {
    return `
      <span class="mini-logo">
        <img src="assets/logo/${logoFile}" alt="${teamName || "Logo"}"
        onerror="this.parentElement.textContent='${getInitial(teamName)}'">
      </span>
    `;
  }

  return `<span class="mini-logo">${getInitial(teamName)}</span>`;
}

function getInitial(teamName) {
  return String(teamName || "?").trim().charAt(0).toUpperCase() || "?";
}

function renderMatches(matches) {
  const container = document.getElementById("liveScoreContainer");

  if (!matches.length) {
    container.innerHTML = `<div class="empty">Tidak ada pertandingan pada pekan/filter ini.</div>`;
    return;
  }

  container.innerHTML = matches.map(m => {
    const events = `
      ${renderEvents(m.goalHome, m.goalAway, "⚽")}
      ${renderEvents(m.yellowHome, m.yellowAway, "🟨")}
      ${renderEvents(m.redHome, m.redAway, "🟥")}
    `;

    return `
      <article class="scoreboard-card">
        <div class="match-title">${m.kategori || "KATEGORI"} ${m.grup ? "- GRUP " + m.grup : ""}</div>

        <div class="info-row">
          <div>${m.kickoff || "00.00 WIB"}</div>
          <div class="status-badge ${statusClass(m.status)}">${statusLabel(m.status)}</div>
        </div>

        <div class="score-main">
          <div class="team-side home">
            ${logoView(m.home, m.logoHome)}
            <div class="team-name">${m.home || "HOME"}</div>
          </div>

          <div class="score-center">${m.scoreHome || 0} - ${m.scoreAway || 0}</div>

          <div class="team-side away">
            <div class="team-name">${m.away || "AWAY"}</div>
            ${logoView(m.away, m.logoAway)}
          </div>
        </div>

        <div class="events">
          ${events.trim() || `<div class="empty">Belum ada goal/kartu.</div>`}
        </div>
      </article>
    `;
  }).join("");
}

/* =========================
   KLASEMEN OTOMATIS
========================= */

function getCategoryKey(kategoriText) {
  const txt = String(kategoriText || "").toUpperCase();
  if (txt.includes("SD")) return "SD";
  if (txt.includes("SMP")) return "SMP";
  if (txt.includes("SMA") || txt.includes("SMK") || txt.includes("MA")) return "SMA";
  return "LAINNYA";
}

function getGroupKey(match) {
  if (match.grup) return match.grup;
  const txt = String(match.kategori || "").toUpperCase();
  const found = txt.match(/GRUP\s*([A-Z])/);
  return found ? found[1] : "TANPA GRUP";
}

function createStandingRow(team, logo) {
  return {
    team,
    logo,
    main: 0,
    menang: 0,
    seri: 0,
    kalah: 0,
    gm: 0,
    gk: 0,
    sg: 0,
    poin: 0
  };
}

function renderStandings(matches) {
  const container = document.getElementById("standingsContainer");
  const table = {};

  matches.forEach(m => {
    if (!m.home || !m.away) return;

    const cat = getCategoryKey(m.kategori);
    const group = getGroupKey(m);

    if (!table[cat]) table[cat] = {};
    if (!table[cat][group]) table[cat][group] = {};

    if (!table[cat][group][m.home]) {
      table[cat][group][m.home] = createStandingRow(m.home, m.logoHome);
    }

    if (!table[cat][group][m.away]) {
      table[cat][group][m.away] = createStandingRow(m.away, m.logoAway);
    }

    if (!isFinished(m.status)) return;

    const home = table[cat][group][m.home];
    const away = table[cat][group][m.away];

    const hs = Number(m.scoreHome || 0);
    const as = Number(m.scoreAway || 0);

    home.main += 1;
    away.main += 1;

    home.gm += hs;
    home.gk += as;
    away.gm += as;
    away.gk += hs;

    if (hs > as) {
      home.menang += 1;
      away.kalah += 1;
      home.poin += 3;
    } else if (hs < as) {
      away.menang += 1;
      home.kalah += 1;
      away.poin += 3;
    } else {
      home.seri += 1;
      away.seri += 1;
      home.poin += 1;
      away.poin += 1;
    }

    home.sg = home.gm - home.gk;
    away.sg = away.gm - away.gk;
  });

  const categoryOrder = ["SD", "SMP", "SMA", "LAINNYA"];
  let html = "";

  categoryOrder.forEach(cat => {
    if (!table[cat]) return;

    html += `<h2 class="standing-category-title">Kategori ${cat}</h2>`;

    Object.keys(table[cat]).sort().forEach(group => {
      const rows = Object.values(table[cat][group]).sort((a, b) => {
        return b.poin - a.poin || b.sg - a.sg || b.gm - a.gm || a.team.localeCompare(b.team);
      });

      html += `
        <article class="standing-card">
          <h3>Grup ${group}</h3>
          <div class="table-scroll">
            <table class="standing-table">
              <thead>
                <tr>
                  <th>Pos</th>
                  <th class="team-cell">Tim</th>
                  <th>M</th>
                  <th>M</th>
                  <th>S</th>
                  <th>K</th>
                  <th>GM</th>
                  <th>GK</th>
                  <th>SG</th>
                  <th>Pts</th>
                </tr>
              </thead>
              <tbody>
                ${rows.map((r, i) => `
                  <tr>
                    <td class="${i === 0 ? "pos-1" : ""}">${i + 1}</td>
                    <td>
                      <div class="team-cell">
                        ${miniLogo(r.team, r.logo)}
                        <span>${r.team}</span>
                      </div>
                    </td>
                    <td>${r.main}</td>
                    <td>${r.menang}</td>
                    <td>${r.seri}</td>
                    <td>${r.kalah}</td>
                    <td>${r.gm}</td>
                    <td>${r.gk}</td>
                    <td>${r.sg}</td>
                    <td class="points">${r.poin}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </article>
      `;
    });
  });

  container.innerHTML = html || `<div class="empty">Belum ada data klasemen.</div>`;
}

/* =========================
   TOP SCORE OTOMATIS
========================= */

function addGoalToMap(map, category, playerName, teamName, logoFile) {
  const name = String(playerName || "").trim();
  if (!name) return;

  const cat = getCategoryKey(category);
  const key = `${cat}__${name.toUpperCase()}__${String(teamName || "").toUpperCase()}`;

  if (!map[key]) {
    map[key] = {
      kategori: cat,
      nama: name,
      tim: teamName || "-",
      logo: logoFile || "",
      gol: 0
    };
  }

  map[key].gol += 1;
}

function renderTopScores(matches) {
  const container = document.getElementById("topScoreContainer");
  if (!container) return;

  const scorerMap = {};

  matches.forEach(m => {
    splitNames(m.goalHome).forEach(name => {
      addGoalToMap(scorerMap, m.kategori, name, m.home, m.logoHome);
    });

    splitNames(m.goalAway).forEach(name => {
      addGoalToMap(scorerMap, m.kategori, name, m.away, m.logoAway);
    });
  });

  const allScorers = Object.values(scorerMap);
  const categories = ["SMP", "SMA"];

  let html = "";

  categories.forEach(cat => {
    const rows = allScorers
      .filter(p => p.kategori === cat)
      .sort((a, b) => b.gol - a.gol || a.nama.localeCompare(b.nama))
      .slice(0, 5);

    html += `
      <article class="topscore-card">
        <h3>Top Score ${cat}</h3>
        ${
          rows.length
            ? rows.map((p, i) => `
              <div class="top-player">
                <div class="rank-badge ${i === 0 ? "rank-1" : ""}">${i + 1}</div>
                <div>
                  <div class="player-name">${p.nama}</div>
                  <div class="player-team">${p.tim}</div>
                </div>
                <div class="goal-count">${p.gol}<span class="goal-label">GOL</span></div>
              </div>
            `).join("")
            : `<div class="empty">Belum ada pencetak gol.</div>`
        }
      </article>
    `;
  });

  container.innerHTML = html;
}


/* =========================
   BAGAN DINAMIS
   Sumber: Sheet BAGAN
========================= */

async function loadBagan() {
  try {
    const res = await fetch(API_URL + "?sheet=BAGAN&t=" + Date.now());
    const json = await res.json();

    if (!json.success) throw new Error(json.message || "API Bagan gagal");

    allBagan = json.data || [];
    setupBaganFilters(allBagan);
    renderFilteredBagan();
  } catch (err) {
    console.error(err);
    const container = document.getElementById("bracketContainer");
    if (container) {
      container.innerHTML = `<div class="empty">Gagal membaca data bagan.</div>`;
    }
  }
}

function setupBaganFilters(data) {
  const jenisFilter = document.getElementById("bracketJenisFilter");
  const kategoriFilter = document.getElementById("bracketKategoriFilter");

  if (!jenisFilter || !kategoriFilter) return;

  const currentJenis = jenisFilter.value;
  const currentKategori = kategoriFilter.value;

  const jenisList = [...new Set(data.map(item => String(item.jenis || "").trim()).filter(Boolean))].sort();
  const kategoriList = [...new Set(data.map(item => String(item.kategori || "").trim()).filter(Boolean))].sort();

  jenisFilter.innerHTML = `<option value="">Semua Jenis</option>` + jenisList.map(jenis => `
    <option value="${jenis}">${jenis}</option>
  `).join("");

  kategoriFilter.innerHTML = `<option value="">Semua Kategori</option>` + kategoriList.map(kategori => `
    <option value="${kategori}">${kategori}</option>
  `).join("");

  jenisFilter.value = jenisList.includes(currentJenis) ? currentJenis : "";
  kategoriFilter.value = kategoriList.includes(currentKategori) ? currentKategori : "";
}

function renderFilteredBagan() {
  const jenisFilter = document.getElementById("bracketJenisFilter");
  const kategoriFilter = document.getElementById("bracketKategoriFilter");

  const jenis = jenisFilter ? jenisFilter.value.toUpperCase() : "";
  const kategori = kategoriFilter ? kategoriFilter.value.toUpperCase() : "";

  let data = allBagan;

  if (jenis) {
    data = data.filter(item => String(item.jenis || "").toUpperCase() === jenis);
  }

  if (kategori) {
    data = data.filter(item => String(item.kategori || "").toUpperCase() === kategori);
  }

  renderBagan(data);
}

function getBabakOrder(babak) {
  const text = String(babak || "").toUpperCase();

  if (text.includes("16")) return 1;
  if (text.includes("8") || text.includes("BESAR")) return 2;
  if (text.includes("SEMI")) return 3;
  if (text.includes("FINAL")) return 4;

  return 99;
}

function renderBagan(data) {
  const container = document.getElementById("bracketContainer");
  if (!container) return;

  if (!data.length) {
    container.innerHTML = `<div class="empty">Bagan pertandingan belum tersedia.</div>`;
    return;
  }

  const grouped = {};

  data.forEach(item => {
    const groupName = `${item.jenis || "JENIS"} ${item.kategori || "KATEGORI"}`;
    if (!grouped[groupName]) grouped[groupName] = {};
    if (!grouped[groupName][item.babak]) grouped[groupName][item.babak] = [];
    grouped[groupName][item.babak].push(item);
  });

  let html = "";

  Object.keys(grouped).sort().forEach(groupName => {
    html += `<h3 class="bracket-group-title">${groupName}</h3>`;
    html += `<div class="bracket-wrap">`;

    Object.keys(grouped[groupName])
      .sort((a, b) => getBabakOrder(a) - getBabakOrder(b))
      .forEach(babak => {
        const matches = grouped[groupName][babak];

        html += `
          <div class="bracket-round">
            <h3>${babak}</h3>

            ${matches.map(match => `
              <div class="bracket-match">
                <div class="bracket-match-code">${match.match || "-"}</div>

                <div class="bracket-team">
                  <span>${match.home || "-"}</span>
                  <strong>${match.scoreHome || "-"}</strong>
                </div>

                <div class="bracket-team">
                  <span>${match.away || "-"}</span>
                  <strong>${match.scoreAway || "-"}</strong>
                </div>

                <div class="bracket-status">${match.status || "MENDATANG"}</div>
              </div>
            `).join("")}
          </div>
        `;
      });

    html += `</div>`;
  });

  container.innerHTML = html;
}


loadMatches();
setInterval(loadMatches, 10000);
