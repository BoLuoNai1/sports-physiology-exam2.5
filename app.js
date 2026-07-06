const STORAGE_KEYS = {
  answers: "examPractice.answers.v1",
  wrong: "examPractice.wrong.v1",
  paper: "examPractice.paper.v1",
  bank: "examPractice.bank.v1",
  focus: "examPractice.focus.v1"
};

const OBJECTIVE_TYPES = new Set(["choice", "blank", "judge"]);
const TYPE_ORDER = ["choice", "blank", "judge", "term", "short", "essay"];
const LETTERS = ["A", "B", "C", "D", "E", "F"];

let bank = loadBank();
let state = {
  paperIndex: Number(localStorage.getItem(STORAGE_KEYS.paper) || 1),
  chapter: "all",
  focus: localStorage.getItem(STORAGE_KEYS.focus) || "all",
  view: "paper",
  search: "",
  currentQuestions: [],
  answers: {},
  wrong: readJson(STORAGE_KEYS.wrong, {})
};

const els = {
  paperSelect: document.querySelector("#paperSelect"),
  chapterSelect: document.querySelector("#chapterSelect"),
  newPaperBtn: document.querySelector("#newPaperBtn"),
  printBtn: document.querySelector("#printBtn"),
  resetBtn: document.querySelector("#resetBtn"),
  submitPaperBtn: document.querySelector("#submitPaperBtn"),
  searchInput: document.querySelector("#searchInput"),
  focusSelect: document.querySelector("#focusSelect"),
  typeNav: document.querySelector("#typeNav"),
  paperNotice: document.querySelector("#paperNotice"),
  viewPaper: document.querySelector("#viewPaper"),
  viewWrong: document.querySelector("#viewWrong"),
  viewBank: document.querySelector("#viewBank"),
  resultPanel: document.querySelector("#resultPanel"),
  bankSummary: document.querySelector("#bankSummary"),
  bankEditor: document.querySelector("#bankEditor"),
  importBtn: document.querySelector("#importBtn"),
  exportBtn: document.querySelector("#exportBtn"),
  totalQuestions: document.querySelector("#totalQuestions"),
  answeredCount: document.querySelector("#answeredCount"),
  objectiveScore: document.querySelector("#objectiveScore"),
  wrongCount: document.querySelector("#wrongCount"),
  progressBar: document.querySelector("#progressBar"),
  toast: document.querySelector("#toast"),
  template: document.querySelector("#questionTemplate")
};

init();

function init() {
  localStorage.removeItem(STORAGE_KEYS.answers);
  renderSelects();
  generatePaper();
  bindEvents();
  renderAll();
}

function loadBank() {
  const stored = readJson(STORAGE_KEYS.bank, null);
  if (stored && Array.isArray(stored.questions) && stored.meta?.version === window.EXAM_BANK.meta?.version) {
    return stored;
  }
  return window.EXAM_BANK;
}

function bindEvents() {
  els.paperSelect.addEventListener("change", () => {
    state.paperIndex = Number(els.paperSelect.value);
    localStorage.setItem(STORAGE_KEYS.paper, String(state.paperIndex));
    startFreshPaper();
    generatePaper();
    renderAll();
  });

  els.chapterSelect.addEventListener("change", () => {
    state.chapter = els.chapterSelect.value;
    startFreshPaper();
    generatePaper();
    renderAll();
  });

  els.focusSelect.addEventListener("change", () => {
    state.focus = els.focusSelect.value;
    localStorage.setItem(STORAGE_KEYS.focus, state.focus);
    startFreshPaper();
    generatePaper();
    renderAll();
  });

  els.newPaperBtn.addEventListener("click", () => {
    state.paperIndex += 1;
    if (state.paperIndex > 30) state.paperIndex = 1;
    localStorage.setItem(STORAGE_KEYS.paper, String(state.paperIndex));
    renderPaperOptions();
    startFreshPaper();
    generatePaper();
    renderAll();
    showToast("已生成新试卷");
  });

  els.printBtn.addEventListener("click", () => window.print());

  els.resetBtn.addEventListener("click", () => {
    if (!confirm("确定清空当前作答和错题本吗？")) return;
    state.answers = {};
    state.wrong = {};
    localStorage.removeItem(STORAGE_KEYS.answers);
    localStorage.removeItem(STORAGE_KEYS.wrong);
    renderAll();
    showToast("记录已清空");
  });

  els.submitPaperBtn.addEventListener("click", () => {
    state.currentQuestions.forEach((question) => {
      if (state.answers[question.id]) return;
      const value = readAnswerFromDom(question);
      if (hasValue(value)) {
        gradeQuestion(question, value, { reveal: false });
      }
    });
    renderAll();
    renderResultPanel();
    els.resultPanel.scrollIntoView({ block: "start", behavior: "smooth" });
    showToast("已交卷，主观题可参考答案自评");
  });

  els.searchInput.addEventListener("input", () => {
    state.search = els.searchInput.value.trim().toLowerCase();
    renderCurrentView();
  });

  document.querySelectorAll(".segment").forEach((button) => {
    button.addEventListener("click", () => {
      state.view = button.dataset.view;
      document.querySelectorAll(".segment").forEach((item) => item.classList.toggle("is-active", item === button));
      renderCurrentView();
    });
  });

  els.typeNav.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-type]");
    if (!button) return;
    const target = document.querySelector(`#section-${button.dataset.type}`);
    if (target) target.scrollIntoView({ block: "start" });
  });

  els.viewPaper.addEventListener("click", handleQuestionAction);
  els.viewWrong.addEventListener("click", handleQuestionAction);

  els.exportBtn.addEventListener("click", () => {
    els.bankEditor.value = JSON.stringify(bank, null, 2);
    copyText(els.bankEditor.value);
    showToast("题库 JSON 已复制");
  });

  els.importBtn.addEventListener("click", () => {
    try {
      const next = JSON.parse(els.bankEditor.value);
      if (!next || !Array.isArray(next.questions) || !next.examBlueprint) {
        throw new Error("题库缺少 questions 或 examBlueprint");
      }
      bank = next;
      localStorage.setItem(STORAGE_KEYS.bank, JSON.stringify(bank));
      renderSelects();
      startFreshPaper();
      generatePaper();
      renderAll();
      showToast("题库已导入");
    } catch (error) {
      showToast(`导入失败：${error.message}`);
    }
  });
}

function renderSelects() {
  renderPaperOptions();
  els.chapterSelect.innerHTML = bank.chapters
    .map((chapter) => `<option value="${escapeAttr(chapter.id)}">${escapeHtml(chapter.name)}</option>`)
    .join("");
  els.chapterSelect.value = state.chapter;
  renderFocusOptions();
  els.bankEditor.value = JSON.stringify(bank, null, 2);
}

function renderFocusOptions() {
  const focuses = collectFocusTags(bank.questions);
  els.focusSelect.innerHTML = [
    `<option value="all">全部重点</option>`,
    ...focuses.map((focus) => `<option value="${escapeAttr(focus)}">${escapeHtml(focus)}</option>`)
  ].join("");

  if (state.focus !== "all" && !focuses.includes(state.focus)) {
    state.focus = "all";
    localStorage.setItem(STORAGE_KEYS.focus, state.focus);
  }
  els.focusSelect.value = state.focus;
}

function renderPaperOptions() {
  const count = 30;
  els.paperSelect.innerHTML = Array.from({ length: count }, (_, index) => {
    const value = index + 1;
    return `<option value="${value}">第 ${value} 套</option>`;
  }).join("");
  els.paperSelect.value = String(state.paperIndex);
}

function generatePaper() {
  const seed = `${state.paperIndex}-${state.chapter}-${state.focus}`;
  const scoped = filterByChapterAndFocus(bank.questions);
  const byType = groupBy(scoped, "type");
  const selected = [];

  TYPE_ORDER.forEach((type) => {
    const needed = Number(bank.examBlueprint[type] || 0);
    const pool = shuffleWithSeed(byType[type] || [], `${seed}-${type}`);
    selected.push(...pool.slice(0, needed));
  });

  state.currentQuestions = selected;
}

function startFreshPaper() {
  state.answers = {};
  localStorage.removeItem(STORAGE_KEYS.answers);
  els.resultPanel.classList.add("is-hidden");
  els.resultPanel.innerHTML = "";
  document.body.classList.remove("is-score-visible");
}

function renderAll() {
  renderTypeNav();
  renderStats();
  renderPaperNotice();
  renderResultPanel({ preserveHidden: true });
  renderCurrentView();
}

function renderCurrentView() {
  els.viewPaper.classList.toggle("is-hidden", state.view !== "paper");
  els.viewWrong.classList.toggle("is-hidden", state.view !== "wrong");
  els.viewBank.classList.toggle("is-hidden", state.view !== "bank");

  if (state.view === "paper") renderPaper();
  if (state.view === "wrong") renderWrong();
  if (state.view === "bank") {
    renderBankSummary();
    els.bankEditor.value = JSON.stringify(bank, null, 2);
  }
}

function renderTypeNav() {
  const counts = countBy(state.currentQuestions, "type");
  els.typeNav.innerHTML = TYPE_ORDER.map((type) => {
    const label = bank.types[type] || type;
    return `<button type="button" data-type="${type}"><span>${label}</span><strong>${counts[type] || 0}</strong></button>`;
  }).join("");
}

function renderPaper() {
  const filtered = filterQuestions(state.currentQuestions);
  if (!filtered.length) {
    els.viewPaper.innerHTML = `<div class="empty-state">当前筛选条件下没有题目。</div>`;
    return;
  }

  els.viewPaper.innerHTML = TYPE_ORDER.map((type) => {
    const questions = filtered.filter((q) => q.type === type);
    if (!questions.length) return "";
    return `<section class="question-section" id="section-${type}">
      <h2 class="section-title">${escapeHtml(bank.types[type] || type)}</h2>
      <div class="question-list" data-type="${type}"></div>
    </section>`;
  }).join("");

  TYPE_ORDER.forEach((type) => {
    const host = els.viewPaper.querySelector(`.question-list[data-type="${type}"]`);
    if (!host) return;
    filtered.filter((q) => q.type === type).forEach((question, index) => {
      host.appendChild(createQuestionCard(question, index + 1));
    });
  });
}

function renderWrong() {
  const wrongIds = Object.keys(state.wrong).filter((id) => state.wrong[id]);
  const wrongQuestions = bank.questions.filter((question) => wrongIds.includes(question.id));
  const filtered = filterQuestions(wrongQuestions);

  if (!filtered.length) {
    els.viewWrong.innerHTML = `<div class="empty-state">错题本暂时为空。</div>`;
    return;
  }

  els.viewWrong.innerHTML = "";
  filtered.forEach((question, index) => els.viewWrong.appendChild(createQuestionCard(question, index + 1)));
}

function renderPaperNotice() {
  const scoped = filterByChapterAndFocus(bank.questions);
  const counts = countBy(scoped, "type");
  const missing = TYPE_ORDER.filter((type) => (counts[type] || 0) < Number(bank.examBlueprint[type] || 0)).map((type) => {
    const label = bank.types[type] || type;
    return `${label} ${counts[type] || 0}/${bank.examBlueprint[type] || 0}`;
  });
  els.paperNotice.textContent = missing.length ? `当前筛选下题量不足：${missing.join("，")}` : "";
}

function renderResultPanel(options = {}) {
  const total = state.currentQuestions.length;
  const answered = state.currentQuestions.filter((question) => state.answers[question.id]).length;
  const objective = state.currentQuestions.filter((question) => OBJECTIVE_TYPES.has(question.type));
  const gradedObjective = objective.filter((question) => state.answers[question.id]?.correct !== undefined);
  const objectiveCorrect = gradedObjective.filter((question) => state.answers[question.id]?.correct === true).length;
  const subjective = state.currentQuestions.filter((question) => !OBJECTIVE_TYPES.has(question.type));
  const subjectiveMastered = subjective.filter((question) => state.answers[question.id]?.correct === true).length;
  const wrongInPaper = state.currentQuestions.filter((question) => state.answers[question.id]?.correct === false).length;
  const objectiveRate = gradedObjective.length ? Math.round((objectiveCorrect / gradedObjective.length) * 100) : 0;

  if (options.preserveHidden && els.resultPanel.classList.contains("is-hidden")) return;

  els.resultPanel.classList.remove("is-hidden");
  document.body.classList.add("is-score-visible");
  els.resultPanel.innerHTML = `<h2>本套结果</h2>
    <div class="result-grid">
      <div class="result-item"><strong>${answered}/${total}</strong><span>已作答</span></div>
      <div class="result-item"><strong>${objectiveCorrect}/${objective.length}</strong><span>客观题正确</span></div>
      <div class="result-item"><strong>${objectiveRate}%</strong><span>客观题正确率</span></div>
      <div class="result-item"><strong>${wrongInPaper}</strong><span>本套需复习</span></div>
    </div>
    <p>主观题请点“看答案”后按参考答案自评；当前已标记掌握 ${subjectiveMastered}/${subjective.length} 题。</p>`;
}

function renderBankSummary() {
  const total = bank.questions.length;
  const focusCount = collectFocusTags(bank.questions).length;
  const duplicateIds = findDuplicateIds(bank.questions).length;
  const missingRequired = bank.questions.filter((question) => !question.id || !question.type || !question.chapter || !question.stem || question.answer === undefined).length;
  const cards = [
    { label: "题库总题量", value: total },
    { label: "重点标签", value: focusCount },
    { label: "重复题号", value: duplicateIds, warning: duplicateIds > 0 },
    { label: "缺必要字段", value: missingRequired, warning: missingRequired > 0 },
    ...TYPE_ORDER.map((type) => ({
      label: `${bank.types[type] || type} / 组卷需 ${bank.examBlueprint[type] || 0}`,
      value: countBy(bank.questions, "type")[type] || 0,
      warning: (countBy(bank.questions, "type")[type] || 0) < Number(bank.examBlueprint[type] || 0)
    }))
  ];

  els.bankSummary.innerHTML = cards
    .map((card) => `<div class="summary-card${card.warning ? " is-warning" : ""}">
      <strong>${escapeHtml(card.value)}</strong>
      <span>${escapeHtml(card.label)}</span>
    </div>`)
    .join("");
}

function createQuestionCard(question, number) {
  const node = els.template.content.firstElementChild.cloneNode(true);
  const answer = state.answers[question.id];
  node.dataset.id = question.id;
  node.dataset.type = question.type;
  node.classList.toggle("is-correct", answer?.correct === true);
  node.classList.toggle("is-wrong", answer?.correct === false);

  node.querySelector(".question-type").textContent = `${bank.types[question.type] || question.type} ${number}`;
  node.querySelector("h3").textContent = question.stem;
  node.querySelector(".question-status").textContent = statusText(answer);
  node.querySelector(".question-tags").innerHTML = renderTags(question);
  node.querySelector(".answer-area").appendChild(createAnswerInput(question, answer));

  const feedback = node.querySelector(".feedback");
  if (answer?.revealed || answer?.correct !== undefined) {
    fillFeedback(feedback, question, answer);
  }

  return node;
}

function createAnswerInput(question, answer) {
  const wrapper = document.createElement("div");
  const value = answer?.value;

  if (question.type === "choice") {
    question.options.forEach((option, index) => {
      const label = document.createElement("label");
      label.className = "option";
      const letter = LETTERS[index];
      label.innerHTML = `<input type="radio" name="answer-${question.id}" value="${letter}">
        <span>${letter}. ${escapeHtml(option)}</span>`;
      const input = label.querySelector("input");
      input.checked = value === letter;
      wrapper.appendChild(label);
    });
    return wrapper;
  }

  if (question.type === "judge") {
    [
      { label: "正确", value: "true" },
      { label: "错误", value: "false" }
    ].forEach((item) => {
      const label = document.createElement("label");
      label.className = "option";
      label.innerHTML = `<input type="radio" name="answer-${question.id}" value="${item.value}">
        <span>${item.label}</span>`;
      label.querySelector("input").checked = String(value) === item.value;
      wrapper.appendChild(label);
    });
    return wrapper;
  }

  const input = document.createElement(question.type === "blank" ? "input" : "textarea");
  input.className = "text-answer";
  input.value = value || "";
  input.placeholder = question.type === "blank" ? "填写答案" : "写下你的作答";
  wrapper.appendChild(input);
  return wrapper;
}

function handleQuestionAction(event) {
  const card = event.target.closest(".question-card");
  if (!card) return;
  const question = bank.questions.find((item) => item.id === card.dataset.id);
  if (!question) return;

  if (event.target.closest(".check-answer")) {
    const value = readAnswerFromCard(card, question);
    if (!hasValue(value)) {
      showToast("先写下答案再提交");
      return;
    }
    gradeQuestion(question, value, { reveal: true });
    renderAll();
    return;
  }

  if (event.target.closest(".reveal-answer")) {
    const value = readAnswerFromCard(card, question);
    state.answers[question.id] = {
      value,
      correct: OBJECTIVE_TYPES.has(question.type) ? checkObjective(question, value) : undefined,
      revealed: true
    };
    persistWrongBook();
    renderAll();
  }

  const selfButton = event.target.closest("[data-self]");
  if (selfButton) {
    const isCorrect = selfButton.dataset.self === "correct";
    state.answers[question.id] = {
      ...(state.answers[question.id] || {}),
      value: readAnswerFromCard(card, question),
      correct: isCorrect,
      revealed: true
    };
    state.wrong[question.id] = !isCorrect;
    persistWrongBook();
    renderAll();
  }
}

function gradeQuestion(question, value, options = {}) {
  const isObjective = OBJECTIVE_TYPES.has(question.type);
  const correct = isObjective ? checkObjective(question, value) : undefined;
  state.answers[question.id] = {
    value,
    correct,
    revealed: Boolean(options.reveal) || !isObjective
  };

  if (isObjective) {
    state.wrong[question.id] = !correct;
  }

  persistWrongBook();
}

function readAnswerFromDom(question) {
  const card = document.querySelector(`.question-card[data-id="${CSS.escape(question.id)}"]`);
  return card ? readAnswerFromCard(card, question) : undefined;
}

function readAnswerFromCard(card, question) {
  if (question.type === "choice" || question.type === "judge") {
    return card.querySelector("input:checked")?.value;
  }
  return card.querySelector(".text-answer")?.value.trim();
}

function checkObjective(question, value) {
  if (question.type === "choice") return normalize(value) === normalize(question.answer);
  if (question.type === "judge") return String(question.answer) === String(value);
  if (question.type === "blank") {
    const answers = Array.isArray(question.answer) ? question.answer : [question.answer];
    return answers.some((item) => normalizeBlank(item) === normalizeBlank(value));
  }
  return undefined;
}

function fillFeedback(feedback, question, answer) {
  const answerText = formatAnswer(question);
  const isWrong = answer?.correct === false;
  feedback.classList.add("is-visible");
  feedback.classList.toggle("is-wrong", isWrong);
  feedback.innerHTML = `<div><strong>${isWrong ? "再看一眼" : "参考答案"}：</strong>${escapeHtml(answerText)}</div>
    <div>${escapeHtml(question.explanation || "暂无解析。")}</div>`;

  if (!OBJECTIVE_TYPES.has(question.type)) {
    const selfCheck = document.createElement("div");
    selfCheck.className = "self-check";
    selfCheck.innerHTML = `<button class="secondary-button" type="button" data-self="correct">已掌握</button>
      <button class="ghost-button" type="button" data-self="wrong">还不稳</button>`;
    feedback.appendChild(selfCheck);
  }
}

function statusText(answer) {
  if (!answer) return "未作答";
  if (answer.correct === true) return "正确";
  if (answer.correct === false) return "需复习";
  if (answer.revealed) return "待自评";
  return "已作答";
}

function renderTags(question) {
  const chapter = bank.chapters.find((item) => item.id === question.chapter);
  const tags = [chapter?.name, ...(question.focus || [])].filter(Boolean);
  return tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("");
}

function renderStats() {
  const total = state.currentQuestions.length;
  const answered = state.currentQuestions.filter((question) => state.answers[question.id]).length;
  const objective = state.currentQuestions.filter((question) => OBJECTIVE_TYPES.has(question.type) && state.answers[question.id]?.correct !== undefined);
  const objectiveCorrect = objective.filter((question) => state.answers[question.id]?.correct === true).length;
  const wrong = Object.values(state.wrong).filter(Boolean).length;
  const percent = objective.length ? Math.round((objectiveCorrect / objective.length) * 100) : 0;

  els.totalQuestions.textContent = total;
  els.answeredCount.textContent = answered;
  els.objectiveScore.textContent = `${percent}%`;
  els.wrongCount.textContent = wrong;
  els.progressBar.style.width = total ? `${Math.round((answered / total) * 100)}%` : "0%";
}

function filterQuestions(questions) {
  const scoped = filterByChapterAndFocus(questions);
  if (!state.search) return scoped;
  return scoped.filter((question) => {
    const haystack = [
      question.stem,
      question.explanation,
      question.answer,
      ...(question.options || []),
      ...(question.focus || []),
      bank.chapters.find((item) => item.id === question.chapter)?.name
    ]
      .flat()
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(state.search);
  });
}

function filterByChapterAndFocus(questions) {
  return questions.filter((question) => {
    const chapterMatches = state.chapter === "all" || question.chapter === state.chapter;
    const focusMatches = state.focus === "all" || (question.focus || []).includes(state.focus);
    return chapterMatches && focusMatches;
  });
}

function collectFocusTags(questions) {
  return [...new Set(questions.flatMap((question) => question.focus || []))].sort((a, b) => a.localeCompare(b, "zh-CN"));
}

function findDuplicateIds(questions) {
  const seen = new Set();
  const duplicate = new Set();
  questions.forEach((question) => {
    if (seen.has(question.id)) duplicate.add(question.id);
    seen.add(question.id);
  });
  return [...duplicate];
}

function formatAnswer(question) {
  if (question.type === "choice") {
    const index = LETTERS.indexOf(question.answer);
    return `${question.answer}. ${question.options[index] || ""}`;
  }
  if (question.type === "judge") return question.answer ? "正确" : "错误";
  if (Array.isArray(question.answer)) return question.answer[0];
  return question.answer;
}

function persistWrongBook() {
  localStorage.removeItem(STORAGE_KEYS.answers);
  localStorage.setItem(STORAGE_KEYS.wrong, JSON.stringify(state.wrong));
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function groupBy(items, key) {
  return items.reduce((acc, item) => {
    const value = item[key];
    acc[value] = acc[value] || [];
    acc[value].push(item);
    return acc;
  }, {});
}

function countBy(items, key) {
  return items.reduce((acc, item) => {
    acc[item[key]] = (acc[item[key]] || 0) + 1;
    return acc;
  }, {});
}

function shuffleWithSeed(items, seed) {
  const result = [...items];
  let value = hash(seed);
  for (let index = result.length - 1; index > 0; index -= 1) {
    value = (value * 1664525 + 1013904223) >>> 0;
    const swapIndex = value % (index + 1);
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function hash(text) {
  return [...String(text)].reduce((acc, char) => ((acc << 5) - acc + char.charCodeAt(0)) >>> 0, 2166136261);
}

function normalize(value) {
  return String(value || "")
    .trim()
    .toUpperCase();
}

function normalizeBlank(value) {
  return String(value || "")
    .replace(/\s+/g, "")
    .replace(/[，。、“”‘’；：,.]/g, "")
    .toLowerCase();
}

function hasValue(value) {
  return value !== undefined && value !== null && String(value).trim() !== "";
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttr(value) {
  return escapeHtml(value).replaceAll("`", "&#096;");
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("is-visible");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => els.toast.classList.remove("is-visible"), 2400);
}

function copyText(text) {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(text).catch(() => {});
  }
}
