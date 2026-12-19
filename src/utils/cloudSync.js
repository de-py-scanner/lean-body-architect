/**
 * Cloud Sync & Auto-Backup Utility for Lean Body Architect
 * 1:1 architecture adopted from Dog Crap Workout Tracker:
 * - Google Drive / Google Sheets 2-Way Auto-Sync (via Google Apps Script Web App URL)
 * - GitHub Gist 2-Way Sync
 * - Android/Device Web Share Backup
 * - Magic Sync URL for 1-click Smartphone Pairing
 */

import { loadData, saveData } from './storage';
import { getLocalDateKey } from './dateUtils';

const SYNC_CONFIG_KEY = 'lba_cloud_sync_config';

const DEFAULT_SYNC_CONFIG = {
  enabled: true,
  provider: 'gdrive_webhook', // 'gdrive_webhook' | 'github_gist' | 'local_auto_backup'
  gdriveWebhookUrl: '',
  githubToken: '',
  githubGistId: '',
  lastSyncedAt: null,
  lastSyncStatus: null,
};

export const loadSyncConfig = () => {
  try {
    const raw = localStorage.getItem(SYNC_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_SYNC_CONFIG };
    return { ...DEFAULT_SYNC_CONFIG, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SYNC_CONFIG };
  }
};

export const saveSyncConfig = (updates) => {
  const current = loadSyncConfig();
  const next = { ...current, ...updates };
  localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(next));
  return next;
};

export const initSyncFromUrlParams = () => {
  try {
    if (typeof window === 'undefined' || !window.location?.search) return null;
    const params = new URLSearchParams(window.location.search);
    const gdriveUrl = params.get('gdrive');
    if (gdriveUrl && gdriveUrl.startsWith('https://script.google.com/')) {
      const updated = saveSyncConfig({
        enabled: true,
        provider: 'gdrive_webhook',
        gdriveWebhookUrl: gdriveUrl.trim(),
      });
      const cleanUrl = window.location.origin + window.location.pathname;
      window.history?.replaceState({}, document.title, cleanUrl);
      return updated;
    }
  } catch {
    // Ignore URL errors
  }
  return null;
};

export const buildMagicSyncUrl = () => {
  const config = loadSyncConfig();
  if (!config.gdriveWebhookUrl) return '';
  const baseUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : '';
  return `${baseUrl}?gdrive=${encodeURIComponent(config.gdriveWebhookUrl.trim())}`;
};

export const buildSyncPayload = () => ({
  version: '1.0.0',
  updatedAt: new Date().toISOString(),
  data: loadData(),
});

export const mergeRemotePayload = (remotePayload) => {
  if (!remotePayload || !remotePayload.data) {
    return { mergedDays: 0, totalDays: Object.keys(loadData().dailyLogs || {}).length };
  }

  const localData = loadData();
  const remoteData = remotePayload.data;

  const mergedDailyLogs = { ...(localData.dailyLogs || {}) };
  let mergedDays = 0;

  Object.entries(remoteData.dailyLogs || {}).forEach(([dateKey, remoteLog]) => {
    const localLog = mergedDailyLogs[dateKey];
    if (!localLog) {
      mergedDailyLogs[dateKey] = remoteLog;
      mergedDays++;
    } else {
      const localMeals = localLog.meals || [];
      const remoteMeals = remoteLog.meals || [];
      const mealMap = new Map();
      localMeals.forEach((m) => mealMap.set(m.id, m));
      let added = false;
      remoteMeals.forEach((rm) => {
        if (!mealMap.has(rm.id)) {
          mealMap.set(rm.id, rm);
          added = true;
        }
      });
      if (added) {
        mergedDailyLogs[dateKey] = {
          ...localLog,
          meals: Array.from(mealMap.values()),
          steps: Math.max(localLog.steps || 0, remoteLog.steps || 0),
        };
        mergedDays++;
      }
    }
  });

  // Merge custom foods by id
  const foodMap = new Map();
  (localData.customFoods || []).forEach((f) => foodMap.set(f.id, f));
  (remoteData.customFoods || []).forEach((f) => {
    if (!foodMap.has(f.id)) foodMap.set(f.id, f);
  });

  // Merge recipes by id
  const recipeMap = new Map();
  (localData.recipes || []).forEach((r) => recipeMap.set(r.id, r));
  (remoteData.recipes || []).forEach((r) => {
    if (!recipeMap.has(r.id)) recipeMap.set(r.id, r);
  });

  // Merge Seca logs by id (ignore legacy dummy 'seca_initial')
  const secaMap = new Map();
  (localData.secaLogs || [])
    .filter((s) => s.id !== 'seca_initial')
    .forEach((s) => secaMap.set(s.id, s));
  (remoteData.secaLogs || [])
    .filter((s) => s.id !== 'seca_initial')
    .forEach((s) => {
      if (!secaMap.has(s.id)) secaMap.set(s.id, s);
    });

  saveData({
    ...localData,
    dailyLogs: mergedDailyLogs,
    customFoods: Array.from(foodMap.values()),
    recipes: Array.from(recipeMap.values()),
    secaLogs: Array.from(secaMap.values()).sort((a, b) => b.date.localeCompare(a.date)),
  });

  return {
    mergedDays,
    totalDays: Object.keys(mergedDailyLogs).length,
  };
};

const parseGoogleAppsScriptResponse = async (res) => {
  const text = await res.text();
  if (text.trim().startsWith('<')) {
    throw new Error(
      'Google Drive hat den Zugriff blockiert (Login-Seite). Bitte im Apps Script unter Bereitstellen → Zugriff auf "Jeder" stellen.'
    );
  }
  return JSON.parse(text);
};

const syncWithGoogleDriveWebhook = async (config) => {
  const url = config.gdriveWebhookUrl?.trim();
  if (!url) {
    throw new Error('Bitte zuerst deine Google Apps Script Web-App-URL in den Einstellungen eintragen.');
  }

  const separator = url.includes('?') ? '&' : '?';
  const getRes = await fetch(`${url}${separator}t=${Date.now()}`, {
    method: 'GET',
    redirect: 'follow',
  });
  if (!getRes.ok) {
    throw new Error(`Google Drive GET fehlgeschlagen (${getRes.status})`);
  }

  let mergedDays = 0;
  const remoteJson = await parseGoogleAppsScriptResponse(getRes);
  if (remoteJson && remoteJson.data) {
    mergedDays = mergeRemotePayload(remoteJson).mergedDays;
  }

  const payload = buildSyncPayload();
  const postRes = await fetch(url, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
  });
  if (!postRes.ok) {
    throw new Error(`Google Drive POST fehlgeschlagen (${postRes.status})`);
  }
  await parseGoogleAppsScriptResponse(postRes);

  return {
    provider: 'Google Drive',
    mergedDays,
    totalDays: Object.keys(payload.data.dailyLogs || {}).length,
  };
};

const syncWithGitHubGist = async (config) => {
  const token = config.githubToken?.trim();
  if (!token) {
    throw new Error('Bitte GitHub Personal Access Token (gist scope) in den Einstellungen angeben.');
  }

  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  let gistId = config.githubGistId?.trim();
  let mergedDays = 0;

  if (gistId) {
    const getRes = await fetch(`https://api.github.com/gists/${gistId}`, { method: 'GET', headers });
    if (getRes.ok) {
      const gistData = await getRes.json();
      const content = gistData.files?.['lean_body_architect_sync.json']?.content;
      if (content) {
        mergedDays = mergeRemotePayload(JSON.parse(content)).mergedDays;
      }
    }
  }

  const payload = buildSyncPayload();
  const body = JSON.stringify({
    description: 'Lean Body Architect - Nutrition & Recomposition Cloud Sync',
    public: false,
    files: {
      'lean_body_architect_sync.json': {
        content: JSON.stringify(payload, null, 2),
      },
    },
  });

  const endpoint = gistId
    ? `https://api.github.com/gists/${gistId}`
    : 'https://api.github.com/gists';
  const pushRes = await fetch(endpoint, { method: gistId ? 'PATCH' : 'POST', headers, body });
  if (!pushRes.ok) {
    throw new Error(`GitHub Gist Sync fehlgeschlagen (${pushRes.status})`);
  }
  const saved = await pushRes.json();
  if (!gistId && saved.id) saveSyncConfig({ githubGistId: saved.id });

  return {
    provider: 'GitHub Gist',
    mergedDays,
    totalDays: Object.keys(payload.data.dailyLogs || {}).length,
  };
};

const triggerDeviceAutoBackup = async () => {
  const payload = buildSyncPayload();
  const jsonString = JSON.stringify(payload.data, null, 2);
  const dateStr = getLocalDateKey();
  const fileName = `lean_body_architect_${dateStr}.json`;

  if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare) {
    try {
      const file = new File([jsonString], fileName, { type: 'application/json' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ title: 'Lean Body Architect Backup', files: [file] });
        return {
          provider: 'Device Share (Google Drive App)',
          mergedDays: 0,
          totalDays: Object.keys(payload.data.dailyLogs || {}).length,
        };
      }
    } catch {
      // fallback to download
    }
  }

  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return {
    provider: 'Lokaler Auto-Download',
    mergedDays: 0,
    totalDays: Object.keys(payload.data.dailyLogs || {}).length,
  };
};

export const performCloudSync = async () => {
  const config = loadSyncConfig();
  try {
    let result;
    if (config.provider === 'gdrive_webhook') {
      result = await syncWithGoogleDriveWebhook(config);
    } else if (config.provider === 'github_gist') {
      result = await syncWithGitHubGist(config);
    } else {
      result = await triggerDeviceAutoBackup();
    }

    const now = new Date().toISOString();
    saveSyncConfig({
      lastSyncedAt: now,
      lastSyncStatus: `✅ Synchronisiert via ${result.provider} (${result.totalDays} Tage)`,
    });
    return { success: true, ...result, syncedAt: now };
  } catch (error) {
    const message = error.message || 'Cloud Sync fehlgeschlagen';
    saveSyncConfig({ lastSyncStatus: `❌ ${message}` });
    return { success: false, error: message };
  }
};

export const GOOGLE_APPS_SCRIPT_TEMPLATE = `// Lean Body Architect - Google Drive & Google Sheets Auto-Sync (Code.gs)
// 1. Google Sheet öffnen -> Erweiterungen -> Apps Script
// 2. Code einfügen & speichern (Strg+S)
// 3. Funktion "testDoPost" einmal ausführen & Berechtigungen zulassen
// 4. Bereitstellen -> Neue Bereitstellung -> Web-App (Ausführen als: Ich, Zugriff: Jeder)
// 5. Web-App-URL (/exec) in Lean Body Architect -> Settings & Sync eintragen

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
    // Standalone Apps Script ohne Tabelle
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
}`;
