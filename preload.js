const { contextBridge, ipcRenderer } = require("electron");

/**
 * preload.js は「メインプロセス（main.js）」と「レンダラ（index.html / script.js）」の間の橋渡し。
 * contextBridge.exposeInMainWorld() により、
 * window.chatwork オブジェクトをブラウザ側（renderer）で利用可能にする。
 */
contextBridge.exposeInMainWorld("chatwork", {
  // 設定ウィンドウを開く
  openConfig: () => ipcRenderer.send("openConfigWindow"),

  // 設定ファイルの読み書き
  getConfig: () => ipcRenderer.invoke("getConfig"),
  saveConfig: (data) => ipcRenderer.invoke("saveConfig", data),

  // Chatworkルームの取得
  getRooms: () => ipcRenderer.invoke("getRooms"),

  // メッセージ・ファイル送信
  sendMessage: (data) => ipcRenderer.invoke("sendMessage", data),

  // 設定が保存されたときの通知
  notifyConfigSaved: (callback) => ipcRenderer.on("configSaved", callback),

  // ファイル選択ダイアログ
  selectFile: () => ipcRenderer.invoke("selectFile"),

  // 進捗ログ更新イベント
  onUploadProgress: (callback) =>
    ipcRenderer.on("uploadProgress", (_, data) => callback(data)),

  // 過去の送信ログ取得
  getLogs: () => ipcRenderer.invoke("getLogs"),

  // ==================================================
  // 🧩 お気に入りグループ（customGroups）関連
  // ==================================================
  // 全グループセット取得
  getGroupSets: () => ipcRenderer.invoke("getGroupSets"),

  // 新規／更新保存
  saveGroupSet: (group) => ipcRenderer.invoke("saveGroupSet", group),

  // 削除
  deleteGroupSet: (name) => ipcRenderer.invoke("deleteGroupSet", name),

});
