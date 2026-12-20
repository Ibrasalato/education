-- Synthetic rows at the minutes-ledger release (no real person): a balance with time used, its entries, a pack subscription.
SET NOCOUNT ON;
DECLARE @z uniqueidentifier='00000000-0000-0000-0000-000000000000';
INSERT LearnMinuteBalances(Id,StudentId,SourceKey,Source,GrantedSeconds,UsedSeconds,Version,Created,CreatedById,LastModifiedById,IsDeleted,ExpiresAt)
VALUES('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222','pack:synthetic-academy',2,3600,1200,3,'2026-12-20',@z,@z,0,'2027-03-20');
INSERT LearnMinuteEntries(Id,StudentId,BalanceId,Kind,Seconds,IdempotencyKey,At,Created,CreatedById,LastModifiedById,IsDeleted)
VALUES(NEWID(),'22222222-2222-2222-2222-222222222222','11111111-1111-1111-1111-111111111111',1,3600,'grant:synthetic-academy','2026-12-20','2026-12-20',@z,@z,0),
      (NEWID(),'22222222-2222-2222-2222-222222222222','11111111-1111-1111-1111-111111111111',2,1200,'turn:synthetic-academy:1','2026-12-20','2026-12-20',@z,@z,0);
