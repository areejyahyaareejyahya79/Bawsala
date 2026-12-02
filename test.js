
// ===================================
// Bousala - Assessment Tests
// ===================================

import { calculateResults } from "./assessment.js";

// إنشاء مجموعة إجابات موحدة
function createAnswers(value) {
  const answers = {};

  for (let i = 1; i <= 30; i++) {
    answers[i] = value;
  }

  return answers;
}

// إنشاء إجابات متنوعة
function createVariedAnswers() {
  const answers = {};

  for (let i = 1; i <= 30; i++) {
    answers[i] = (i - 1) % 5;
  }

  return answers;
}

// تنفيذ الاختبار وعرض نتيجته
function runTest(name, testFunction) {
  try {
    const passed = testFunction();

    console.log(`${passed ? "نجح" : "فشل"}: ${name}`);
  } catch (error) {
    console.log(`فشل: ${name}`);
    console.log("السبب:", error.message);
  }
}

// الاختبار 1: رفض جميع الإجابات 4
runTest("رفض جميع الإجابات 4", () => {
  try {
    calculateResults(createAnswers(4));
    return false;
  } catch (error) {
    return true;
  }
});

// الاختبار 2: رفض جميع الإجابات 0
runTest("رفض جميع الإجابات 0", () => {
  try {
    calculateResults(createAnswers(0));
    return false;
  } catch (error) {
    return true;
  }
});

// الاختبار 3: اختلاف درجات الميول
runTest("اختلاف درجات الميول", () => {
  const answers = createVariedAnswers();

  for (let i = 1; i <= 5; i++) {
    answers[i] = 4;
  }

  const result = calculateResults(answers);

  return result.scores.R === 30 &&
         result.scores.I === 10;
});

// الاختبار 4: تعادل ميلين
runTest("تعادل ميلين", () => {
  const answers = createVariedAnswers();

  // جعل درجتي R و I متساويتين
  for (let i = 1; i <= 5; i++) {
    answers[i] = 2;
    answers[i + 5] = 2;
  }

  const result = calculateResults(answers);

  return result.rankedInterests[0].score ===
         result.rankedInterests[1].score;
});

// الاختبار 5: تعادل الميول الستة
runTest("تعادل الميول الستة", () => {
  const result = calculateResults(createVariedAnswers());

  return result.topInterests.length === 6;
});

// الاختبار 6: رفض الإجابات الناقصة
runTest("رفض الإجابات الناقصة", () => {
  const answers = createVariedAnswers();

  delete answers[10];

  try {
    calculateResults(answers);
    return false;
  } catch (error) {
    return true;
  }
});

// الاختبار 7: رفض إجابة خارج النطاق
runTest("رفض إجابة غير صحيحة", () => {
  const answers = createVariedAnswers();

  answers[5] = 7;

  try {
    calculateResults(answers);
    return false;
  } catch (error) {
    return true;
  }
});

// الاختبار 8: تغيير إجابة وإعادة الحساب
runTest("تغيير إجابة وإعادة الحساب", () => {
  const answers = createVariedAnswers();

  const firstResult = calculateResults(answers);

  answers[1] = 4;

  const secondResult = calculateResults(answers);

  return firstResult.scores.R === 10 &&
         secondResult.scores.R === 14;
});

console.log("--------------------------------");
console.log("انتهت الاختبارات.");
