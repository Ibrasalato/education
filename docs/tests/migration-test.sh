#!/usr/bin/env bash
# Migration test of the academy (minutes bank, LearnStartJourney, LearnMinutesLedger) on a throwaway local SQL Server.
# Never point it at production or demo.classti.com. Run from the folder holding classti-api and education.
# Needs Docker and the .NET SDK with dotnet-ef. The sa password is generated for this run only.
set -euo pipefail
PW="Tst$(openssl rand -hex 8)!a"
docker run -d --rm --name classti-sqltest -p 1433:1433 -e ACCEPT_EULA=Y -e MSSQL_SA_PASSWORD="$PW" mcr.microsoft.com/mssql/server:2022-latest >/dev/null
trap 'docker stop classti-sqltest >/dev/null' EXIT
until docker exec classti-sqltest /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P "$PW" -Q "select 1" >/dev/null 2>&1; do sleep 3; done
S() { docker exec -i classti-sqltest /opt/mssql-tools18/bin/sqlcmd -C -I -S localhost -U sa -P "$PW" -d ClasstiMigTest -h -1 -W "$@"; }
docker exec classti-sqltest /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P "$PW" -Q "CREATE DATABASE ClasstiMigTest"
export ConnectionStrings__GradeXDb="Server=localhost,1433;Database=ClasstiMigTest;User Id=sa;Password=$PW;TrustServerCertificate=True"
export JwtSettings__Key=design-time-only-key-0123456789abcdefghij
cd classti-api && dotnet build GradeX -v q
EF="dotnet ef database update -p GradeX.Infrastrucure -s GradeX --no-build"
PREV=20261220080909_LearnTeacherPerception          # the release before the minutes bank
$EF $PREV                                             # empty database -> previous release
S < ../education/docs/tests/migration-seed.sql        # synthetic student, progress, active subscription, live class
S < ../education/docs/tests/migration-snapshot.sql > /tmp/before.txt
$EF;              S < ../education/docs/tests/migration-snapshot.sql > /tmp/after.txt;   diff /tmp/before.txt /tmp/after.txt && echo "upgrade: data unchanged"
$EF;              echo "re-run: no-op"
$EF $PREV;        S < ../education/docs/tests/migration-snapshot.sql > /tmp/rolled.txt;  diff /tmp/before.txt /tmp/rolled.txt && echo "rollback: data unchanged"
$EF;              S < ../education/docs/tests/migration-snapshot.sql > /tmp/again.txt;   diff /tmp/before.txt /tmp/again.txt && echo "upgrade again: data unchanged"
S < ../education/docs/tests/migration-constraints.sql | tee /tmp/constraints.txt   # what the database itself refuses
! grep -q ALLOWED /tmp/constraints.txt && echo "constraints: all refused"
S -Q "SET NOCOUNT ON; select Kind, ValidDays, LiveMinutes from LearnPlans; select IsTrial, PackSubscriptionId, Metered, BilledSeconds, Status from LearnLiveSessions; select count(*) from LearnMinuteBalances; select FreeClassUsedAt from LearnLearnerProfiles"
