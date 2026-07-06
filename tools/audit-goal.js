const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const requiredFiles = [
  "index.html",
  "styles.css",
  "app.js",
  "question-bank.js",
  "manifest.webmanifest",
  "sw.js",
  "tools/serve.js",
  "start-mobile.ps1",
  "assets/study-banner.png",
  "assets/icon-192.png",
  "assets/icon-512.png"
];
const typeOrder = ["choice", "blank", "judge", "term", "short", "essay"];
const blueprint = { choice: 5, blank: 5, judge: 5, term: 6, short: 6, essay: 2 };
const expectedPaperSize = Object.values(blueprint).reduce((sum, value) => sum + value, 0);
const failures = [];
const evidence = {};

for (const file of requiredFiles) {
  const target = path.join(root, file);
  if (!fs.existsSync(target)) failures.push(`Missing required file: ${file}`);
}

const bank = loadBank();
auditBank(bank);
auditPaperGeneration(bank);
auditSourceFiles();

const result = { ok: failures.length === 0, failures, evidence };
console.log(JSON.stringify(result, null, 2));
process.exit(result.ok ? 0 : 1);

function loadBank() {
  const source = fs.readFileSync(path.join(root, "question-bank.js"), "utf8");
  const sandbox = { window: {} };
  vm.runInNewContext(source, sandbox, { filename: "question-bank.js" });
  return sandbox.window.EXAM_BANK;
}

function auditBank(nextBank) {
  if (!nextBank) {
    failures.push("EXAM_BANK is not defined.");
    return;
  }

  const chapterIds = (nextBank.chapters || []).map((chapter) => chapter.id).filter((id) => id !== "all");
  const counts = countBy(nextBank.questions, "type");
  const missingExplanation = nextBank.questions.filter((question) => !question.explanation).map((question) => question.id);
  const missingAnswer = nextBank.questions.filter((question) => question.answer === undefined || question.answer === "").map((question) => question.id);
  const sourceTags = new Set(nextBank.questions.flatMap((question) => question.focus || []));

  evidence.meta = nextBank.meta;
  evidence.chapterCount = chapterIds.length;
  evidence.questionCount = nextBank.questions.length;
  evidence.typeCounts = counts;
  evidence.hasTeacherHighlights = Array.isArray(nextBank.teacherHighlights) && nextBank.teacherHighlights.length > 0;
  evidence.hasTeacherFocusQuestions = sourceTags.has("老师重点");
  evidence.hasAfterClassQuestions = sourceTags.has("课后题");
  evidence.missingExplanationCount = missingExplanation.length;
  evidence.missingAnswerCount = missingAnswer.length;

  if (chapterIds.length < 17) failures.push(`Expected at least 17 chapters after latest update, found ${chapterIds.length}.`);
  if (!String(nextBank.meta?.book || "").includes("运动生理学")) failures.push("Book metadata does not identify 运动生理学.");
  if (!evidence.hasTeacherHighlights) failures.push("Teacher highlights are not recorded.");
  if (!evidence.hasTeacherFocusQuestions) failures.push("No questions tagged 老师重点.");
  if (!evidence.hasAfterClassQuestions) failures.push("No questions tagged 课后题.");
  if (missingExplanation.length) failures.push(`Questions missing explanations: ${missingExplanation.join(", ")}`);
  if (missingAnswer.length) failures.push(`Questions missing answers: ${missingAnswer.join(", ")}`);

  for (const type of typeOrder) {
    if (Number(nextBank.examBlueprint?.[type]) !== blueprint[type]) {
      failures.push(`Blueprint mismatch for ${type}: expected ${blueprint[type]}, found ${nextBank.examBlueprint?.[type]}.`);
    }
    if ((counts[type] || 0) < blueprint[type]) {
      failures.push(`Not enough ${type} questions: expected at least ${blueprint[type]}, found ${counts[type] || 0}.`);
    }
  }
}

function auditPaperGeneration(nextBank) {
  const papers = [];
  for (let paperIndex = 1; paperIndex <= 10; paperIndex += 1) {
    const questions = generatePaper(nextBank, paperIndex, "all", "all");
    const counts = countBy(questions, "type");
    papers.push({ paperIndex, size: questions.length, counts, ids: questions.map((question) => question.id) });

    if (questions.length !== expectedPaperSize) {
      failures.push(`Paper ${paperIndex} has ${questions.length} questions, expected ${expectedPaperSize}.`);
    }
    for (const type of typeOrder) {
      if ((counts[type] || 0) !== blueprint[type]) {
        failures.push(`Paper ${paperIndex} has wrong ${type} count: ${counts[type] || 0}.`);
      }
    }
  }

  const uniquePapers = new Set(papers.map((paper) => paper.ids.join("|")));
  evidence.generatedPaperCount = papers.length;
  evidence.uniquePaperCount = uniquePapers.size;
  evidence.samplePaper = papers[0] ? { size: papers[0].size, counts: papers[0].counts } : null;

  if (uniquePapers.size < 2) {
    failures.push("Multiple paper generation did not produce distinct paper sets.");
  }
}

function auditSourceFiles() {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");
  const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
  const serve = fs.readFileSync(path.join(root, "tools/serve.js"), "utf8");
  const manifest = fs.readFileSync(path.join(root, "manifest.webmanifest"), "utf8");
  const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");

  evidence.sourceFeatures = {
    hasViewportMeta: html.includes('name="viewport"'),
    hasManifest: html.includes("manifest.webmanifest"),
    hasServiceWorkerRegistration: html.includes("serviceWorker"),
    hasQuestionTemplate: html.includes("questionTemplate"),
    hasResultPanel: html.includes("resultPanel"),
    hasMobileMediaQuery: css.includes("@media (max-width: 560px)"),
    hasWrongNotebook: app.includes("renderWrong"),
    hasObjectiveChecking: app.includes("checkObjective"),
    doesNotPersistAnswers: !app.includes("localStorage.setItem(STORAGE_KEYS.answers"),
    hasLanServer: serve.includes("0.0.0.0"),
    hasStandaloneManifest: manifest.includes('"display": "standalone"'),
    hasOfflineCache: sw.includes("caches.open") && sw.includes("question-bank.js")
  };

  Object.entries(evidence.sourceFeatures).forEach(([feature, ok]) => {
    if (!ok) failures.push(`Missing source feature: ${feature}`);
  });
}

function generatePaper(nextBank, paperIndex, chapter, focus) {
  const seed = `${paperIndex}-${chapter}-${focus}`;
  const scoped = nextBank.questions.filter((question) => {
    const chapterMatches = chapter === "all" || question.chapter === chapter;
    const focusMatches = focus === "all" || (question.focus || []).includes(focus);
    return chapterMatches && focusMatches;
  });
  const byType = groupBy(scoped, "type");
  const selected = [];

  typeOrder.forEach((type) => {
    const pool = shuffleWithSeed(byType[type] || [], `${seed}-${type}`);
    selected.push(...pool.slice(0, blueprint[type]));
  });

  return selected;
}

function groupBy(items, key) {
  return items.reduce((acc, item) => {
    acc[item[key]] = acc[item[key]] || [];
    acc[item[key]].push(item);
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
