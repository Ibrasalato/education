SET NOCOUNT ON;
SELECT 'plans', COUNT(*), SUM(MonthlyPrice) FROM LearnPlans;
SELECT 'subs', COUNT(*), MIN(CONVERT(varchar,EndsAt,120)), SUM(Status) FROM LearnSubscriptions;
SELECT 'profiles', COUNT(*), SUM(Xp), SUM(LongestStreak) FROM LearnLearnerProfiles;
SELECT 'progress', COUNT(*), SUM(Mastery), SUM(Status) FROM LearnLessonProgress;
SELECT 'live', COUNT(*), SUM(ActiveSeconds), SUM(Status) FROM LearnLiveSessions;
