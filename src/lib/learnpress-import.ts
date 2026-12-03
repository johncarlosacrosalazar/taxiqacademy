export const learnPressMaxBytes = 8 * 1024 * 1024;

export type LearnPressImportReport = {
  courses: (
    | { title: string; error: string }
    | {
        title: string;
        id: string;
        alreadyImported: boolean;
        warnings: string[];
      }
  )[];
};
