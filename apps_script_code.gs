/*
GOOGLE APPS SCRIPT - V10
Fitur:
- Membaca Sheet MATCH
- Membaca Sheet DAFTAR TIM
- Membaca Sheet BAGAN
- Kolom PEKAN untuk slider Live Score
*/

function doGet(e) {
  var sheetName = (e.parameter.sheet || "MATCH").toUpperCase();


  if (sheetName === "MATCH") {
    return jsonOutput({
      success: true,
      sheet: "MATCH",
      data: getMatchData()
    });
  }

  if (sheetName === "DAFTAR_TIM") {
    return jsonOutput({
      success: true,
      sheet: "DAFTAR TIM",
      data: getTeamData()
    });
  }

  if (sheetName === "BAGAN") {
    return jsonOutput({
      success: true,
      sheet: "BAGAN",
      data: getBaganData()
    });
  }


  return jsonOutput({
    success: false,
    message: "Sheet belum tersedia: " + sheetName
  });
}

    if (sheetName === "GAMBAR") {
    return jsonOutput({
      success: true,
      sheet: "GAMBAR",
      data: getImageData()
    });
  }

function getMatchData() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName("MATCH");
  if (!sh) throw new Error("Sheet MATCH tidak ditemukan");

  var logoMap = getTeamLogoMap();
  var values = sh.getDataRange().getDisplayValues();

  var startRow = 4;
  var data = [];

  for (var i = startRow - 1; i < values.length; i++) {
    var r = values[i];

    if (!r[0] && !r[4] && !r[7]) continue;

    var home = cleanText(r[4]);
    var away = cleanText(r[7]);

    data.push({
      match: r[0],
      kickoff: r[1],
      kategori: r[2],
      grup: getGroup(r[2]),
      pekan: r[3],

      home: home,
      scoreHome: r[5],
      scoreAway: r[6],
      away: away,

      goalHome: r[8],
      goalAway: r[9],
      yellowHome: r[10],
      yellowAway: r[11],
      redHome: r[12],
      redAway: r[13],
      status: r[14],

      logoHome: logoMap[normalizeKey(home)] || "",
      logoAway: logoMap[normalizeKey(away)] || ""
    });
  }

  return data;
}

function getTeamData() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName("DAFTAR TIM");
  if (!sh) throw new Error("Sheet DAFTAR TIM tidak ditemukan");

  var values = sh.getDataRange().getDisplayValues();
  var data = [];

  for (var i = 1; i < values.length; i++) {
    var r = values[i];
    if (!r[0]) continue;

    data.push({
      sekolah: cleanText(r[0]),
      kategori: r[1],
      grup: r[2],
      logo: cleanText(r[3])
    });
  }

  return data;
}

function getBaganData() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName("BAGAN");
  if (!sh) throw new Error("Sheet BAGAN tidak ditemukan");

  var values = sh.getDataRange().getDisplayValues();
  var data = [];

  for (var i = 1; i < values.length; i++) {
    var r = values[i];
    if (!r[0] && !r[3]) continue;

    data.push({
      jenis: r[0],
      kategori: r[1],
      babak: r[2],
      match: r[3],
      home: r[4],
      scoreHome: r[5],
      scoreAway: r[6],
      away: r[7],
      winner: r[8],
      status: r[9]
    });
  }

  return data;
}

function getTeamLogoMap() {
  var teams = getTeamData();
  var map = {};

  teams.forEach(function(team) {
    if (!team.sekolah) return;
    map[normalizeKey(team.sekolah)] = team.logo || "";
  });

  return map;
}

function cleanText(value) {
  return String(value || "").trim();
}

function normalizeKey(value) {
  return cleanText(value)
    .toUpperCase()
    .replace(/\s+/g, " ")
    .replace(/[^\w\s]/g, "");
}

function getGroup(text) {
  text = String(text || "").toUpperCase();
  var match = text.match(/GRUP\s*([A-Z])/);
  return match ? match[1] : "";
}

function jsonOutput(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* =========================
   GAMBAR (BAGAN, DLL)
========================= */

const ADMIN_PASSWORD = "12345";
const IMAGE_FOLDER_ID = "1yhI4Ai4t_17Pm5JfYauIegc3cZLaGWc6";

function doPost(e) {
  try {
    var req = JSON.parse(e.postData.contents);

    if (req.password !== ADMIN_PASSWORD) {
      return jsonOutput({ success: false, message: "Password salah" });
    }

    var url = saveImage(req.key, req.filename, req.mimeType, req.data);
    return jsonOutput({ success: true, url: url });
  } catch (err) {
    return jsonOutput({ success: false, message: String(err) });
  }
}

function getImageSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName("GAMBAR");
  if (!sh) {
    sh = ss.insertSheet("GAMBAR");
    sh.appendRow(["KEY", "FILE_ID", "URL", "UPDATED"]);
  }
  return sh;
}

function getImageData() {
  var sh = getImageSheet();
  var values = sh.getDataRange().getDisplayValues();
  var data = [];

  for (var i = 1; i < values.length; i++) {
    var r = values[i];
    if (!r[0]) continue;
    data.push({
      key: cleanText(r[0]),
      url: cleanText(r[2])
    });
  }

  return data;
}

function saveImage(key, filename, mimeType, base64Data) {
  if (!key) throw new Error("Key gambar kosong");
  if (!base64Data) throw new Error("File gambar kosong");

  var folder = DriveApp.getFolderById(IMAGE_FOLDER_ID);
  var bytes = Utilities.base64Decode(base64Data);
  var blob = Utilities.newBlob(bytes, mimeType || "image/jpeg", filename || key + ".jpg");
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  var fileId = file.getId();
  var url = "https://lh3.googleusercontent.com/d/" + fileId;
  var now = Utilities.formatDate(new Date(), "Asia/Jakarta", "dd/MM/yyyy HH:mm");

  var sh = getImageSheet();
  var values = sh.getDataRange().getDisplayValues();
  var rowIndex = -1;

  for (var i = 1; i < values.length; i++) {
    if (cleanText(values[i][0]) === key) {
      rowIndex = i + 1;
      break;
    }
  }

  if (rowIndex === -1) {
    sh.appendRow([key, fileId, url, now]);
  } else {
    var oldId = cleanText(sh.getRange(rowIndex, 2).getValue());
    sh.getRange(rowIndex, 2, 1, 3).setValues([[fileId, url, now]]);

    if (oldId) {
      try {
        DriveApp.getFileById(oldId).setTrashed(true);
      } catch (err) {
        // file lama tidak ditemukan, abaikan
      }
    }
  }

  return url;
}