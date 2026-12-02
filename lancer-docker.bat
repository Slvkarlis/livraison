@echo off
setlocal EnableExtensions
REM ============================================================================
REM  FleetPulse - TOUT dans Docker, pour une machine qui n'a que Docker Desktop
REM  (ni Java, ni Node, ni Python). MySQL, Redis, IA, backend, web responsable et
REM  les 3 serveurs Expo tournent en conteneurs :
REM  docker-compose.yml + docker-compose.complet.yml (docs/DOCKER.md).
REM
REM  Usage :  lancer-docker.bat          construit, prepare la base si elle est vide, lance tout
REM           lancer-docker.bat stop     arrete tout (les donnees restent)
REM           lancer-docker.bat reset    EFFACE la base puis repart de zero (confirmation demandee)
REM
REM  Premiere fois : 15 a 30 minutes (images a telecharger et a construire).
REM  Base vide : tables creees par un premier demarrage du backend, historique
REM  SIMULE de 120 jours genere (outils/donnees), charge puis controle, adresse
REM  Tunis Centre du client de demo, sauvegarde sauvegarde_demo.sql (si absente).
REM  Modeles d'IA : ia\modeles\modele_*.joblib, sinon extraits de
REM  FleetPulse_resultats.zip pose a la racine du projet.
REM  Variables facultatives (set NOM=valeur avant l'appel) :
REM    LAN_IP         IP du PC sur le Wi-Fi des telephones (detectee sinon)
REM    SANS_FENETRES  =1 : n'ouvre ni le navigateur ni les fenetres des QR
REM ============================================================================

cd /d "%~dp0"
set "ROOT=%CD%"
set "DC=docker compose -f docker-compose.yml -f docker-compose.complet.yml"
set "SQL=%DC% exec -T -e MYSQL_PWD=fleetpulse mysql mysql -uroot"
set "SKLEARN_VERSION=1.9.1"

docker info >nul 2>&1
if errorlevel 1 (
    echo [X] Docker ne repond pas. Lancez Docker Desktop, attendez "Engine running", puis relancez.
    exit /b 1
)
call :secret_jwt || exit /b 1
call :ip_reseau

if /i "%~1"=="stop" (
    %DC% stop
    echo Tout est arrete. Les donnees restent dans les volumes Docker.
    exit /b 0
)

if /i not "%~1"=="reset" goto :apres_reset
echo.
echo [!] La base MySQL et Redis vont etre EFFACES puis recrees avec les donnees simulees.
set "REPONSE="
set /p "REPONSE=Taper OUI pour continuer : "
if /i not "%REPONSE%"=="OUI" (
    echo Annule.
    exit /b 1
)
%DC% down -v
:apres_reset

echo.
echo === 1/5 Verifications ===
echo IP du PC pour les telephones : %LAN_IP%
call :modeles
call :ports_libres || exit /b 1

echo.
echo === 2/5 Construction des images (premiere fois : 15 a 30 min) ===
%DC% build
if errorlevel 1 (
    echo [X] Construction impossible : voir les messages ci-dessus ^(connexion Internet ?^).
    exit /b 1
)

echo.
echo === 3/5 MySQL, Redis et service d'IA ===
%DC% up -d --wait mysql redis ia
if errorlevel 1 (
    echo [X] MySQL, Redis ou l'IA ne demarrent pas : %DC% logs mysql redis ia
    exit /b 1
)

echo.
echo === 4/5 Base de donnees ===
call :compter "select count(*) from information_schema.tables where table_schema='livraison'" TABLES
if not "%TABLES%"=="0" goto :tables_ok
echo Base vide : creation des tables par un premier demarrage du backend ^(1 a 2 min^)...
%DC% up -d --wait backend
if errorlevel 1 (
    echo [X] Le backend ne demarre pas : %DC% logs backend
    exit /b 1
)
%DC% stop backend
:tables_ok
call :compter "select count(*) from livraison.livraison" COMMANDES
if not defined COMMANDES (
    echo [X] Table des commandes introuvable : %DC% logs backend
    exit /b 1
)
if not "%COMMANDES%"=="0" (
    echo Base deja remplie : %COMMANDES% commandes. ^(lancer-docker.bat reset pour repartir de zero^)
    goto :lancer
)
set "NOUVELLE_BASE=1"
echo Generation de l'historique SIMULE de 120 jours ^(il finit hier^)...
%DC% run --rm generateur
if errorlevel 1 (
    echo [X] Generation des donnees impossible.
    exit /b 1
)
echo Chargement dans MySQL ^(environ 1 min^)...
%SQL% livraison < "outils\donnees\sortie\seed_fleetpulse.sql"
if errorlevel 1 (
    echo [X] Chargement des donnees impossible.
    exit /b 1
)
echo Controle : chaque ligne doit afficher trouve = attendu.
%SQL% -t livraison < "outils\donnees\sortie\verifier_seed.sql"

:lancer
echo.
echo === 5/5 Lancement de l'application ===
%DC% up -d --wait backend web mobile-client mobile-partenaire mobile-livreur
if errorlevel 1 (
    echo [X] Un service ne demarre pas : %DC% ps   puis   %DC% logs ^<service^>
    exit /b 1
)
if not defined NOUVELLE_BASE goto :resume
powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT%\outils\docker\adresse-demo.ps1"
if exist "sauvegarde_demo.sql" (
    echo Sauvegarde existante conservee : sauvegarde_demo.sql
) else (
    %DC% exec -T -e MYSQL_PWD=fleetpulse mysql mysqldump -uroot --single-transaction livraison > "sauvegarde_demo.sql"
    echo Sauvegarde de la base de demo : sauvegarde_demo.sql
)

:resume
echo.
echo ------------------------------------------------------------------
echo  FleetPulse tourne dans Docker. Donnees SIMULEES ^(120 jours^).
echo  Web responsable   http://localhost:5173   admin@fleetpulse.tn / admin12345
echo  Swagger           http://localhost:8083/swagger-ui.html
echo  Apps mobiles      Expo Go, telephone sur le meme Wi-Fi que ce PC ^(%LAN_IP%^)
echo                    client 8081, partenaire 8082, coursier 8084 : QR dans leurs fenetres
echo  Comptes simules   client0001@demo.fleetpulse.tn, chezamira@partenaire.fleetpulse.tn,
echo                    karim.bouaziz@livreur.fleetpulse.tn ^(mot de passe admin12345^)
echo  Revoir un QR      %DC% logs -f mobile-client
echo  Restaurer la base %SQL% livraison ^< sauvegarde_demo.sql
echo  Tout arreter      lancer-docker.bat stop
echo ------------------------------------------------------------------
if defined SANS_FENETRES exit /b 0
start "FleetPulse - QR client (8081)"     cmd /k %DC% logs -f --tail 60 mobile-client
start "FleetPulse - QR partenaire (8082)" cmd /k %DC% logs -f --tail 60 mobile-partenaire
start "FleetPulse - QR coursier (8084)"   cmd /k %DC% logs -f --tail 60 mobile-livreur
start "" http://localhost:5173
exit /b 0

REM ============================================================================
REM  Valeur d'une requete SQL dans une variable : call :compter "requete" NOM
:compter
REM (fichier temporaire : dans "for /f", cmd remplacerait le "=" de MYSQL_PWD=... par une espace)
set "%~2="
%SQL% -N -B -e "%~1" > "%TEMP%\fleetpulse_compte.txt" 2>nul
set /p "%~2=" < "%TEMP%\fleetpulse_compte.txt"
del "%TEMP%\fleetpulse_compte.txt" >nul 2>&1
exit /b 0

REM ============================================================================
REM  Secret JWT : genere une seule fois dans .secrets\jwt.txt (ignore par git)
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

REM ============================================================================
REM  IP du PC sur le reseau des telephones (carte avec passerelle par defaut)
:ip_reseau
if defined LAN_IP exit /b 0
for /f "usebackq delims=" %%I in (`powershell -NoProfile -Command "@(Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } | ForEach-Object { $_.IPv4Address.IPAddress }) | Select-Object -First 1"`) do set "LAN_IP=%%I"
if defined LAN_IP exit /b 0
set "LAN_IP=127.0.0.1"
echo [!] Aucune IP reseau detectee : les telephones ne pourront pas se connecter ^(set LAN_IP=...^).
exit /b 0

REM ============================================================================
REM  Modeles d'IA entraines (zip FleetPulse_resultats, dossier 2_modeles_integration)
:modeles
if exist "ia\modeles\modele_eta.joblib" if exist "ia\modeles\modele_demande.joblib" if exist "ia\modeles\modele_prospection.joblib" (
    echo Modeles d'IA : presents dans ia\modeles
    exit /b 0
)
if not exist "FleetPulse_resultats.zip" (
    echo [!] Modeles d'IA absents et FleetPulse_resultats.zip introuvable a la racine :
    echo     le service d'IA tournera avec ses modeles de repli ^(simules^).
    exit /b 0
)
echo Modeles d'IA : extraction de FleetPulse_resultats.zip...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$d = Join-Path $env:TEMP 'fleetpulse_zip'; if (Test-Path $d) { Remove-Item -Recurse -Force $d }; Expand-Archive -LiteralPath 'FleetPulse_resultats.zip' -DestinationPath $d; New-Item -ItemType Directory -Force 'ia\modeles' | Out-Null; Get-ChildItem $d -Recurse -Filter 'modele_*.joblib' | Where-Object { $_.Directory.Name -eq '2_modeles_integration' } | Copy-Item -Destination 'ia\modeles' -Force; Remove-Item -Recurse -Force $d"
if exist "ia\modeles\modele_demande.joblib" (
    echo Modeles d'IA : copies dans ia\modeles
) else (
    echo [!] Modeles introuvables dans le zip : le service d'IA tournera avec ses modeles de repli.
)
exit /b 0

REM ============================================================================
REM  Ports de l'application occupes par un programme hors Docker (backend ou web
REM  lances par demarrer-tout.bat, MySQL de WAMP...) : Docker ne pourrait pas les prendre.
:ports_libres
set "OCCUPE="
for /f "usebackq delims=" %%P in (`powershell -NoProfile -Command "Get-NetTCPConnection -State Listen -LocalPort 3307,6379,8090,8083,5173,8081,8082,8084 -ErrorAction SilentlyContinue | ForEach-Object { $p = Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue; if ($p -and $p.ProcessName -notmatch '^(com\.docker|docker|wslrelay|vpnkit|vmmem)') { '{0} ({1})' -f $_.LocalPort, $p.ProcessName } } | Sort-Object -Unique"`) do (
    echo [X] Port %%P deja utilise hors Docker.
    set "OCCUPE=1"
)
if not defined OCCUPE exit /b 0
echo     Arretez ces programmes ^(par exemple "demarrer-tout.bat stop"^) puis relancez.
exit /b 1
