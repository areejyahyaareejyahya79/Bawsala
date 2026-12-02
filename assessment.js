// ===================================
// Bousala - Assessment System
// ===================================

// 1. أنواع الميول
export const interestTypes = {
  R: "عملي",
  I: "بحثي",
  A: "فني",
  S: "اجتماعي",
  E: "ريادي",
  C: "تنظيمي"
};

// 2. خيارات الإجابة
export const answerOptions = [
  { label: "لا أرغب إطلاقًا", value: 0 },
  { label: "لا أرغب", value: 1 },
  { label: "غير متأكد", value: 2 },
  { label: "أرغب", value: 3 },
  { label: "أرغب بشدة", value: 4 }
];

// 3. الأسئلة الثلاثون
export const questions = [
  // R - عملي
  { id: 1, type: "R", text: "تركيب قطع وأجزاء لتكوين جهاز أو أداة تعمل بصورة صحيحة." },
  { id: 2, type: "R", text: "محاولة اكتشاف سبب عطل في جهاز إلكتروني وإصلاحه." },
  { id: 3, type: "R", text: "تنفيذ تجربة عملية باستخدام أدوات ومعدات." },
  { id: 4, type: "R", text: "تصميم نموذج أو مجسّم باستخدام مواد وأدوات مختلفة." },
  { id: 5, type: "R", text: "فحص منتج أو جهاز للتأكد من سلامته وجودة عمله." },

  // I - بحثي
  { id: 6, type: "I", text: "البحث عن تفسير علمي لظاهرة تثير فضولك." },
  { id: 7, type: "I", text: "تحليل معلومات من مصادر مختلفة للوصول إلى استنتاج." },
  { id: 8, type: "I", text: "إجراء تجربة لمعرفة ما إذا كانت فرضية معينة صحيحة." },
  { id: 9, type: "I", text: "دراسة أسباب مشكلة ومحاولة فهم العوامل التي أدت إليها." },
  { id: 10, type: "I", text: "مقارنة نتائج تجارب مختلفة لمعرفة العوامل التي أدت إلى اختلاف النتائج." },

  // A - فني
  { id: 11, type: "A", text: "ابتكار أفكار جديدة لتصميم شيء بطريقة مختلفة." },
  { id: 12, type: "A", text: "كتابة قصة أو نص تعبيري يعبر عن فكرة أو شعور." },
  { id: 13, type: "A", text: "تصميم ملصق أو إعلان بصري يجذب الانتباه." },
  { id: 14, type: "A", text: "ابتكار طريقة غير تقليدية لعرض المعلومات أو تقديمها." },
  { id: 15, type: "A", text: "تحويل فكرة في خيالك إلى عمل فني أو تصميم مرئي." },

  // S - اجتماعي
  { id: 16, type: "S", text: "شرح موضوع دراسي لزميل حتى يتمكن من فهمه." },
  { id: 17, type: "S", text: "مساعدة شخص يواجه صعوبة في تعلّم مهارة جديدة." },
  { id: 18, type: "S", text: "المشاركة في نشاط جماعي يهدف إلى خدمة المجتمع." },
  { id: 19, type: "S", text: "الاستماع إلى شخص يواجه مشكلة ومساعدته في التفكير بحلول لها." },
  { id: 20, type: "S", text: "تنظيم جلسة تعليمية لمشاركة الآخرين معلومات أو مهارات تعرفها." },

  // E - ريادي
  { id: 21, type: "E", text: "قيادة فريق لإنجاز مشروع وتوزيع المهام بين أفراده." },
  { id: 22, type: "E", text: "عرض فكرة أمام الآخرين ومحاولة إقناعهم بتبنّيها." },
  { id: 23, type: "E", text: "التخطيط لإطلاق مشروع تجاري صغير وتحويله إلى واقع." },
  { id: 24, type: "E", text: "التفاوض مع الآخرين للوصول إلى اتفاق يرضي الأطراف." },
  { id: 25, type: "E", text: "المبادرة بتنظيم نشاط أو فعالية وجذب المشاركين إليها." },

  // C - تنظيمي
  { id: 26, type: "C", text: "ترتيب مجموعة كبيرة من الملفات وتصنيفها بطريقة تسهّل الوصول إليها." },
  { id: 27, type: "C", text: "إدخال البيانات في جداول والتأكد من صحتها وخلوها من الأخطاء." },
  { id: 28, type: "C", text: "إعداد جدول منظم للمهام والمواعيد ومتابعة تنفيذها." },
  { id: 29, type: "C", text: "مراجعة مستندات أو سجلات لاكتشاف الأخطاء وتصحيحها." },
  { id: 30, type: "C", text: "تنظيم المعلومات وفق قواعد محددة لتسهيل حفظها والرجوع إليها." }
];

// 4. حساب الدرجات واستخراج الميول
export function calculateResults(answers) {

  // التأكد من الإجابة عن جميع الأسئلة
  const missingQuestions = questions.filter(
    question => !Object.prototype.hasOwnProperty.call(answers, question.id)
  );

  if (missingQuestions.length > 0) {
    throw new Error(
      `لم تتم الإجابة عن ${missingQuestions.length} سؤال/أسئلة.`
    );
  }

  // إنشاء درجات الميول الستة
  const scores = {
    R: 0,
    I: 0,
    A: 0,
    S: 0,
    E: 0,
    C: 0
  };

  // التحقق من صحة الإجابات وجمع الدرجات
  questions.forEach(question => {
    const answer = answers[question.id];

    if (!Number.isInteger(answer) || answer < 0 || answer > 4) {
      throw new Error(
        `الإجابة عن السؤال ${question.id} غير صحيحة.`
      );
    }

    scores[question.type] += answer;
  });
// رفض الاختبار إذا كانت جميع الإجابات متطابقة
const uniqueAnswers = new Set(
  questions.map(question => answers[question.id])
);

if (uniqueAnswers.size === 1) {
  throw new Error(
    "إجاباتك متطابقة في جميع الأسئلة. يرجى إعادة الاختبار والإجابة بصدق."
  );
}
  // ترتيب الميول من الأعلى إلى الأدنى
  const rankedInterests = Object.keys(scores)
    .map(code => ({
      code,
      name: interestTypes[code],
      score: scores[code]
    }))
    .sort((a, b) => b.score - a.score);

  // استخراج درجة المركز الثالث
  const thirdScore = rankedInterests[2].score;

  // تضمين جميع الميول المتعادلة عند المركز الثالث
  const topInterests = rankedInterests.filter(
    interest => interest.score >= thirdScore
  );

  return {
    scores,
    rankedInterests,
    topInterests
  };
}