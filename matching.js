const interestCodes = ["R", "I", "A", "S", "E", "C"];

/**
 * حساب مؤشر توافق ميول الطالب مع تخصص معين.
 *
 * درجات الطالب: من 0 إلى 20 لكل ميل.
 * أوزان التخصص: من 0 إلى 100، ومجموعها 100.
 *
 * الناتج مؤشر توافق استكشافي، وليس احتمالًا علميًا للنجاح.
 */
export function calculateMatch(studentScores, major) {
  if (!studentScores || !major?.indicatorWeights) {
    return null;
  }

  const weights = major.indicatorWeights;

  let totalScore = 0;
  let totalWeight = 0;

  for (const code of interestCodes) {
    const score = studentScores[code];
    const weight = weights[code];

    if (
      typeof score !== "number" ||
      !Number.isFinite(score) ||
      score < 0 ||
      score > 20 ||
      typeof weight !== "number" ||
      !Number.isFinite(weight) ||
      weight < 0 ||
      weight > 100
    ) {
      return null;
    }

    const normalizedScore = (score / 20) * 100;

    totalScore += normalizedScore * weight;
    totalWeight += weight;
  }

  if (Math.abs(totalWeight - 100) > 0.01) {
    return null;
  }

  return Math.round(totalScore / 100);
}