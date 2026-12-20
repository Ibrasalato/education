-- What the database itself refuses in the hours ledger and the catalogue (synthetic rows, rolled back at the end).
-- Each refused statement prints "REFUSED"; an "ALLOWED" line fails the test.
SET NOCOUNT ON; SET XACT_ABORT OFF;
BEGIN TRAN;
DECLARE @z uniqueidentifier='00000000-0000-0000-0000-000000000000', @st uniqueidentifier=NEWID(), @b uniqueidentifier=NEWID(),
        @p uniqueidentifier=NEWID(), @v uniqueidentifier=NEWID(), @s uniqueidentifier=NEWID();
INSERT LearnMinuteBalances(Id,StudentId,SourceKey,Source,GrantedSeconds,UsedSeconds,HeldSeconds,Frozen,Version,Created,CreatedById,LastModifiedById,IsDeleted)
VALUES(@b,@st,'hours:synthetic',4,2700,0,0,0,0,'2026-12-20',@z,@z,0);
BEGIN TRY UPDATE LearnMinuteBalances SET HeldSeconds=2701 WHERE Id=@b; PRINT 'ALLOWED held > granted'; END TRY BEGIN CATCH PRINT 'REFUSED held > granted'; END CATCH;
BEGIN TRY UPDATE LearnMinuteBalances SET HeldSeconds=1500, UsedSeconds=1500 WHERE Id=@b; PRINT 'ALLOWED used + held > granted'; END TRY BEGIN CATCH PRINT 'REFUSED used + held > granted (two classes on the same time)'; END CATCH;
BEGIN TRY UPDATE LearnMinuteBalances SET HeldSeconds=-1 WHERE Id=@b; PRINT 'ALLOWED held < 0'; END TRY BEGIN CATCH PRINT 'REFUSED held < 0'; END CATCH;
UPDATE LearnMinuteBalances SET HeldSeconds=2700 WHERE Id=@b; PRINT 'ok a class holding exactly the whole balance';
INSERT LearnMinuteHolds(Id,BalanceId,SessionId,StudentId,BookedSeconds,HeldSeconds,UsedSeconds,Status,At,ExpiresAt,Version,Created,CreatedById,LastModifiedById,IsDeleted)
VALUES(NEWID(),@b,@s,@st,2700,2700,0,1,'2026-12-20','2026-12-20',0,'2026-12-20',@z,@z,0);
BEGIN TRY INSERT LearnMinuteHolds(Id,BalanceId,SessionId,StudentId,BookedSeconds,HeldSeconds,UsedSeconds,Status,At,ExpiresAt,Version,Created,CreatedById,LastModifiedById,IsDeleted)
          VALUES(NEWID(),@b,@s,@st,2700,2700,0,1,'2026-12-20','2026-12-20',0,'2026-12-20',@z,@z,0); PRINT 'ALLOWED two open holds of one class'; END TRY
BEGIN CATCH PRINT 'REFUSED two open holds of one class'; END CATCH;
INSERT LearnProducts(Id,Code,Country,Kind,Status,SortOrder,Version,Created,CreatedById,LastModifiedById,IsDeleted) VALUES(@p,'synthetic',1,1,0,1,0,'2026-12-20',@z,@z,0);
BEGIN TRY INSERT LearnProducts(Id,Code,Country,Kind,Status,SortOrder,Version,Created,CreatedById,LastModifiedById,IsDeleted) VALUES(NEWID(),'synthetic',1,1,0,1,0,'2026-12-20',@z,@z,0);
          PRINT 'ALLOWED two packages with one code in a market'; END TRY BEGIN CATCH PRINT 'REFUSED two packages with one code in a market'; END CATCH;
BEGIN TRY INSERT LearnProductVersions(Id,ProductId,VersionNo,Status,NameAr,NameEn,Seconds,Price,Currency,NoExpiry,ContentAccess,AutoRenew,PolicyCode,CreatedBy,Created,CreatedById,LastModifiedById,IsDeleted)
          VALUES(NEWID(),@p,1,1,N'س','x',3600,-1,'EGP',0,1,0,'hours-v1','t','2026-12-20',@z,@z,0); PRINT 'ALLOWED a negative price'; END TRY
BEGIN CATCH PRINT 'REFUSED a negative price'; END CATCH;
INSERT LearnProductVersions(Id,ProductId,VersionNo,Status,NameAr,NameEn,Seconds,Price,Currency,NoExpiry,ContentAccess,AutoRenew,PolicyCode,CreatedBy,Created,CreatedById,LastModifiedById,IsDeleted)
VALUES(@v,@p,1,1,N'س','x',3600,49,'EGP',0,1,0,'hours-v1','t','2026-12-20',@z,@z,0);
BEGIN TRY INSERT LearnProductVersions(Id,ProductId,VersionNo,Status,NameAr,NameEn,Seconds,Price,Currency,NoExpiry,ContentAccess,AutoRenew,PolicyCode,CreatedBy,Created,CreatedById,LastModifiedById,IsDeleted)
          VALUES(NEWID(),@p,1,1,N'س','x',3600,59,'EGP',0,1,0,'hours-v1','t','2026-12-20',@z,@z,0); PRINT 'ALLOWED two versions with one number'; END TRY
BEGIN CATCH PRINT 'REFUSED two versions with one number (price history kept)'; END CATCH;
BEGIN TRY DELETE FROM LearnProducts WHERE Id=@p; PRINT 'ALLOWED deleting a package with versions'; END TRY BEGIN CATCH PRINT 'REFUSED deleting a package with versions'; END CATCH;
BEGIN TRY INSERT LearnOffers(Id,ProductId,Country,NameAr,NameEn,Kind,Value,TimeZone,Status,MaxUses,Uses,Stackable,Version,Created,CreatedById,LastModifiedById,IsDeleted)
          VALUES(NEWID(),@p,1,N'ع','o',1,1299,'Africa/Cairo',1,10,11,0,0,'2026-12-20',@z,@z,0); PRINT 'ALLOWED an offer used past its limit'; END TRY
BEGIN CATCH PRINT 'REFUSED an offer used past its limit'; END CATCH;
INSERT LearnPurchases(Id,StudentId,GuardianUserId,ProductId,ProductVersionId,Kind,Country,Status,IdempotencyKey,BasePrice,Discount,FinalPrice,Currency,Seconds,NoExpiry,ContentAccess,PolicyCode,TermsJson,CreatedAt,QuoteExpiresAt,Simulated,RefundAmount,Version,Created,CreatedById,LastModifiedById,IsDeleted)
VALUES(NEWID(),@st,'g',@p,@v,1,1,2,'synthetic-key-1',49,0,49,'EGP',3600,0,1,'hours-v1','{}','2026-12-20','2026-12-20',1,0,0,'2026-12-20',@z,@z,0);
BEGIN TRY INSERT LearnPurchases(Id,StudentId,GuardianUserId,ProductId,ProductVersionId,Kind,Country,Status,IdempotencyKey,BasePrice,Discount,FinalPrice,Currency,Seconds,NoExpiry,ContentAccess,PolicyCode,TermsJson,CreatedAt,QuoteExpiresAt,Simulated,RefundAmount,Version,Created,CreatedById,LastModifiedById,IsDeleted)
          VALUES(NEWID(),@st,'g',@p,@v,1,1,2,'synthetic-key-1',49,0,49,'EGP',3600,0,1,'hours-v1','{}','2026-12-20','2026-12-20',1,0,0,'2026-12-20',@z,@z,0); PRINT 'ALLOWED the same purchase twice'; END TRY
BEGIN CATCH PRINT 'REFUSED the same purchase twice (one key)'; END CATCH;
BEGIN TRY INSERT LearnPurchases(Id,StudentId,GuardianUserId,ProductId,ProductVersionId,Kind,Country,Status,IdempotencyKey,BasePrice,Discount,FinalPrice,Currency,Seconds,NoExpiry,ContentAccess,PolicyCode,TermsJson,CreatedAt,QuoteExpiresAt,Simulated,RefundAmount,Version,Created,CreatedById,LastModifiedById,IsDeleted)
          VALUES(NEWID(),@st,'g',@p,@v,1,1,2,'synthetic-key-2',49,0,49,'EGP',3600,0,1,'hours-v1','{}','2026-12-20','2026-12-20',1,50,0,'2026-12-20',@z,@z,0); PRINT 'ALLOWED a refund above the price'; END TRY
BEGIN CATCH PRINT 'REFUSED a refund above the price'; END CATCH;
BEGIN TRY INSERT LearnProviderEligibilities(Id,Provider,[Function],Status,WrittenConfirmation,ZdrApproved,Created,CreatedById,LastModifiedById,IsDeleted)
          VALUES(NEWID(),'gemini','learner-text',1,0,0,'2026-12-20',@z,@z,0); PRINT 'ALLOWED a provider opened to children without a written confirmation'; END TRY
BEGIN CATCH PRINT 'REFUSED a provider opened to children without a written confirmation'; END CATCH;
ROLLBACK;
