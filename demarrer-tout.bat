@echo off
setlocal EnableExtensions
REM ============================================================================
REM  FleetPulse - lance backend, web-responsable et apps mobiles (Expo Go),
REM  chacun dans sa propre fenetre cmd. Relancable : arrete d'abord les
REM  instances precedentes (fenetres "FleetPulse - *" et ports utilises).
REM
REM  Usage :  demarrer-tout.bat          arrete puis relance tout
REM           demarrer-tout.bat stop     arrete tout
REM
REM  Docker (docs/DOCKER.md) : le script lance MySQL 3307, Redis 6379 et l'IA 8090 et attend
REM  que MySQL soit pret. Docker arrete = arret avec un message, jamais une autre base.
REM  Base de demo (outils\docker\etat-demo.sql) : vide, elle est remplie avec l'historique
REM  SIMULE de 120 jours ; deja remplie, elle n'est jamais effacee.
REM
REM  Variables surchargeables avant l'appel (set NOM=valeur) :
REM    DB_URL, DB_USER, DB_PASSWORD (autre MySQL, sans Docker ni controle de la base),
REM    JAVA25_HOME, BACKEND_XMX, APP_JWT_SECRET,
REM    SPRINT2_DONNEES_DEMO (false par defaut avec MySQL Docker, true sinon)
REM  Node.js 22.13+ requis (Expo SDK 58) : si celui du PATH est plus ancien, le script
REM  utilise celui de Program Files ou une version installee par nvm-windows.
REM  Secret JWT : genere une seule fois dans .secrets\jwt.txt (ignore par git).
REM ============================================================================

set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"

REM --- Sous-commandes executees dans chaque fenetre ---------------------------
if /i "%~1"==":backend"  goto :run_backend
if /i "%~1"==":web"      goto :run_web
if /i "%~1"==":mobile"   goto :run_mobile

if /i not "%~1"=="stop" goto :verifications
call :stop_all
echo Tout est arrete. ^(Docker : "docker compose stop" pour MySQL, Redis et l'IA^)
exit /b 0

REM --- Verifications (avant d'arreter quoi que ce soit) -------------------------
:verifications
cd /d "%ROOT%"
set "BASE_DOCKER="
set "ETAT="
set "NOUVELLE_BASE="
if not defined BACKEND_XMX set "BACKEND_XMX=512m"
echo.
echo === Verifications ===
call :find_java || exit /b 1
echo Java 25   : %JAVA25_HOME%
call :find_node || exit /b 1
for /f "delims=" %%V in ('node -v') do echo Node.js   : %%V

if not defined DB_URL goto :base_docker
echo MySQL     : base choisie par DB_URL ^(Docker et donnees de demo non verifies^)
goto :base_choisie
:base_docker
call :services_docker || exit /b 1
:base_choisie
if not defined DB_USER set "DB_USER=root"

call :port_listening 6379
if not errorlevel 1 (
    if not defined APP_REDIS_ACTIF set "APP_REDIS_ACTIF=true"
)
if /i "%APP_REDIS_ACTIF%"=="true" (echo Redis     : OK ^(port 6379^)) else (echo Redis     : absent - repli memoire/MySQL ^(docs/REDIS.md^))
call :port_listening 8090
if not errorlevel 1 (
    if not defined APP_IA_URL set "APP_IA_URL=http://localhost:8090"
)
if defined APP_IA_URL (echo IA        : %APP_IA_URL%) else (echo IA        : absente - regles Java)

echo.
echo === Arret des instances precedentes ===
call :stop_all
call :port_listening 8083
if not errorlevel 1 (
    echo [X] Le port 8083 est encore pris par un autre programme.
    echo     Si l'application tourne dans Docker : lancer-docker.bat stop, puis relancez ce script.
    exit /b 1
)

if not defined BASE_DOCKER goto :base_verifiee
echo.
echo === Base de demonstration ===
call :preparer_base || exit /b 1
:base_verifiee

if not exist "%ROOT%\web-responsable\node_modules" (
    echo Installation des dependances web-responsable...
    pushd "%ROOT%\web-responsable" && call npm install && popd
)
if not exist "%ROOT%\mobile\node_modules\expo-task-manager" (
    echo Installation des dependances mobile...
    pushd "%ROOT%\mobile" && call npm install && popd
)

echo.
echo === Lancement ===
start "FleetPulse - Backend"         cmd /k call "%~f0" :backend
start "FleetPulse - Web responsable" cmd /k call "%~f0" :web
start "FleetPulse - Mobile client"     cmd /k call "%~f0" :mobile client
start "FleetPulse - Mobile partenaire" cmd /k call "%~f0" :mobile partenaire
start "FleetPulse - Mobile livreur"    cmd /k call "%~f0" :mobile livreur

echo Attente du backend sur le port 8083 (max ~3 min)...
set /a ESSAIS=0
:wait_backend
call :port_listening 8083
if not errorlevel 1 goto :backend_up
set /a ESSAIS+=1
if %ESSAIS% geq 90 (
    echo [X] Le backend ne repond pas : l'erreur est dans la fenetre "FleetPulse - Backend".
    exit /b 1
)
timeout /t 2 /nobreak >nul
goto :wait_backend
:backend_up
echo Backend   : OK
if not "%ETAT%"=="PRETE" goto :summary
if not "%ADRESSES%"=="0" goto :sauvegarde
powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT%\outils\docker\adresse-demo.ps1"
if errorlevel 1 echo [!] Adresse Tunis Centre de client0001 non creee : l'ajouter dans l'app client.
:sauvegarde
if not defined NOUVELLE_BASE goto :summary
if exist "sauvegarde_demo.sql" (
    echo Sauvegarde existante conservee : sauvegarde_demo.sql ^(ancienne base^)
    goto :summary
)
%DC% exec -T -e MYSQL_PWD=%DB_PASSWORD% mysql mysqldump -uroot --single-transaction livraison > "sauvegarde_demo.sql"
if errorlevel 1 (
    del "sauvegarde_demo.sql" >nul 2>&1
    echo [!] Sauvegarde de la base impossible.
) else (
    echo Sauvegarde de la base : sauvegarde_demo.sql
)

:summary
echo.
echo ------------------------------------------------------------------
echo  Backend          http://localhost:8083   (Swagger : /swagger-ui.html)
echo  Web responsable  http://localhost:5173   admin@fleetpulse.tn / admin12345
echo  Mobile client    Expo Go, port 8081  (QR dans sa fenetre)
echo  Mobile partenaire Expo Go, port 8082
echo  Mobile livreur   Expo Go, port 8084
echo  Arreter tout :   demarrer-tout.bat stop
echo ------------------------------------------------------------------
exit /b 0


REM ============================================================================
:run_backend
title FleetPulse - Backend
if not defined JAVA25_HOME call :find_java || exit /b 1
set "JAVA_HOME=%JAVA25_HOME%"
set "PATH=%JAVA_HOME%\bin;%PATH%"
set "SPRING_DATASOURCE_URL=%DB_URL%"
set "SPRING_DATASOURCE_USERNAME=%DB_USER%"
set "SPRING_DATASOURCE_PASSWORD=%DB_PASSWORD%"
set "SPRING_PROFILES_ACTIVE=demo"
set "APP_DEMO_ENABLED=true"
if not defined SPRINT2_DONNEES_DEMO set "SPRINT2_DONNEES_DEMO=true"
call :secret_jwt || exit /b 1
set "CORS_ORIGINES=http://localhost:5173,http://127.0.0.1:5173,http://localhost:8081,http://localhost:8082,http://localhost:8084"
cd /d "%ROOT%\backend"
set "MVN=mvn"
where mvn >nul 2>&1 || set "MVN=mvnw.cmd"
echo Backend : %MVN% spring-boot:run  (JAVA_HOME=%JAVA_HOME%)
call %MVN% -DskipTests spring-boot:run "-Dspring-boot.run.jvmArguments=-Xms64m -Xmx%BACKEND_XMX%" "-Dspring-boot.run.arguments=--spring.jpa.show-sql=false"
echo.
echo [Backend arrete - code %errorlevel%]
exit /b

REM ============================================================================
:run_web
title FleetPulse - Web responsable
cd /d "%ROOT%\web-responsable"
call npm run dev
echo.
echo [Web responsable arrete - code %errorlevel%]
exit /b

REM ============================================================================
:run_mobile
title FleetPulse - Mobile %~2
cd /d "%ROOT%\mobile"
call npm run %~2
echo.
echo [Mobile %~2 arrete - code %errorlevel%]
exit /b

REM ============================================================================
REM  Docker pret, puis MySQL (obligatoire), Redis et IA (facultatifs : l'application a un repli)
:services_docker
set "DC=docker compose"
if not defined MYSQL_ROOT_PASSWORD set "MYSQL_ROOT_PASSWORD=fleetpulse"
REM Version des modeles ia\modeles\*.joblib, si l'image de l'IA doit etre construite
if not defined SKLEARN_VERSION set "SKLEARN_VERSION=1.9.1"
docker info >nul 2>&1
if not errorlevel 1 goto :docker_pret
tasklist /fi "imagename eq Docker Desktop.exe" 2>nul | findstr /i /c:"Docker Desktop.exe" >nul
if errorlevel 1 (
    echo [X] Docker Desktop n'est pas lance. Ouvrez-le puis relancez ce script.
    exit /b 1
)
echo Docker    : en cours de demarrage, attente ^(max 3 min^)...
set /a ESSAIS=0
:attente_docker
timeout /t 3 /nobreak >nul
docker info >nul 2>&1
if not errorlevel 1 goto :docker_pret
set /a ESSAIS+=1
if %ESSAIS% lss 60 goto :attente_docker
echo [X] Docker ne repond pas. Attendez "Engine running" dans Docker Desktop puis relancez ce script.
exit /b 1

:docker_pret
echo Docker    : OK
%DC% up -d --wait mysql
if errorlevel 1 (
    echo [X] MySQL ne demarre pas dans Docker ^(port 3307 pris ?^) : docker compose logs mysql
    exit /b 1
)
%DC% up -d --wait redis
if errorlevel 1 echo [!] Redis ne demarre pas : l'application continue sans lui.
%DC% up -d ia
if errorlevel 1 echo [!] Le service d'IA ne demarre pas : regles Java.
set "BASE_DOCKER=1"
set "DB_URL=jdbc:mysql://localhost:3307/livraison?useSSL=false&serverTimezone=UTC&allowPublicKeyRetrieval=true"
set "DB_USER=root"
set "DB_PASSWORD=%MYSQL_ROOT_PASSWORD%"
set "SQL=%DC% exec -T -e MYSQL_PWD=%MYSQL_ROOT_PASSWORD% mysql mysql -h127.0.0.1 -uroot"
REM Base simulee : pas de donnees de demo Sprint 2 en plus (doublon de "Chez Amira")
if not defined SPRINT2_DONNEES_DEMO set "SPRINT2_DONNEES_DEMO=false"
echo MySQL     : OK ^(Docker, port 3307^)
exit /b 0

REM ============================================================================
REM  Base prete pour la demo ? Vide : tables, historique simule, controle. Remplie : jamais effacee.
:preparer_base
set "TABLES="
call :compter "select count(*) from information_schema.tables where table_schema='livraison' and table_name in ('utilisateur','livraison','zone','produit','adresse_livraison','ecriture_ledger','closing','prospect')" TABLES
if not defined TABLES (
    echo [X] MySQL ne repond pas aux requetes : docker compose logs mysql
    exit /b 1
)
if not "%TABLES%"=="8" goto :base_neuve
call :lire_etat || exit /b 1
if not "%ETAT%"=="VIDE" goto :base_remplie

:base_neuve
echo Base vide : elle va etre remplie avec l'historique SIMULE de 120 jours ^(3 a 5 min^).
echo [1/4] Creation des tables et du compte admin par un premier demarrage du backend...
call :premier_demarrage || exit /b 1
call :lire_etat || exit /b 1
if not "%ETAT%"=="VIDE" goto :base_remplie
echo [2/4] Generation de l'historique simule ^(il finit hier^)...
docker compose -f docker-compose.yml -f docker-compose.complet.yml run --rm -T generateur >nul
if errorlevel 1 (
    echo [X] Generation impossible ^(voir ci-dessus^). Rien n'a ete charge : relancez ce script.
    exit /b 1
)
echo [3/4] Chargement dans MySQL ^(environ 1 min^)...
%SQL% livraison < "outils\donnees\sortie\seed_fleetpulse.sql"
if errorlevel 1 (
    echo [X] Chargement refuse ^(voir ci-dessus^). Il est annule en entier : la base reste vide.
    exit /b 1
)
echo [4/4] Controle : chaque ligne doit afficher trouve = attendu.
%SQL% -t livraison < "outils\donnees\sortie\verifier_seed.sql"
set "NOUVELLE_BASE=1"
call :lire_etat || exit /b 1

:base_remplie
if "%ETAT%"=="PRETE" goto :base_prete
echo [!] Base remplie mais INCOMPLETE pour la demo. Il manque : %MANQUE%.
echo     Elle n'est pas modifiee. Pour repartir d'une base de demo neuve ^(EFFACE tout^) :
echo       docker compose down -v
echo       demarrer-tout.bat
exit /b 0
:base_prete
echo Base      : prete pour la demo, %COMMANDES% commandes simulees jusqu'au %DERNIER%
if %AGE% lss 3 exit /b 0
echo [!] L'historique simule s'arrete il y a %AGE% jours : les derniers jours seront vides a l'ecran.
echo     Pour le regenerer jusqu'a hier ^(EFFACE la base actuelle, prospects trouves compris^) :
echo       docker compose down -v
echo       demarrer-tout.bat
exit /b 0

REM  Demarre le backend seul (Hibernate cree les tables), attend le compte admin, puis l'arrete
:premier_demarrage
set "SPRINT2_DONNEES_DEMO=false"
set "SPRINT6_DONNEES_DEMO=false"
set "SPRINT9_DONNEES_DEMO=false"
start "FleetPulse - Backend" /min cmd /k call "%~f0" :backend
set /a ESSAIS=0
:attente_admin
timeout /t 3 /nobreak >nul
set "ADMIN="
call :compter "select count(*) from livraison.utilisateur where email='admin@fleetpulse.tn'" ADMIN
if "%ADMIN%"=="1" goto :admin_cree
set /a ESSAIS+=1
if %ESSAIS% lss 80 goto :attente_admin
echo [X] Le backend n'a pas cree les tables : l'erreur est dans la fenetre "FleetPulse - Backend" ^(reduite^).
exit /b 1
:admin_cree
timeout /t 3 /nobreak >nul
call :stop_all
exit /b 0

REM  ETAT, COMMANDES, DERNIER, AGE, ADRESSES, MANQUE (outils\docker\etat-demo.sql)
:lire_etat
set "ETAT="
%SQL% -N -B livraison < "outils\docker\etat-demo.sql" > "%TEMP%\fleetpulse_etat.txt"
for /f "usebackq tokens=1-6 delims=;" %%A in ("%TEMP%\fleetpulse_etat.txt") do (
    set "ETAT=%%A"
    set "COMMANDES=%%B"
    set "DERNIER=%%C"
    set "AGE=%%D"
    set "ADRESSES=%%E"
    set "MANQUE=%%F"
)
del "%TEMP%\fleetpulse_etat.txt" >nul 2>&1
if defined ETAT exit /b 0
echo [X] Etat de la base illisible ^(outils\docker\etat-demo.sql^).
exit /b 1

REM  Valeur d'une requete SQL dans une variable : call :compter "requete" NOM
:compter
REM (fichier temporaire : dans "for /f", cmd remplacerait le "=" de MYSQL_PWD=... par une espace)
set "%~2="
%SQL% -N -B -e "%~1" > "%TEMP%\fleetpulse_compte.txt" 2>nul
set /p "%~2=" < "%TEMP%\fleetpulse_compte.txt"
del "%TEMP%\fleetpulse_compte.txt" >nul 2>&1
exit /b 0

REM ============================================================================
:find_java
if defined JAVA25_HOME if exist "%JAVA25_HOME%\bin\java.exe" exit /b 0
for /d %%D in ("%ROOT%\.tmp\jdk25\jdk-25*") do (
    if exist "%%~D\bin\java.exe" set "JAVA25_HOME=%%~D"
)
if defined JAVA25_HOME exit /b 0
if defined JAVA_HOME (
    "%JAVA_HOME%\bin\java.exe" -version 2>&1 | findstr /r /c:"version .25" >nul && (set "JAVA25_HOME=%JAVA_HOME%" & exit /b 0)
)
echo [X] Java 25 introuvable. Definir JAVA25_HOME vers un JDK 25 puis relancer.
exit /b 1

REM ============================================================================
REM  Node.js 22.13+ : celui du PATH, sinon Program Files, sinon nvm-windows (NVM_HOME)
:find_node
set "NODE_DIR="
call :node_ok node && exit /b 0
call :node_ok "%ProgramFiles%\nodejs\node.exe" && set "NODE_DIR=%ProgramFiles%\nodejs"
if defined NODE_DIR goto :node_found
if not defined NVM_HOME goto :node_found
for /d %%D in ("%NVM_HOME%\v2*") do call :node_ok "%%~D\node.exe" && set "NODE_DIR=%%~D"
:node_found
if not defined NODE_DIR (
    echo [X] Node.js 22.13 ou plus requis ^(Expo SDK 58^). Installez Node 24 LTS ou faites "nvm use 24".
    exit /b 1
)
set "PATH=%NODE_DIR%;%PATH%"
exit /b 0

REM errorlevel 0 si le node.exe %1 est en version 22.13 ou plus
:node_ok
set "NODE_MAJ=" & set "NODE_MIN="
for /f "tokens=1,2 delims=v." %%A in ('"%~1" -v 2^>nul') do (set "NODE_MAJ=%%A" & set "NODE_MIN=%%B")
if not defined NODE_MAJ exit /b 1
if %NODE_MAJ% gtr 22 exit /b 0
if %NODE_MAJ% equ 22 if %NODE_MIN% geq 13 exit /b 0
exit /b 1

REM ============================================================================
:port_listening
REM errorlevel 0 si le port %1 est en ecoute
netstat -ano -p tcp | findstr /r /c:":%~1 .*LISTENING" >nul
exit /b %errorlevel%

REM ============================================================================
:stop_all
REM 1) fenetres ouvertes par ce script (et tout leur arbre de processus)
for %%T in ("Backend" "Web responsable" "Mobile client" "Mobile partenaire" "Mobile livreur") do (
    taskkill /f /t /fi "WINDOWTITLE eq FleetPulse - %%~T*" >nul 2>&1
)
REM 2) tout ce qui occupe encore les ports de l'application (instances lancees autrement)
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ports = 8083,5173,8081,8082,8084;" ^
  "Get-NetTCPConnection -State Listen -LocalPort $ports -ErrorAction SilentlyContinue |" ^
  " Select-Object -ExpandProperty OwningProcess -Unique | Where-Object { $_ -gt 4 } |" ^
  " ForEach-Object { $p = Get-CimInstance Win32_Process -Filter \"ProcessId=$_\";" ^
  "  if ($p -and $p.Name -in 'java.exe','node.exe') {" ^
  "   $parent = Get-CimInstance Win32_Process -Filter \"ProcessId=$($p.ParentProcessId)\";" ^
  "   Write-Host ('  arret ' + $p.Name + ' PID ' + $_);" ^
  "   & taskkill.exe /f /t /pid $_ 2>$null | Out-Null;" ^
  "   if ($parent -and $parent.Name -in 'java.exe','node.exe') { & taskkill.exe /f /t /pid $parent.ProcessId 2>$null | Out-Null } } }"
REM laisse aux ports le temps de se liberer
timeout /t 2 /nobreak >nul
exit /b 0

REM ============================================================================
REM  Secret JWT : variable APP_JWT_SECRET, sinon .secrets\jwt.txt (cree au premier lancement)
:secret_jwt
if defined APP_JWT_SECRET exit /b 0
if not exist "%ROOT%\.secrets" mkdir "%ROOT%\.secrets"
if not exist "%ROOT%\.secrets\jwt.txt" powershell -NoProfile -Command "$b = New-Object byte[] 48; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b) | Set-Content -NoNewline -Encoding ascii '%ROOT%\.secrets\jwt.txt'"
set /p APP_JWT_SECRET=<"%ROOT%\.secrets\jwt.txt"
if not defined APP_JWT_SECRET (
    echo [X] Secret JWT introuvable : definissez APP_JWT_SECRET ^(32 caracteres minimum^).
    exit /b 1
)
exit /b 0
