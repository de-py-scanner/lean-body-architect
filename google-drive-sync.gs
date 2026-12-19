// ============================================================================
// Lean Body Architect - Google Drive & Google Sheets Auto-Sync (Code.gs)
// ============================================================================
// Speichert bei jedem Sync:
// 1. Die komplette JSON-Backup-Datei `lean_body_architect_sync.json` in Google Drive
// 2. Falls das Skript aus Google Sheets (Erweiterungen -> Apps Script) erstellt wurde,
//    füllt es automatisch das Tabellenblatt mit allen Tages-Logs & Makros.
// ============================================================================

const FILE_NAME = 'lean_body_architect_sync.json';

function doGet() {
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
  const content = e.postData.contents;
  const files = DriveApp.getFilesByName(FILE_NAME);
  if (files.hasNext()) {
    files.next().setContent(content);
  } else {
    DriveApp.createFile(FILE_NAME, content, MimeType.PLAIN_TEXT);
  }

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (ss) {
      const payload = JSON.parse(content);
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
    // Standalone Apps Script without bound spreadsheet
  }

  return ContentService.createTextOutput(
    JSON.stringify({ status: 'ok', updatedAt: new Date().toISOString() })
  ).setMimeType(ContentService.MimeType.JSON);
}

function testDoPost() {
  const mockEvent = {
    postData: {
      contents: JSON.stringify({ data: { dailyLogs: {} } })
    }
  };
  Logger.log(doPost(mockEvent).getContent());
}
