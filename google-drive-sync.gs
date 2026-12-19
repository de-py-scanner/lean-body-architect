// Lean Body Architect - Google Drive & Google Sheets Auto-Sync (Code.gs)
// 1. Google Sheet öffnen -> Erweiterungen -> Apps Script
// 2. Code einfügen & speichern (Strg+S)
// 3. Optional: SYNC_SECRET setzen und in der App unter Settings & Sync identisch eintragen
// 4. Funktion "testDoPost" einmal ausführen & Berechtigungen zulassen
// 5. Bereitstellen -> Neue Bereitstellung -> Web-App (Ausführen als: Ich, Zugriff: Jeder)
// 6. Web-App-URL (/exec) in Lean Body Architect -> Settings & Sync eintragen

const FILE_NAME = 'lean_body_architect_sync.json';
const SYNC_SECRET = '';

function doGet(e) {
  if (SYNC_SECRET) {
    const token = e && e.parameter ? e.parameter.token : '';
    if (token !== SYNC_SECRET) {
      return ContentService.createTextOutput(JSON.stringify({ error: 'Unauthorized' }))
        .setMimeType(ContentService.MimeType.JSON);
    }
  }

  const files = DriveApp.getFilesByName(FILE_NAME);
  if (!files.hasNext()) {
    return ContentService.createTextOutput(JSON.stringify({ data: { dailyLogs: {} } }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  const content = files.next().getBlob().getDataAsString();
  return ContentService.createTextOutput(content)
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const rawContent = e && e.postData ? e.postData.contents : '{}';
  let payload;
  try {
    payload = JSON.parse(rawContent);
  } catch (parseErr) {
    return ContentService.createTextOutput(JSON.stringify({ error: 'Invalid JSON' }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  if (SYNC_SECRET) {
    const secret = payload && payload.secret ? payload.secret : '';
    if (secret !== SYNC_SECRET) {
      return ContentService.createTextOutput(JSON.stringify({ error: 'Unauthorized' }))
        .setMimeType(ContentService.MimeType.JSON);
    }
  }

  let content = rawContent;
  if (payload && Object.prototype.hasOwnProperty.call(payload, 'secret')) {
    const copy = Object.assign({}, payload);
    delete copy.secret;
    content = JSON.stringify(copy);
  }

  const files = DriveApp.getFilesByName(FILE_NAME);
  if (files.hasNext()) {
    files.next().setContent(content);
  } else {
    DriveApp.createFile(FILE_NAME, content, MimeType.PLAIN_TEXT);
  }

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (ss) {
      const dailyLogs = (payload.data && payload.data.dailyLogs) || {};
      const sheet = ss.getSheets()[0];
      sheet.clearContents();

      const rows = [
        ['Date', 'Day Type', 'Steps', 'Meal', 'Food', 'Grams / Servings', 'kcal', 'Protein (g)', 'Carbs (g)', 'Fat (g)']
      ];

      Object.keys(dailyLogs).sort().forEach(function (dateKey) {
        const log = dailyLogs[dateKey];
        const dayType = log.isTrainingDay ? 'Trainingstag' : 'Restday';
        const meals = log.meals || [];
        if (meals.length === 0) {
          rows.push([dateKey, dayType, log.steps || 0, '', '', '', 0, 0, 0, 0]);
        } else {
          meals.forEach(function (m) {
            rows.push([
              dateKey,
              dayType,
              log.steps || 0,
              m.mealSlot || 'Snack',
              m.name,
              m.amountLabel || m.grams || 0,
              Math.round(m.kcal || 0),
              Number((m.protein || 0).toFixed(1)),
              Number((m.carbs || 0).toFixed(1)),
              Number((m.fat || 0).toFixed(1))
            ]);
          });
        }
      });

      sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
    }
  } catch (err) {
    // Standalone Apps Script ohne Tabelle
  }

  return ContentService.createTextOutput(
    JSON.stringify({ status: 'ok', updatedAt: new Date().toISOString() })
  ).setMimeType(ContentService.MimeType.JSON);
}

function testDoPost() {
  const mockEvent = {
    postData: {
      contents: JSON.stringify({
        secret: SYNC_SECRET,
        data: { dailyLogs: {} }
      })
    }
  };
  Logger.log(doPost(mockEvent).getContent());
}
