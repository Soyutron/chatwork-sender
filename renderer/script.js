/**
 * ================================================
 *  Chatwork 一斉送信ツール - renderer/script.js（安定版）
 * ================================================
 */

const roomsDiv = document.getElementById("rooms");
const sendBtn = document.getElementById("sendBtn");
const openConfigBtn = document.getElementById("openConfig");
const status = document.getElementById("status");
const progressBar = document.getElementById("progressBar");
const progressText = document.getElementById("progressText");
const logArea = document.getElementById("logArea");
const groupSetSelect = document.getElementById("groupSetSelect");
const newGroupBtn = document.getElementById("newGroupBtn");
const deleteGroupBtn = document.getElementById("deleteGroupBtn");

let selectedFilePath = null;
let allRooms = [];
let groupSets = [];
let currentGroupSet = null;

// ------------------------------------------------------------
// 📡 ルーム一覧の読み込み
// ------------------------------------------------------------
async function loadRooms(selectedIds = []) {
  allRooms = await window.chatwork.getRooms();
  if (!allRooms.length) {
    roomsDiv.innerHTML = `<p style="color:red;">ルームが取得できません。設定を確認してください。</p>`;
    return;
  }
  renderRooms(selectedIds);
}

// ------------------------------------------------------------
// 🧩 お気に入りグループセットの読み込み
// ------------------------------------------------------------
async function loadGroupSets() {
  groupSets = await window.chatwork.getGroupSets();

  if (!groupSets.length) {
    groupSetSelect.innerHTML = `<option value="">（登録なし）</option>`;
    currentGroupSet = null;
  } else {
    // ✅ デフォルトで何も選択しないようにする
    groupSetSelect.innerHTML =
      `<option value="">（グループ未選択）</option>` +
      groupSets.map((g) => `<option value="${g.name}">${g.name}</option>`).join("");
    groupSetSelect.value = "";
    currentGroupSet = null;
  }

  updateCurrentSetLabel();
}
// ------------------------------------------------------------
// 🧠 グループセット選択時の挙動
// ------------------------------------------------------------
groupSetSelect.addEventListener("change", () => {
  currentGroupSet = groupSetSelect.value;
  const selected = groupSets.find((g) => g.name === currentGroupSet);
  renderRooms(selected ? selected.roomIds : []);
  updateCurrentSetLabel();
});

// ------------------------------------------------------------
// 🏷️ 現在のセット名表示
// ------------------------------------------------------------
function updateCurrentSetLabel() {
  let label = document.getElementById("currentSetLabel");
  if (!label) {
    label = document.createElement("div");
    label.id = "currentSetLabel";
    label.style.margin = "6px 0 10px 0";
    label.style.fontWeight = "bold";
    label.style.color = "#0078d7";
    groupSetSelect.parentElement.appendChild(label);
  }

  label.textContent = currentGroupSet
    ? `🟢 現在のセット：${currentGroupSet}`
    : "⚪ 現在：グループ未選択";
}

// ------------------------------------------------------------
// ✅ ルームリスト描画
// ------------------------------------------------------------
function renderRooms(selectedIds = []) {
  roomsDiv.innerHTML = allRooms
    .map(
      (r) => `
      <label>
        <input type="checkbox" value="${r.room_id}" ${
        selectedIds.includes(r.room_id) ? "checked" : ""
      } />
        ${r.name}
      </label><br>`
    )
    .join("");
}

// ------------------------------------------------------------
// ➕ 新規グループセット保存（安定動作版）
// ------------------------------------------------------------
newGroupBtn.addEventListener("click", async () => {
  const name = await showInputModal("新しいグループセット名を入力してください：");
  if (!name) return;

  const roomIds = Array.from(document.querySelectorAll("#rooms input:checked")).map((cb) =>
    parseInt(cb.value)
  );
  if (!roomIds.length) return alert("最低1つのルームを選択してください。");

  await window.chatwork.saveGroupSet({ name, roomIds });
  await loadGroupSets();
  groupSetSelect.value = name;
  currentGroupSet = name;
  updateCurrentSetLabel();
  alert(`✅ 「${name}」を保存しました。`);
});

/**
 * ================================================
 * Chatwork 一斉送信ツール - renderer/script.js（再安定版）
 * ================================================
 */

function showInputModal(message) {
  return new Promise((resolve) => {
    // 既存モーダルがあれば再利用
    let overlay = document.getElementById("customModalOverlay");
    let input, okBtn, cancelBtn, msgElem;

    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "customModalOverlay";
      Object.assign(overlay.style, {
        position: "fixed",
        top: "0",
        left: "0",
        width: "100%",
        height: "100%",
        background: "rgba(0,0,0,0.3)",
        display: "none",
        justifyContent: "center",
        alignItems: "center",
        zIndex: "9999",
      });

      const modal = document.createElement("div");
      Object.assign(modal.style, {
        background: "#fff",
        padding: "20px",
        borderRadius: "8px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
        textAlign: "center",
        width: "300px",
      });

      msgElem = document.createElement("p");
      msgElem.style.marginBottom = "10px";
      modal.appendChild(msgElem);

      input = document.createElement("input");
      input.id = "modalInput";
      Object.assign(input.style, {
        width: "90%",
        padding: "6px",
        border: "1px solid #ccc",
        borderRadius: "4px",
      });
      modal.appendChild(input);

      const btnArea = document.createElement("div");
      btnArea.style.marginTop = "15px";

      okBtn = document.createElement("button");
      okBtn.textContent = "保存";
      okBtn.style.marginRight = "10px";
      cancelBtn = document.createElement("button");
      cancelBtn.textContent = "キャンセル";
      cancelBtn.style.background = "#888";

      btnArea.appendChild(okBtn);
      btnArea.appendChild(cancelBtn);
      modal.appendChild(btnArea);

      overlay.appendChild(modal);
      document.body.appendChild(overlay);
    } else {
      // 既存要素の参照を再取得
      msgElem = overlay.querySelector("p");
      input = overlay.querySelector("#modalInput");
      okBtn = overlay.querySelector("button:nth-of-type(1)");
      cancelBtn = overlay.querySelector("button:nth-of-type(2)");
    }

    // 初期化
    msgElem.textContent = message;
    input.value = "";
    overlay.style.display = "flex";

    // IME/キーボード入力が確実に動作
    setTimeout(() => input.focus(), 50);

    const cleanup = (value) => {
      overlay.style.display = "none"; // 削除ではなく非表示！
      resolve(value);
    };

    const handleKey = (e) => {
      if (e.key === "Enter") cleanup(input.value.trim() || null);
      if (e.key === "Escape") cleanup(null);
    };

    okBtn.onclick = () => cleanup(input.value.trim() || null);
    cancelBtn.onclick = () => cleanup(null);
    input.onkeydown = handleKey;
  });
}



// ------------------------------------------------------------
// 🗑️ グループセット削除
// ------------------------------------------------------------
deleteGroupBtn.addEventListener("click", async () => {
  const name = groupSetSelect.value;
  if (!name) return alert("削除するグループセットを選択してください。");

  if (confirm(`「${name}」を削除しますか？`)) {
    await window.chatwork.deleteGroupSet(name);
    await loadGroupSets();
    alert("🗑️ 削除しました。");
  }
});

// ------------------------------------------------------------
// 📤 進捗・ログ更新イベント
// ------------------------------------------------------------
window.chatwork.onUploadProgress(({ progress, log }) => {
  progressBar.value = progress;
  progressText.textContent = `${progress}%`;
  const entry = document.createElement("div");
  entry.textContent = log;
  logArea.appendChild(entry);
  logArea.scrollTop = logArea.scrollHeight;
});

// ------------------------------------------------------------
// 📂 ファイル選択
// ------------------------------------------------------------
document.getElementById("selectFileBtn").addEventListener("click", async () => {
  const filePath = await window.chatwork.selectFile();
  const fileNameLabel = document.getElementById("fileName");
  if (filePath) {
    selectedFilePath = filePath;
    fileNameLabel.textContent = `✅ ${filePath}`;
  } else {
    selectedFilePath = null;
    fileNameLabel.textContent = "❌ ファイル未選択";
  }
});

// ------------------------------------------------------------
// 📤 一斉送信処理（送信先確認付き）
// ------------------------------------------------------------
sendBtn.addEventListener("click", async () => {
  const message = document.getElementById("message").value.trim();
  const checkedRooms = Array.from(document.querySelectorAll("#rooms input:checked"));
  if (!checkedRooms.length) return alert("グループを選択してください。");

  const roomNames = checkedRooms
    .map((cb) => allRooms.find((r) => r.room_id == cb.value)?.name)
    .join("\n");

  const confirmSend = confirm(`以下の${checkedRooms.length}件に送信します:\n\n${roomNames}`);
  if (!confirmSend) return;

  const roomIds = checkedRooms.map((cb) => cb.value);
  status.textContent = `送信中... (${roomIds.length} 件)`;
  await window.chatwork.sendMessage({ roomIds, message, filePath: selectedFilePath });
  status.textContent = "✅ 送信完了！";
});

// ------------------------------------------------------------
// ⚙️ 設定ウィンドウを開く
// ------------------------------------------------------------
openConfigBtn.addEventListener("click", () => {
  window.chatwork.openConfig();
});

// ------------------------------------------------------------
// 🔄 設定保存後にルーム再読込
// ------------------------------------------------------------
window.chatwork.notifyConfigSaved(() => {
  status.textContent = "🔄 設定が保存されました。ルームを更新します...";
  loadRooms();
});

// ------------------------------------------------------------
// ✅ 全選択／全解除
// ------------------------------------------------------------
document.getElementById("selectAllBtn").addEventListener("click", () => {
  document.querySelectorAll("#rooms input[type=checkbox]").forEach((cb) => (cb.checked = true));
});

document.getElementById("clearAllBtn").addEventListener("click", () => {
  document.querySelectorAll("#rooms input[type=checkbox]").forEach((cb) => (cb.checked = false));
});

// ------------------------------------------------------------
// 📜 過去ログの表示
// ------------------------------------------------------------
document.getElementById("showLogsBtn").addEventListener("click", async () => {
  const area = document.getElementById("pastLogs");
  const logs = await window.chatwork.getLogs();
  area.textContent = logs || "まだログがありません。";
  area.style.display = "block";
});

// ------------------------------------------------------------
// 🚀 初期化処理
// ------------------------------------------------------------
window.addEventListener("DOMContentLoaded", async () => {
  await loadRooms();
  await loadGroupSets();
});
