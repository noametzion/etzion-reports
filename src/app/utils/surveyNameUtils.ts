export function getSurveyDisplayName(surveyName?: string | null, originalFileName?: string): string | undefined {
    return surveyName || originalFileName?.replace(/\.[^.]+$/, '');
}
