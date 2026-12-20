SET NOCOUNT ON;
DECLARE @z uniqueidentifier='00000000-0000-0000-0000-000000000000';
INSERT LearnPlans(Id,Code,NameAr,NameEn,MonthlyPrice,Currency,TutorMessagesPerDay,LiveClassesPerDay,HumanClassesPerMonth,IsDefault,IsActive,SortOrder,Created,CreatedById,LastModifiedById,IsDeleted)
VALUES('11111111-1111-1111-1111-111111111111','smart-test','تجريبية','Test',199,'EGP',40,4,0,0,1,1,'2026-11-01',@z,@z,0);
INSERT LearnSubscriptions(Id,StudentId,PlanId,Status,Months,RequestedBy,RequestedAt,ActivatedAt,StartsAt,EndsAt,Created,CreatedById,LastModifiedById,IsDeleted)
VALUES('22222222-2222-2222-2222-222222222222','33333333-3333-3333-3333-333333333333','11111111-1111-1111-1111-111111111111',1,3,'synthetic-parent','2026-11-01','2026-11-01','2026-11-01','2027-02-01','2026-11-01',@z,@z,0);
INSERT LearnLearnerProfiles(Id,UserId,Country,Stage,GradeNumber,Dialect,DailyGoalMinutes,Xp,CurrentStreak,LongestStreak,TodaySeconds,TutorMessagesToday,Created,CreatedById,LastModifiedById,IsDeleted)
VALUES(NEWID(),'synthetic-student',0,2,10,1,20,350,3,7,0,0,'2026-11-01',@z,@z,0);
INSERT LearnLessonProgress(Id,UserId,LessonId,TrackId,LastPositionSeconds,WatchedSeconds,DurationSeconds,VideoCompleted,PracticeCorrect,PracticeTotal,Mastery,Status,ReviewStep,Created,CreatedById,LastModifiedById,IsDeleted)
VALUES(NEWID(),'synthetic-student','44444444-4444-4444-4444-444444444441','55555555-5555-5555-5555-555555555555',600,600,600,1,4,5,78,2,1,'2026-11-02',@z,@z,0),
      (NEWID(),'synthetic-student','44444444-4444-4444-4444-444444444442','55555555-5555-5555-5555-555555555555',120,120,600,0,1,3,35,1,0,'2026-11-03',@z,@z,0);
INSERT LearnLiveSessions(Id,UserId,LessonId,TrackId,Dialect,Status,PlanJson,StepIndex,AwaitingAnswer,CheckTries,ChecksAsked,ChecksCorrect,StudentQuestions,AiCalls,ActiveSeconds,StartedAt,LastTurnAt,Created,CreatedById,LastModifiedById,IsDeleted,Mode)
VALUES(NEWID(),'synthetic-student','44444444-4444-4444-4444-444444444441','55555555-5555-5555-5555-555555555555',1,2,'[]',5,0,0,3,2,1,4,900,'2026-12-10','2026-12-10','2026-12-10',@z,@z,0,0);
