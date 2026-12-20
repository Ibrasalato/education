#!/usr/bin/env bash
# Migration test of the academy management centre (LearnAcademyAdmin) on a throwaway local SQL Server in Docker.
# Never point it at production or demo.classti.com. Run from the folder holding classti-api and education.
# Needs Docker and the .NET SDK with dotnet-ef. The sa password is generated for this run only.
set -euo pipefail
PW="Tst$(openssl rand -hex 8)!a"
docker run -d --rm --name classti-sqltest --network host -e ACCEPT_EULA=Y -e MSSQL_SA_PASSWORD="$PW" mcr.microsoft.com/mssql/server:2022-latest >/dev/null
trap 'docker stop classti-sqltest >/dev/null' EXIT
until docker exec classti-sqltest /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P "$PW" -Q "select 1" >/dev/null 2>&1; do sleep 3; done
S() { docker exec -i classti-sqltest /opt/mssql-tools18/bin/sqlcmd -C -I -S localhost -U sa -P "$PW" -d ClasstiMigTest -h -1 -W "$@"; }
docker exec classti-sqltest /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P "$PW" -Q "CREATE DATABASE ClasstiMigTest"
export ConnectionStrings__GradeXDb="Server=localhost,1433;Database=ClasstiMigTest;User Id=sa;Password=$PW;TrustServerCertificate=True"
export JwtSettings__Key=design-time-only-key-0123456789abcdefghij
T=../education/docs/tests
cd classti-api && dotnet build GradeX -v q
EF="dotnet ef database update -p GradeX.Infrastrucure -s GradeX --no-build"
PREV=20261220125657_LearnMinutesLedger               # the release before the academy centre
$EF $PREV                                            # empty database -> previous release
S < $T/migration-seed.sql; S < $T/migration-academy-seed.sql   # synthetic learner, progress, subscription, class, balance
S < $T/migration-academy-snapshot.sql > /tmp/before.txt
$EF;          S < $T/migration-academy-snapshot.sql > /tmp/after.txt;  diff /tmp/before.txt /tmp/after.txt && echo "upgrade: data unchanged"
$EF;          echo "re-run: no-op"
$EF $PREV;    S < $T/migration-academy-snapshot.sql > /tmp/rolled.txt; diff /tmp/before.txt /tmp/rolled.txt && echo "rollback: data unchanged"
$EF;          S < $T/migration-academy-snapshot.sql > /tmp/again.txt;  diff /tmp/before.txt /tmp/again.txt && echo "upgrade again: data unchanged"
S < $T/migration-constraints.sql | tee /tmp/constraints.txt
S < $T/migration-academy-constraints.sql | tee -a /tmp/constraints.txt
! grep -q ALLOWED /tmp/constraints.txt && echo "constraints: all refused"
# Backup and restore: the upgraded database restored as a copy keeps every row.
docker exec classti-sqltest /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P "$PW" -Q "BACKUP DATABASE ClasstiMigTest TO DISK='/tmp/mig.bak' WITH INIT" >/dev/null
docker exec classti-sqltest /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P "$PW" -Q "RESTORE DATABASE ClasstiMigCopy FROM DISK='/tmp/mig.bak' WITH MOVE 'ClasstiMigTest' TO '/var/opt/mssql/data/copy.mdf', MOVE 'ClasstiMigTest_log' TO '/var/opt/mssql/data/copy_log.ldf'" >/dev/null
docker exec -i classti-sqltest /opt/mssql-tools18/bin/sqlcmd -C -I -S localhost -U sa -P "$PW" -d ClasstiMigCopy -h -1 -W < $T/migration-academy-snapshot.sql > /tmp/restored.txt
diff /tmp/before.txt /tmp/restored.txt && echo "backup + restore: data unchanged"
