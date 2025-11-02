/**
 * ===========================================================
 *  Chatwork Sender - Electron Main Process
 *  機能: 設定管理 / ルーム取得 / メッセージ・ファイル送信 / ログ管理 / お気に入りグループ管理
 * ===========================================================
 */

const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const path = require("path");
const fs = require("fs");
const axios = require("axios");
const FormData = require("form-data");

// -----------------------------------------------------------
// グローバル変数
// -----------------------------------------------------------
let mainWindow;
let configWin = null;

// -----------------------------------------------------------
// パス設定
// -----------------------------------------------------------
const configPath = path.join(app.getPath("userData"), "config.json");
const logPath = path.join(app.getPath("userData"), "send_history.log");

// -----------------------------------------------------------
// ユーティリティ関数
// -----------------------------------------------------------
function readConfig() {
  if (fs.existsSync(configPath)) {
    return JSON.parse(fs.readFileSync(configPath, "utf8"));
  }
  return {};
}

function writeConfig(data) {
  fs.writeFileSync(configPath, JSON.stringify(data, null, 2));
}

function appendLog(text) {
  const timestamp = new Date().toLocaleString();
  fs.appendFileSync(logPath, `[${timestamp}] ${text}\n`, { encoding: "utf8" });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// -----------------------------------------------------------
// メインウィンドウ生成
// -----------------------------------------------------------
function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 800,
    height: 700,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      sandbox: false,
    },
  });

  mainWindow.loadFile("renderer/index.html");
}

app.whenReady().then(createMainWindow);

// -----------------------------------------------------------
// 設定管理
// -----------------------------------------------------------
ipcMain.handle("getConfig", () => readConfig());

ipcMain.handle("saveConfig", async (_, data) => {
  writeConfig(data);
  console.log("💾 設定を保存:", data);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("configSaved");
  }
  return true;
});

// 設定ウィンドウ
ipcMain.on("openConfigWindow", () => {
  if (configWin && !configWin.isDestroyed()) return configWin.focus();

  configWin = new BrowserWindow({
    width: 400,
    height: 300,
    resizable: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
    },
  });

  configWin.loadFile("renderer/config.html");
});

// -----------------------------------------------------------
// Chatwork API - ルーム一覧取得
// -----------------------------------------------------------
ipcMain.handle("getRooms", async () => {
  const { token } = readConfig();
  if (!token) {
    console.warn("⚠️ Chatworkトークン未設定");
    return [];
  }

  try {
    const res = await axios.get("https://api.chatwork.com/v2/rooms", {
      headers: { "X-ChatWorkToken": token },
    });

    // ✅ group のみ返す
    const groups = res.data.filter((room) => room.type === "group");
    console.log(`✅ グループルーム取得成功 (${groups.length}件)`);
    return groups;

  } catch (err) {
    console.error("❌ ルーム取得失敗:", err.response?.data || err.message);
    return [];
  }
});

// -----------------------------------------------------------
// お気に入りグループ管理（customGroups）
// -----------------------------------------------------------

// 取得
ipcMain.handle("getGroupSets", () => {
  const cfg = readConfig();
  return cfg.customGroups || [];
});

// 保存（新規 or 上書き）
ipcMain.handle("saveGroupSet", (_, group) => {
  const cfg = readConfig();
  cfg.customGroups = cfg.customGroups || [];
  const existing = cfg.customGroups.find(g => g.name === group.name);

  if (existing) {
    existing.roomIds = group.roomIds;
  } else {
    cfg.customGroups.push(group);
  }

  writeConfig(cfg);
  console.log(`⭐ グループセット保存: ${group.name} (${group.roomIds.length}件)`);
  appendLog(`⭐ グループセット保存: ${group.name}`);
  return true;
});

// 削除
ipcMain.handle("deleteGroupSet", (_, name) => {
  const cfg = readConfig();
  cfg.customGroups = (cfg.customGroups || []).filter(g => g.name !== name);
  writeConfig(cfg);
  console.log(`🗑️ グループセット削除: ${name}`);
  appendLog(`🗑️ グループセット削除: ${name}`);
  return true;
});

// -----------------------------------------------------------
// ファイル選択ダイアログ
// -----------------------------------------------------------
ipcMain.handle("selectFile", async () => {
  const result = await dialog.showOpenDialog({
    title: "送信するファイルを選択",
    properties: ["openFile"],
  });
  if (result.canceled || !result.filePaths.length) return null;
  console.log("📂 ファイル選択:", result.filePaths[0]);
  return result.filePaths[0];
});

// -----------------------------------------------------------
// メッセージ / ファイル送信
// -----------------------------------------------------------
ipcMain.handle("sendMessage", async (_, { roomIds, message, filePath }) => {
  const { token } = readConfig();
  if (!token) throw new Error("Chatwork APIトークンが設定されていません。");

  for (const [index, roomId] of roomIds.entries()) {
    const progress = Math.round((index / roomIds.length) * 100);
    mainWindow.webContents.send("uploadProgress", { progress, log: `送信開始: Room ${roomId}` });

    try {
      // ファイル送信
      if (filePath) {
        const absPath = path.resolve(filePath);
        const form = new FormData();
        form.append("file", fs.createReadStream(absPath), path.basename(absPath));
        if (message?.trim()) form.append("message", message);

        const headers = { "X-ChatWorkToken": token, ...form.getHeaders() };
        const url = `https://api.chatwork.com/v2/rooms/${roomId}/files`;

        await axios.post(url, form, { headers, maxBodyLength: Infinity });
        appendLog(`✅ Room ${roomId}: ファイル送信成功`);
      } else {
        // メッセージ送信
        const url = `https://api.chatwork.com/v2/rooms/${roomId}/messages`;
        await axios.post(url, new URLSearchParams({ body: message }), {
          headers: { "X-ChatWorkToken": token },
        });
        appendLog(`✅ Room ${roomId}: メッセージ送信成功`);
      }

      mainWindow.webContents.send("uploadProgress", {
        progress: Math.round(((index + 1) / roomIds.length) * 100),
        log: `✅ Room ${roomId} に送信完了`,
      });

      if (index < roomIds.length - 1) await sleep(5000); // API制限対策

    } catch (err) {
      const errorText = err.response?.data || err.message;
      appendLog(`❌ Room ${roomId} 送信失敗: ${errorText}`);
      mainWindow.webContents.send("uploadProgress", {
        progress: Math.round(((index + 1) / roomIds.length) * 100),
        log: `❌ Room ${roomId} 送信失敗: ${err.message}`,
      });
    }
  }

  appendLog("🎯 全送信完了");
  mainWindow.webContents.send("uploadProgress", { progress: 100, log: "🎯 全送信完了！" });
  return true;
});

// -----------------------------------------------------------
// ログ閲覧
// -----------------------------------------------------------
ipcMain.handle("getLogs", () => {
  if (!fs.existsSync(logPath)) return "";
  return fs.readFileSync(logPath, "utf8");
});
