import majors from "./majors.js";
import { getRecommendations } from "./recommendations.js";
import { calculateMatch } from "./matching.js";

// درجات تجريبية وفق نموذج هولاند (من 0 إلى 20)
const studentScores = {
  R: 17,
  I: 16,
  A: 14,
  S: 15,
  E: 15,
  C: 16
};

const results = getRecommendations(studentScores, majors);

console.log("========== اختبار بيانات التخصصات ==========");

// 1. عدد التخصصات والتوصيات
console.log("\n1. عدد التخصصات:", majors.length);
console.log("عدد التوصيات:", results.length);
console.log("هل عدد التوصيات يساوي عدد التخصصات:", results.length === majors.length);

// 2. التخصصات المكررة
const ids = majors.map(major => major.id);
const uniqueIds = new Set(ids);

console.log("\n2. عدد التخصصات المكررة:", ids.length - uniqueIds.size);

// 3. فحص الأوزان
const expectedKeys = ["R", "I", "A", "S", "E", "C"];

const invalidWeights = majors.filter(major => {
  const weights = major.indicatorWeights;

  if (!weights) return true;

  const keys = Object.keys(weights);

  return (
    keys.length !== 6 ||
    expectedKeys.some(key =>
      typeof weights[key] !== "number" ||
      !Number.isFinite(weights[key]) ||
      weights[key] < 0 ||
      weights[key] > 100
    ) ||
    expectedKeys.reduce((sum, key) => sum + weights[key], 0) !== 100
  );
});

console.log(
  "\n3. التخصصات ذات الأوزان غير الصحيحة:",
  invalidWeights.map(major => major.id)
);

// 4. فحص البيانات الأساسية
const incomplete = majors.filter(major =>
  !major.id ||
  !major.name ||
  !Array.isArray(major.reasons) ||
  !Array.isArray(major.skillsToDevelop)
);

console.log(
  "\n4. التخصصات ناقصة البيانات:",
  incomplete.map(major => major.id)
);

// 5. فحص ترتيب التوصيات
const isSorted = results.every((major, index) =>
  index === 0 ||
  results[index - 1].matchPercentage >= major.matchPercentage
);

console.log("\n5. ترتيب التوصيات صحيح:", isSorted);

// 6. فحص حساب التوافق لكل تخصص
const invalidMatches = majors.filter(major =>
  calculateMatch(studentScores, major) === null
);

console.log(
  "\n6. التخصصات التي فشل حساب توافقها:",
  invalidMatches.map(major => major.id)
);

// 7. عرض عينة من التوصيات
console.log("\n7. أول ثلاث توصيات:");

console.table(
  results.slice(0, 3).map(major => ({
    التخصص: major.name,
    "مؤشر التوافق": major.matchPercentage
  }))
);

console.log("\n========== انتهى الاختبار ==========");