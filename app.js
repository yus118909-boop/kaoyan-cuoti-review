const DB_NAME = "kaoyan-cuoti-review";
const DB_VERSION = 1;
const STORE_NAME = "mistakes";

const icons = {
  download:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 3v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/></svg>',
  upload:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 21V10"/><path d="m7 14 5-5 5 5"/><path d="M5 4h14"/></svg>',
  play:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M8 5v14l11-7z"/></svg>',
  plus:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 5v14"/><path d="M5 12h14"/></svg>',
  reset:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v6h6"/></svg>',
  image:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 16 5-5 4 4 2-2 7 6"/><circle cx="9" cy="9" r="1.5"/></svg>',
  save:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M5 3h12l2 2v16H5z"/><path d="M8 3v6h8V3"/><path d="M8 21v-7h8v7"/></svg>',
  install:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/><path d="M12 6v7"/><path d="m9 10 3 3 3-3"/></svg>',
  shuffle:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M16 3h5v5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="m15 15 6 6"/><path d="m4 4 5 5"/></svg>'
};

const els = {};
let mistakes = [];
let formAttachments = [];
let reviewQueue = [];
let reviewIndex = 0;
let answerVisible = false;
let toastTimer = null;
let deferredInstallPrompt = null;

document.addEventListener("DOMContentLoaded", init);

async function init() {
  cacheElements();
  hydrateIcons();
  bindEvents();
  setupInstallPrompt();
  registerServiceWorker();
  setDefaultDates();
  await loadMistakes();
  renderAll();
  handleStartUrl();
}

function cacheElements() {
  const ids = [
    "totalCount",
    "installBtn",
    "dueCount",
    "weakCount",
    "reviewedCount",
    "adviceList",
    "subjectBars",
    "exportBtn",
    "importInput",
    "startDueBtn",
    "quickAddBtn",
    "newFromArchiveBtn",
    "searchInput",
    "subjectFilter",
    "reasonFilter",
    "statusFilter",
    "archiveMeta",
    "mistakeList",
    "mistakeForm",
    "editId",
    "subjectInput",
    "chapterInput",
    "typeInput",
    "reasonInput",
    "difficultyInput",
    "nextReviewInput",
    "tagsInput",
    "questionInput",
    "answerInput",
    "noteInput",
    "imageInput",
    "attachmentPreview",
    "resetFormBtn",
    "cancelEditBtn",
    "saveBtn",
    "reviewMode",
    "reviewSubject",
    "reviewCountInput",
    "drawReviewBtn",
    "reviewMeta",
    "reviewCard",
    "toast",
    "installDialog",
    "closeInstallDialog",
    "installHelp"
  ];

  ids.forEach((id) => {
    els[id] = document.getElementById(id);
  });
}

function hydrateIcons() {
  document.querySelectorAll("[data-icon]").forEach((node) => {
    node.innerHTML = icons[node.dataset.icon] || "";
  });
}

function iconHtml(name) {
  return `<span class="icon" data-icon="${name}" aria-hidden="true">${icons[name] || ""}</span>`;
}

function bindEvents() {
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => showView(tab.dataset.view));
  });

  els.quickAddBtn.addEventListener("click", () => {
    resetForm();
    showView("formView");
  });

  els.newFromArchiveBtn.addEventListener("click", () => {
    resetForm();
    showView("formView");
  });

  els.startDueBtn.addEventListener("click", () => {
    showView("reviewView");
    els.reviewMode.value = "due";
    drawReviewQueue();
  });

  ["searchInput", "subjectFilter", "reasonFilter", "statusFilter"].forEach((id) => {
    els[id].addEventListener("input", renderArchive);
  });

  els.mistakeForm.addEventListener("submit", saveMistakeFromForm);
  els.resetFormBtn.addEventListener("click", resetForm);
  els.cancelEditBtn.addEventListener("click", resetForm);
  els.imageInput.addEventListener("change", handleImageInput);
  els.attachmentPreview.addEventListener("click", handleAttachmentClick);
  els.mistakeList.addEventListener("click", handleMistakeListClick);
  els.drawReviewBtn.addEventListener("click", drawReviewQueue);
  els.reviewCard.addEventListener("click", handleReviewClick);
  els.exportBtn.addEventListener("click", exportBackup);
  els.importInput.addEventListener("change", importBackup);
  els.installBtn.addEventListener("click", installApp);
  els.closeInstallDialog.addEventListener("click", closeInstallHelp);
  els.installDialog.addEventListener("click", (event) => {
    if (event.target === els.installDialog) closeInstallHelp();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !els.installDialog.hidden) closeInstallHelp();
  });

  document.addEventListener("paste", handlePasteImage);
}

function setupInstallPrompt() {
  updateInstallButton();

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    updateInstallButton(true);
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    updateInstallButton(false);
    showToast("已安装到设备");
  });
}

function updateInstallButton(canInstall = Boolean(deferredInstallPrompt)) {
  const installed =
    window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

  if (installed) {
    els.installBtn.hidden = true;
    return;
  }

  els.installBtn.hidden = false;
  els.installBtn.disabled = false;
  els.installBtn.classList.toggle("ready", canInstall);
}

async function installApp() {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    updateInstallButton(false);
    return;
  }

  openInstallHelp();
}

function openInstallHelp() {
  const ua = navigator.userAgent.toLowerCase();
  const isApple = /iphone|ipad|ipod/.test(ua);
  const isAndroid = /android/.test(ua);
  const isChrome = /chrome|crios|edg/.test(ua);
  const currentUrl = window.location.href;

  let steps = "";
  if (isApple) {
    steps = `
      <div class="install-step">
        <strong>iPhone / iPad</strong>
        <p>请用 Safari 打开这个页面，点击底部“分享”按钮，再选“添加到主屏幕”。iOS 不会像安卓那样自动弹安装框。</p>
      </div>
    `;
  } else if (isAndroid && isChrome) {
    steps = `
      <div class="install-step">
        <strong>Android Chrome / Edge</strong>
        <p>点右上角菜单，选择“安装应用”或“添加到主屏幕”。如果只有“添加到主屏幕”，说明当前地址不是 HTTPS，只能先添加快捷方式。</p>
      </div>
    `;
  } else {
    steps = `
      <div class="install-step">
        <strong>当前浏览器</strong>
        <p>打开浏览器菜单，寻找“安装应用”“添加到主屏幕”或“添加到桌面”。如果没有，请换 Chrome、Edge 或 iPhone Safari。</p>
      </div>
    `;
  }

  els.installHelp.innerHTML = `
    ${steps}
    <div class="install-step">
      <strong>当前地址</strong>
      <p>${escapeHtml(currentUrl)}</p>
    </div>
    <div class="install-warning">
      手机上自动弹安装框通常要求 HTTPS。你现在用局域网 http 地址访问，所以不弹窗是正常的。想要真正像 App 一样安装，建议把这个 PWA 放到 GitHub Pages、Netlify 或 Cloudflare Pages 这类 HTTPS 地址上。
    </div>
  `;
  els.installDialog.hidden = false;
}

function closeInstallHelp() {
  els.installDialog.hidden = true;
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  if (!window.isSecureContext) return;

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {
      showToast("离线缓存注册失败，当前浏览器可能限制了本地安装。");
    });
  });
}

function handleStartUrl() {
  const params = new URLSearchParams(window.location.search);
  const view = params.get("view");
  if (view === "form") {
    resetForm();
    showView("formView");
  }
  if (view === "review") {
    showView("reviewView");
  }
}

function showView(viewId) {
  document.querySelectorAll(".view").forEach((view) => {
    view.classList.toggle("active", view.id === viewId);
  });
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.view === viewId);
  });
}

function setDefaultDates() {
  els.nextReviewInput.value = todayISO();
}

function openDB() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("当前浏览器不支持 IndexedDB，无法保存错题。"));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("subject", "subject", { unique: false });
        store.createIndex("nextReview", "nextReview", { unique: false });
        store.createIndex("createdAt", "createdAt", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore(mode, callback) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, mode);
    const store = tx.objectStore(STORE_NAME);
    const result = callback(store);
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

async function loadMistakes() {
  try {
    mistakes = await withStore("readonly", (store) => {
      return new Promise((resolve, reject) => {
        const request = store.getAll();
        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error);
      });
    });
  } catch (error) {
    showToast(error.message || "读取数据失败");
    mistakes = [];
  }
}

async function putMistake(item) {
  await withStore("readwrite", (store) => store.put(item));
}

async function deleteMistake(id) {
  await withStore("readwrite", (store) => store.delete(id));
}

async function saveMistakeFromForm(event) {
  event.preventDefault();
  const formData = readForm();

  if (!formData.subject.trim()) {
    showToast("请填写科目");
    els.subjectInput.focus();
    return;
  }
  if (!formData.question.trim()) {
    showToast("请填写题目");
    els.questionInput.focus();
    return;
  }

  const existing = mistakes.find((item) => item.id === formData.id);
  const now = new Date().toISOString();
  const item = {
    id: formData.id || newId(),
    subject: formData.subject.trim(),
    chapter: formData.chapter.trim(),
    type: formData.type,
    reason: formData.reason,
    difficulty: formData.difficulty,
    nextReview: formData.nextReview || todayISO(),
    tags: parseTags(formData.tags),
    question: formData.question.trim(),
    answer: formData.answer.trim(),
    note: formData.note.trim(),
    attachments: formAttachments,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    reviewCount: existing?.reviewCount || 0,
    lastReviewed: existing?.lastReviewed || "",
    intervalDays: existing?.intervalDays || 1,
    streak: existing?.streak || 0,
    mastery: existing?.mastery || "new"
  };

  try {
    await putMistake(item);
    await loadMistakes();
    renderAll();
    resetForm();
    showView("archiveView");
    showToast(existing ? "错题已更新" : "错题已保存");
  } catch (error) {
    showToast(error.message || "保存失败");
  }
}

function readForm() {
  return {
    id: els.editId.value,
    subject: els.subjectInput.value,
    chapter: els.chapterInput.value,
    type: els.typeInput.value,
    reason: els.reasonInput.value,
    difficulty: els.difficultyInput.value,
    nextReview: els.nextReviewInput.value,
    tags: els.tagsInput.value,
    question: els.questionInput.value,
    answer: els.answerInput.value,
    note: els.noteInput.value
  };
}

function resetForm() {
  els.mistakeForm.reset();
  els.editId.value = "";
  formAttachments = [];
  els.nextReviewInput.value = todayISO();
  els.saveBtn.innerHTML = `${iconHtml("save")}保存错题`;
  els.cancelEditBtn.hidden = true;
  renderAttachmentPreview();
}

async function handleImageInput(event) {
  const files = Array.from(event.target.files || []);
  if (!files.length) return;
  await addImageFiles(files);
  event.target.value = "";
}

async function handlePasteImage(event) {
  if (!document.getElementById("formView").classList.contains("active")) return;
  const files = Array.from(event.clipboardData?.files || []).filter((file) =>
    file.type.startsWith("image/")
  );
  if (!files.length) return;
  event.preventDefault();
  await addImageFiles(files);
}

async function addImageFiles(files) {
  const imageFiles = files.filter((file) => file.type.startsWith("image/"));
  if (!imageFiles.length) {
    showToast("请选择图片文件");
    return;
  }

  try {
    const resized = await Promise.all(imageFiles.map((file) => resizeImage(file)));
    formAttachments = [...formAttachments, ...resized].slice(0, 12);
    renderAttachmentPreview();
    showToast(`已添加 ${resized.length} 张图片`);
  } catch (error) {
    showToast(error.message || "图片处理失败");
  }
}

function resizeImage(file) {
  return new Promise((resolve, reject) => {
    const maxEdge = 1600;
    const quality = 0.86;
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);

    image.onload = () => {
      const scale = Math.min(1, maxEdge / Math.max(image.width, image.height));
      const width = Math.max(1, Math.round(image.width * scale));
      const height = Math.max(1, Math.round(image.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(image, 0, 0, width, height);
      URL.revokeObjectURL(objectUrl);
      resolve({
        id: newId(),
        name: file.name,
        type: "image/jpeg",
        size: file.size,
        dataUrl: canvas.toDataURL("image/jpeg", quality),
        addedAt: new Date().toISOString()
      });
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`无法读取图片：${file.name}`));
    };
    image.src = objectUrl;
  });
}

function handleAttachmentClick(event) {
  const button = event.target.closest("[data-remove-attachment]");
  if (!button) return;
  const index = Number(button.dataset.removeAttachment);
  formAttachments.splice(index, 1);
  renderAttachmentPreview();
}

function renderAttachmentPreview() {
  if (!formAttachments.length) {
    els.attachmentPreview.innerHTML = "";
    return;
  }

  els.attachmentPreview.innerHTML = formAttachments
    .map(
      (attachment, index) => `
        <div class="attachment-thumb">
          <img src="${attachment.dataUrl}" alt="${escapeHtml(attachment.name || "题目图片")}" />
          <button type="button" aria-label="移除图片" data-remove-attachment="${index}">×</button>
        </div>
      `
    )
    .join("");
}

function renderAll() {
  renderSubjectOptions();
  renderDashboard();
  renderArchive();
  renderReviewCard();
}

function renderSubjectOptions() {
  const subjects = uniqueSubjects();
  const options = ['<option value="">全部科目</option>']
    .concat(subjects.map((subject) => `<option value="${escapeHtml(subject)}">${escapeHtml(subject)}</option>`))
    .join("");
  const currentFilter = els.subjectFilter.value;
  const currentReviewSubject = els.reviewSubject.value;
  els.subjectFilter.innerHTML = options;
  els.reviewSubject.innerHTML = options;
  els.subjectFilter.value = subjects.includes(currentFilter) ? currentFilter : "";
  els.reviewSubject.value = subjects.includes(currentReviewSubject) ? currentReviewSubject : "";
}

function renderDashboard() {
  const due = mistakes.filter(isDue);
  const weak = mistakes.filter(isWeak);
  const reviewed = mistakes.reduce((sum, item) => sum + (Number(item.reviewCount) || 0), 0);

  els.totalCount.textContent = mistakes.length;
  els.dueCount.textContent = due.length;
  els.weakCount.textContent = weak.length;
  els.reviewedCount.textContent = reviewed;

  const advice = [];
  if (!mistakes.length) {
    advice.push("先录入 5 到 10 道最近做错的题，系统就能开始抽题。");
  } else {
    advice.push(due.length ? `今天建议先复习 ${due.length} 道到期题。` : "今天没有到期题，可以随机抽几道保持手感。");
    if (weak.length) advice.push(`薄弱题还有 ${weak.length} 道，适合晚间集中回顾。`);
    const topReason = mostCommon(mistakes.map((item) => item.reason).filter(Boolean));
    if (topReason) advice.push(`最近高频错因是“${topReason}”，做题前先提醒自己。`);
  }
  els.adviceList.innerHTML = advice.map((text) => `<div class="advice-item">${escapeHtml(text)}</div>`).join("");

  const subjectCounts = countBy(mistakes, "subject");
  const max = Math.max(1, ...Object.values(subjectCounts));
  const bars = Object.entries(subjectCounts)
    .sort((a, b) => b[1] - a[1])
    .map(
      ([subject, count]) => `
        <div class="subject-row">
          <span>${escapeHtml(subject || "未分类")}</span>
          <span class="bar-track"><span class="bar-fill" style="width:${Math.max(8, (count / max) * 100)}%"></span></span>
          <span>${count}</span>
        </div>
      `
    )
    .join("");
  els.subjectBars.innerHTML = bars || '<div class="advice-item">录入错题后会显示科目分布。</div>';
}

function renderArchive() {
  const filtered = getFilteredMistakes();
  els.archiveMeta.textContent = mistakes.length
    ? `当前显示 ${filtered.length} / ${mistakes.length} 道错题`
    : "暂无错题";

  if (!filtered.length) {
    els.mistakeList.innerHTML = `
      <div class="empty-state">
        <div>
          <strong>${mistakes.length ? "没有符合条件的错题" : "还没有错题"}</strong>
          <span>${mistakes.length ? "换个筛选条件试试。" : "点击“录入错题”开始建立你的错题库。"}</span>
        </div>
      </div>
    `;
    return;
  }

  els.mistakeList.innerHTML = filtered.map(renderMistakeCard).join("");
}

function renderMistakeCard(item) {
  const status = getStatus(item);
  const tags = (item.tags || [])
    .slice(0, 4)
    .map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`)
    .join("");
  const chapter = item.chapter ? `${escapeHtml(item.chapter)} · ` : "";
  const nextReview = item.nextReview ? escapeHtml(item.nextReview) : "未安排";
  const classNames = ["mistake-card"];
  if (isDue(item)) classNames.push("due");
  if (isWeak(item)) classNames.push("weak");

  return `
    <article class="${classNames.join(" ")}" data-id="${item.id}">
      <div>
        <div class="mistake-title">
          <span class="subject-badge">${escapeHtml(item.subject || "未分类")}</span>
          <span class="status-pill ${status.key}">${status.label}</span>
          ${tags}
        </div>
        <p class="mistake-question">${escapeHtml(item.question)}</p>
        <div class="mistake-detail">
          <span>${chapter}${escapeHtml(item.type || "题型未填")}</span>
          <span>错因：${escapeHtml(item.reason || "未填")}</span>
          <span>下次复习：${nextReview}</span>
          <span>回顾：${Number(item.reviewCount) || 0} 次</span>
          ${item.attachments?.length ? `<span>图片：${item.attachments.length} 张</span>` : ""}
        </div>
      </div>
      <div class="mistake-actions">
        <button class="mini-button" type="button" data-action="review" data-id="${item.id}">回顾</button>
        <button class="mini-button" type="button" data-action="edit" data-id="${item.id}">编辑</button>
        <button class="mini-button danger" type="button" data-action="delete" data-id="${item.id}">删除</button>
      </div>
    </article>
  `;
}

function getFilteredMistakes() {
  const query = normalize(els.searchInput.value);
  const subject = els.subjectFilter.value;
  const reason = els.reasonFilter.value;
  const status = els.statusFilter.value;

  return [...mistakes]
    .filter((item) => {
      const haystack = normalize(
        [
          item.subject,
          item.chapter,
          item.type,
          item.reason,
          item.difficulty,
          item.question,
          item.answer,
          item.note,
          ...(item.tags || [])
        ].join(" ")
      );
      if (query && !haystack.includes(query)) return false;
      if (subject && item.subject !== subject) return false;
      if (reason && item.reason !== reason) return false;
      if (status === "due" && !isDue(item)) return false;
      if (status === "weak" && !isWeak(item)) return false;
      if (status === "mastered" && item.mastery !== "good") return false;
      return true;
    })
    .sort(sortForArchive);
}

function handleMistakeListClick(event) {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const id = button.dataset.id;
  const action = button.dataset.action;
  if (action === "edit") editMistake(id);
  if (action === "delete") removeMistake(id);
  if (action === "review") reviewSingle(id);
}

function editMistake(id) {
  const item = mistakes.find((entry) => entry.id === id);
  if (!item) return;

  els.editId.value = item.id;
  els.subjectInput.value = item.subject || "";
  els.chapterInput.value = item.chapter || "";
  els.typeInput.value = item.type || "选择题";
  els.reasonInput.value = item.reason || "概念不清";
  els.difficultyInput.value = item.difficulty || "普通";
  els.nextReviewInput.value = item.nextReview || todayISO();
  els.tagsInput.value = (item.tags || []).join(", ");
  els.questionInput.value = item.question || "";
  els.answerInput.value = item.answer || "";
  els.noteInput.value = item.note || "";
  formAttachments = [...(item.attachments || [])];
  els.saveBtn.innerHTML = `${iconHtml("save")}保存修改`;
  els.cancelEditBtn.hidden = false;
  renderAttachmentPreview();
  showView("formView");
}

async function removeMistake(id) {
  const item = mistakes.find((entry) => entry.id === id);
  if (!item) return;
  const ok = window.confirm(`确定删除这道错题吗？\n\n${item.question.slice(0, 80)}`);
  if (!ok) return;

  try {
    await deleteMistake(id);
    await loadMistakes();
    renderAll();
    showToast("错题已删除");
  } catch (error) {
    showToast(error.message || "删除失败");
  }
}

function reviewSingle(id) {
  const item = mistakes.find((entry) => entry.id === id);
  if (!item) return;
  reviewQueue = [item];
  reviewIndex = 0;
  answerVisible = false;
  showView("reviewView");
  renderReviewCard();
}

function drawReviewQueue() {
  const mode = els.reviewMode.value;
  const subject = els.reviewSubject.value;
  const count = clamp(Number(els.reviewCountInput.value) || 10, 1, 50);
  let pool = mistakes;

  if (subject || mode === "subject") {
    pool = pool.filter((item) => !subject || item.subject === subject);
  }
  if (mode === "due") pool = pool.filter(isDue);
  if (mode === "weak") pool = pool.filter(isWeak);
  if (mode === "random") pool = [...pool];

  reviewQueue = shuffle(pool).slice(0, count);
  reviewIndex = 0;
  answerVisible = false;
  renderReviewCard();
  if (!reviewQueue.length) {
    showToast("这个范围里暂时没有可抽取的错题");
  }
}

function renderReviewCard() {
  if (!reviewQueue.length) {
    els.reviewMeta.textContent = "还没有开始抽题";
    els.reviewCard.innerHTML = `
      <div class="empty-state">
        <div>
          <strong>选择范围后开始抽题</strong>
          <span>建议优先复习“今日应复习”，再随机抽薄弱题。</span>
        </div>
      </div>
    `;
    return;
  }

  if (reviewIndex >= reviewQueue.length) {
    els.reviewMeta.textContent = `本轮完成：${reviewQueue.length} 道`;
    els.reviewCard.innerHTML = `
      <div class="empty-state">
        <div>
          <strong>这一轮回顾完成</strong>
          <span>可以继续抽题，或者回到归档查看复习日期变化。</span>
        </div>
      </div>
    `;
    renderDashboard();
    renderArchive();
    return;
  }

  const item = reviewQueue[reviewIndex];
  const status = getStatus(item);
  els.reviewMeta.textContent = `第 ${reviewIndex + 1} / ${reviewQueue.length} 道`;
  const images = (item.attachments || [])
    .map((attachment) => `<img src="${attachment.dataUrl}" alt="${escapeHtml(attachment.name || "错题图片")}" />`)
    .join("");

  els.reviewCard.innerHTML = `
    <div class="review-content">
      <div class="review-top">
        <div class="review-heading">
          <div class="mistake-title">
            <span class="subject-badge">${escapeHtml(item.subject || "未分类")}</span>
            <span class="status-pill ${status.key}">${status.label}</span>
            ${(item.tags || []).map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("")}
          </div>
          <h3>${escapeHtml(item.chapter || item.type || "错题回顾")}</h3>
        </div>
        <div class="review-progress">下次复习：${escapeHtml(item.nextReview || "未安排")}</div>
      </div>

      <section class="prompt-box">
        <div class="box-title">题目</div>
        <div class="rich-text">${escapeHtml(item.question)}</div>
      </section>
      ${images ? `<div class="review-images">${images}</div>` : ""}
      ${
        answerVisible
          ? `
            <section class="answer-box">
              <div class="box-title">正确解法 / 答案</div>
              <div class="rich-text">${escapeHtml(item.answer || "还没有填写解析。")}</div>
            </section>
            ${
              item.note
                ? `<section class="note-box"><div class="box-title">一句话提醒</div><div class="rich-text">${escapeHtml(item.note)}</div></section>`
                : ""
            }
          `
          : ""
      }
    </div>
    <div class="rating-actions">
      ${
        answerVisible
          ? `
            <button class="button danger" type="button" data-review-rate="again">不会</button>
            <button class="button secondary" type="button" data-review-rate="hard">模糊</button>
            <button class="button primary" type="button" data-review-rate="good">会了</button>
          `
          : `<button class="button primary" type="button" data-show-answer="true">显示解析</button>`
      }
    </div>
  `;
}

async function handleReviewClick(event) {
  if (event.target.closest("[data-show-answer]")) {
    answerVisible = true;
    renderReviewCard();
    return;
  }

  const rateButton = event.target.closest("[data-review-rate]");
  if (!rateButton) return;
  const rating = rateButton.dataset.reviewRate;
  const item = reviewQueue[reviewIndex];
  if (!item) return;

  const updated = scheduleNextReview(item, rating);
  try {
    await putMistake(updated);
    const index = mistakes.findIndex((entry) => entry.id === updated.id);
    if (index >= 0) mistakes[index] = updated;
    reviewQueue[reviewIndex] = updated;
    reviewIndex += 1;
    answerVisible = false;
    renderReviewCard();
    renderDashboard();
    renderArchive();
    showToast(`已安排到 ${updated.nextReview} 复习`);
  } catch (error) {
    showToast(error.message || "更新复习记录失败");
  }
}

function scheduleNextReview(item, rating) {
  const previousInterval = Number(item.intervalDays) || 1;
  let intervalDays = 1;
  let streak = Number(item.streak) || 0;
  let mastery = "again";

  if (rating === "again") {
    intervalDays = 1;
    streak = 0;
    mastery = "again";
  }

  if (rating === "hard") {
    intervalDays = Math.min(14, Math.max(2, Math.ceil(previousInterval * 1.35)));
    streak = Math.max(1, streak);
    mastery = "hard";
  }

  if (rating === "good") {
    streak += 1;
    const ladder = [3, 7, 14, 30, 60, 90, 120];
    intervalDays = ladder[Math.min(streak - 1, ladder.length - 1)];
    mastery = "good";
  }

  return {
    ...item,
    mastery,
    streak,
    intervalDays,
    reviewCount: (Number(item.reviewCount) || 0) + 1,
    lastReviewed: todayISO(),
    nextReview: addDaysISO(intervalDays),
    updatedAt: new Date().toISOString()
  };
}

function exportBackup() {
  const payload = {
    app: "kaoyan-cuoti-review",
    version: 1,
    exportedAt: new Date().toISOString(),
    items: mistakes
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `考研错题备份-${todayISO()}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast("备份文件已导出");
}

async function importBackup(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    const text = await file.text();
    const payload = JSON.parse(text);
    const items = Array.isArray(payload) ? payload : payload.items;
    if (!Array.isArray(items)) throw new Error("备份格式不正确");

    const ok = window.confirm(`将导入 ${items.length} 道错题。相同 ID 的错题会被覆盖，是否继续？`);
    if (!ok) return;

    await withStore("readwrite", (store) => {
      items.forEach((item) => {
        if (!item.id) item.id = newId();
        store.put(normalizeImportedItem(item));
      });
    });

    await loadMistakes();
    renderAll();
    showToast("备份已导入");
  } catch (error) {
    showToast(error.message || "导入失败");
  } finally {
    event.target.value = "";
  }
}

function normalizeImportedItem(item) {
  return {
    id: item.id || newId(),
    subject: item.subject || "未分类",
    chapter: item.chapter || "",
    type: item.type || "其他",
    reason: item.reason || "其他",
    difficulty: item.difficulty || "普通",
    nextReview: item.nextReview || todayISO(),
    tags: Array.isArray(item.tags) ? item.tags : parseTags(item.tags || ""),
    question: item.question || "",
    answer: item.answer || "",
    note: item.note || "",
    attachments: Array.isArray(item.attachments) ? item.attachments : [],
    createdAt: item.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    reviewCount: Number(item.reviewCount) || 0,
    lastReviewed: item.lastReviewed || "",
    intervalDays: Number(item.intervalDays) || 1,
    streak: Number(item.streak) || 0,
    mastery: item.mastery || "new"
  };
}

function isDue(item) {
  return !item.nextReview || item.nextReview <= todayISO();
}

function isWeak(item) {
  return item.mastery === "again" || item.mastery === "hard" || item.difficulty === "冲刺必看";
}

function getStatus(item) {
  if (isDue(item)) return { key: "due", label: "应复习" };
  if (isWeak(item)) return { key: "weak", label: "薄弱" };
  if (item.mastery === "good") return { key: "mastered", label: "已掌握" };
  return { key: "", label: "待回顾" };
}

function sortForArchive(a, b) {
  const dueDiff = Number(isDue(b)) - Number(isDue(a));
  if (dueDiff) return dueDiff;
  const dateDiff = (a.nextReview || "9999-12-31").localeCompare(b.nextReview || "9999-12-31");
  if (dateDiff) return dateDiff;
  return (b.updatedAt || "").localeCompare(a.updatedAt || "");
}

function uniqueSubjects() {
  return [...new Set(mistakes.map((item) => item.subject).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "zh-CN")
  );
}

function countBy(items, key) {
  return items.reduce((acc, item) => {
    const value = item[key] || "未分类";
    acc[value] = (acc[value] || 0) + 1;
    return acc;
  }, {});
}

function mostCommon(values) {
  const counts = values.reduce((acc, value) => {
    acc[value] = (acc[value] || 0) + 1;
    return acc;
  }, {});
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || "";
}

function parseTags(value) {
  if (Array.isArray(value)) return value;
  return value
    .split(/[,，、\s]+/)
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 12);
}

function normalize(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function newId() {
  if (window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function todayISO() {
  const date = new Date();
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
}

function addDaysISO(days) {
  const base = new Date();
  const date = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
}

function shuffle(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    els.toast.classList.remove("show");
  }, 2600);
}
