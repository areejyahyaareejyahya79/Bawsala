import { calculateMatch } from "./matching.js";

/**
 * استخراج التخصصات المقترحة بناءً على ميول الطالب.
 *
 * studentScores:
 * درجات الطالب للميول الستة، من 0 إلى 20.
 *
 * majors:
 * قائمة التخصصات وأوزانها.
 */
export function getRecommendations(studentScores, majors) {
  if (
    !studentScores ||
    !Array.isArray(majors) ||
    majors.length === 0
  ) {
    return [];
  }

  const recommendations = majors
    .map((major) => {
      const matchPercentage = calculateMatch(
        studentScores,
        major
      );

      if (matchPercentage === null) {
        return null;
      }

      return {
        id: major.id,
        name: major.name,
        matchPercentage,
        reasons: Array.isArray(major.reasons)
          ? major.reasons
          : [],
        skillsToDevelop: Array.isArray(major.skillsToDevelop)
          ? major.skillsToDevelop
          : []
      };
    })
    .filter((major) => major !== null)
    .sort((a, b) => {
      return b.matchPercentage - a.matchPercentage;
    });

  return recommendations;
}