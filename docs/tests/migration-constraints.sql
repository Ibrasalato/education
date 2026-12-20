-- The database itself refuses what the ledger must never allow (synthetic rows, rolled back at the end).
-- Each refused statement prints a "REFUSED" line; an "ALLOWED" line is a failure of the test.
SET NOCOUNT ON; SET XACT_ABORT OFF;
BEGIN TRAN;
DECLARE @z uniqueidentifier='00000000-0000-0000-0000-000000000000', @st uniqueidentifier=NEWID(), @b uniqueidentifier=NEWID();
INSERT LearnMinuteBalances(Id,StudentId,SourceKey,Source,GrantedSeconds,UsedSeconds,Version,Created,CreatedById,LastModifiedById,IsDeleted)
VALUES(@b,@st,'pack:synthetic',2,600,0,0,'2026-12-20',@z,@z,0);
BEGIN TRY UPDATE LearnMinuteBalances SET UsedSeconds=601 WHERE Id=@b; PRINT 'ALLOWED used > granted'; END TRY BEGIN CATCH PRINT 'REFUSED used > granted (negative balance)'; END CATCH;
BEGIN TRY UPDATE LearnMinuteBalances SET UsedSeconds=-1 WHERE Id=@b; PRINT 'ALLOWED used < 0'; END TRY BEGIN CATCH PRINT 'REFUSED used < 0'; END CATCH;
BEGIN TRY INSERT LearnMinuteBalances(Id,StudentId,SourceKey,Source,GrantedSeconds,UsedSeconds,Version,Created,CreatedById,LastModifiedById,IsDeleted)
          VALUES(NEWID(),@st,'pack:synthetic',2,600,0,0,'2026-12-20',@z,@z,0); PRINT 'ALLOWED two balances of one source'; END TRY
BEGIN CATCH PRINT 'REFUSED two balances of one source'; END CATCH;
INSERT LearnMinuteEntries(Id,StudentId,BalanceId,Kind,Seconds,IdempotencyKey,At,Created,CreatedById,LastModifiedById,IsDeleted)
VALUES(NEWID(),@st,@b,2,30,'turn:synthetic:1@pack:synthetic','2026-12-20','2026-12-20',@z,@z,0);
BEGIN TRY INSERT LearnMinuteEntries(Id,StudentId,BalanceId,Kind,Seconds,IdempotencyKey,At,Created,CreatedById,LastModifiedById,IsDeleted)
          VALUES(NEWID(),@st,@b,2,30,'turn:synthetic:1@pack:synthetic','2026-12-20','2026-12-20',@z,@z,0); PRINT 'ALLOWED the same turn charged twice'; END TRY
BEGIN CATCH PRINT 'REFUSED the same turn charged twice'; END CATCH;
INSERT LearnLiveSessions(Id,UserId,LessonId,TrackId,Dialect,Status,PlanJson,StepIndex,AwaitingAnswer,CheckTries,ChecksAsked,ChecksCorrect,StudentQuestions,AiCalls,ActiveSeconds,StartedAt,LastTurnAt,Created,CreatedById,LastModifiedById,IsDeleted,Mode,Metered,BilledSeconds)
VALUES(NEWID(),'synthetic-two-devices',NEWID(),NEWID(),1,1,'[]',0,0,0,0,0,0,0,0,'2026-12-20','2026-12-20','2026-12-20',@z,@z,0,1,1,0);
BEGIN TRY INSERT LearnLiveSessions(Id,UserId,LessonId,TrackId,Dialect,Status,PlanJson,StepIndex,AwaitingAnswer,CheckTries,ChecksAsked,ChecksCorrect,StudentQuestions,AiCalls,ActiveSeconds,StartedAt,LastTurnAt,Created,CreatedById,LastModifiedById,IsDeleted,Mode,Metered,BilledSeconds)
          VALUES(NEWID(),'synthetic-two-devices',NEWID(),NEWID(),1,1,'[]',0,0,0,0,0,0,0,0,'2026-12-20','2026-12-20','2026-12-20',@z,@z,0,1,1,0); PRINT 'ALLOWED two active classes of one student'; END TRY
BEGIN CATCH PRINT 'REFUSED two active classes of one student'; END CATCH;
-- A paused one next to the active one is fine.
INSERT LearnLiveSessions(Id,UserId,LessonId,TrackId,Dialect,Status,PlanJson,StepIndex,AwaitingAnswer,CheckTries,ChecksAsked,ChecksCorrect,StudentQuestions,AiCalls,ActiveSeconds,StartedAt,LastTurnAt,Created,CreatedById,LastModifiedById,IsDeleted,Mode,Metered,BilledSeconds,PausedReason)
VALUES(NEWID(),'synthetic-two-devices',NEWID(),NEWID(),1,4,'[]',0,0,0,0,0,0,0,0,'2026-12-20','2026-12-20','2026-12-20',@z,@z,0,1,1,0,'switched');
PRINT 'ok a paused class beside the active one';
INSERT LearnGuardianAsks(Id,StudentId,PreviousKey,At,Created,CreatedById,LastModifiedById,IsDeleted) VALUES(NEWID(),@st,'first','2026-12-20','2026-12-20',@z,@z,0);
BEGIN TRY INSERT LearnGuardianAsks(Id,StudentId,PreviousKey,At,Created,CreatedById,LastModifiedById,IsDeleted) VALUES(NEWID(),@st,'first','2026-12-20','2026-12-20',@z,@z,0);
          PRINT 'ALLOWED two asks after the same previous ask'; END TRY
BEGIN CATCH PRINT 'REFUSED two asks after the same previous ask'; END CATCH;
ROLLBACK;
