# Cree l'adresse Tunis Centre du client de demonstration (docs/SOUTENANCE.md §3.3), si elle n'existe pas.
# Appele par lancer-docker.bat apres le chargement de la base simulee. Mot de passe des comptes simules = celui de l'admin.
param(
    [string]$Api = 'http://localhost:8083',
    [string]$Email = 'client0001@demo.fleetpulse.tn',
    [string]$MotDePasse = 'admin12345'
)
$ErrorActionPreference = 'Stop'
$utf8 = [Text.Encoding]::UTF8
$connexion = @{ email = $Email; motDePasse = $MotDePasse } | ConvertTo-Json -Compress
$jeton = (Invoke-RestMethod -Method Post -Uri "$Api/api/auth/login" -ContentType 'application/json; charset=utf-8' `
    -Body $utf8.GetBytes($connexion)).token
$entetes = @{ Authorization = "Bearer $jeton" }
# PowerShell 5.1 renvoie un tableau vide comme un element : ne compter que les adresses avec un identifiant
$existantes = @(Invoke-RestMethod -Uri "$Api/api/adresses" -Headers $entetes | ForEach-Object { $_ } | Where-Object { $_.id })
if ($existantes.Count -gt 0) {
    Write-Host "Adresse du client de demonstration : deja presente."
    exit 0
}
$adresse = @{ libelle = 'Tunis Centre'; adresse = 'Avenue Habib Bourguiba, Tunis Centre'; latitude = 36.8008; longitude = 10.1815 } |
    ConvertTo-Json -Compress
Invoke-RestMethod -Method Post -Uri "$Api/api/adresses" -Headers $entetes -ContentType 'application/json; charset=utf-8' `
    -Body $utf8.GetBytes($adresse) | Out-Null
Write-Host "Adresse du client de demonstration : Avenue Habib Bourguiba, Tunis Centre (creee)."
