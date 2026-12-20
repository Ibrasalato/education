SET NOCOUNT ON;
SELECT 'plans', COUNT(*), SUM(MonthlyPrice) FROM LearnPlans;
SELECT 'subs', COUNT(*), MIN(CONVERT(varchar,EndsAt,120)), SUM(Status) FROM LearnSubscriptions;
SELECT 'profiles', COUNT(*), SUM(Xp), SUM(LongestStreak) FROM LearnLearnerProfiles;
SELECT 'progress', COUNT(*), SUM(Mastery), SUM(Status) FROM LearnLessonProgress;
SELECT 'live', COUNT(*), SUM(ActiveSeconds), SUM(Status), SUM(BilledSeconds) FROM LearnLiveSessions;
SELECT 'balances', COUNT(*), SUM(GrantedSeconds), SUM(UsedSeconds), MIN(CONVERT(varchar,ExpiresAt,120)) FROM LearnMinuteBalances;
SELECT 'entries', COUNT(*), SUM(Seconds) FROM LearnMinuteEntries;
