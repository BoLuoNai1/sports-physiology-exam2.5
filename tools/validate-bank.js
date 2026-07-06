const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const bankPath = path.join(root, "question-bank.js");
const source = fs.readFileSync(bankPath, "utf8");
const sandbox = { window: {} };

vm.runInNewContext(source, sandbox, { filename: bankPath });

const bank = sandbox.window.EXAM_BANK;
const typeOrder = ["choice", "blank", "judge", "term", "short", "essay"];
const objectiveTypes = new Set(["choice", "blank", "judge"]);
const errors = [];
const warnings = [];

if (!bank || typeof bank !== "object") {
  errors.push("EXAM_BANK must be defined on window.");
} else {
  validateBank(bank);
}

if (errors.length || warnings.length) {
  console.log(JSON.stringify({ ok: errors.length === 0, errors, warnings }, null, 2));
} else {
  console.log(JSON.stringify({ ok: true, errors: [], warnings: [] }, null, 2));
}

process.exit(errors.length ? 1 : 0);

function validateBank(nextBank) {
  if (!nextBank.examBlueprint || typeof nextBank.examBlueprint !== "object") {
    errors.push("examBlueprint is required.");
  }

  if (!nextBank.types || typeof nextBank.types !== "object") {
    errors.push("types is required.");
  }

  if (!Array.isArray(nextBank.chapters)) {
    errors.push("chapters must be an array.");
  }

  if (!Array.isArray(nextBank.questions)) {
    errors.push("questions must be an array.");
    return;
  }

  const chapterIds = new Set((nextBank.chapters || []).map((chapter) => chapter.id));
  const ids = new Set();
  const counts = {};

  nextBank.questions.forEach((question, index) => {
    const label = question.id || `questions[${index}]`;
    const required = ["id", "type", "chapter", "stem", "answer", "explanation"];
    required.forEach((field) => {
      if (question[field] === undefined || question[field] === "") {
        errors.push(`${label}: missing required field "${field}".`);
      }
    });

    if (ids.has(question.id)) {
      errors.push(`${label}: duplicate id.`);
    }
    ids.add(question.id);

    if (!typeOrder.includes(question.type)) {
      errors.push(`${label}: unsupported type "${question.type}".`);
    }

    if (question.chapter && !chapterIds.has(question.chapter)) {
      errors.push(`${label}: chapter "${question.chapter}" is not listed in chapters.`);
    }

    if (question.type === "choice") {
      if (!Array.isArray(question.options) || question.options.length < 2) {
        errors.push(`${label}: choice question requires at least two options.`);
      }
      if (!/^[A-F]$/.test(String(question.answer))) {
        errors.push(`${label}: choice answer must be A-F.`);
      }
    }

    if (question.type === "judge" && typeof question.answer !== "boolean") {
      errors.push(`${label}: judge answer must be true or false.`);
    }

    if (question.type === "blank" && !(Array.isArray(question.answer) || typeof question.answer === "string")) {
      errors.push(`${label}: blank answer must be a string or string array.`);
    }

    if (!objectiveTypes.has(question.type) && String(question.answer || "").length < 12) {
      warnings.push(`${label}: subjective answer looks short; consider adding scoring keywords.`);
    }

    if (!Array.isArray(question.focus) || question.focus.length === 0) {
      warnings.push(`${label}: focus tags are recommended for teacher-highlight filtering.`);
    }

    counts[question.type] = (counts[question.type] || 0) + 1;
  });

  typeOrder.forEach((type) => {
    const needed = Number(nextBank.examBlueprint?.[type] || 0);
    const available = counts[type] || 0;
    if (available < needed) {
      warnings.push(`${type}: only ${available} available, but blueprint needs ${needed}.`);
    }
  });
}
