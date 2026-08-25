$ErrorActionPreference = 'Stop'

$mysqlHome = 'C:\Program Files\MySQL\MySQL Server 26.7'
$mysqlBin = Join-Path $mysqlHome 'bin'
$mysqlExe = Join-Path $mysqlBin 'mysql.exe'
$mysqldExe = Join-Path $mysqlBin 'mysqld.exe'
$scriptSql = Join-Path (Get-Location) 'setup-database.sql'

if (-not (Test-Path $mysqldExe)) {
    throw "MySQL server binary not found at $mysqldExe"
}

$env:Path = "$mysqlBin;$env:Path"

$serviceCandidates = @('MySQL', 'MySQL80', 'MySQL84', 'MySQL57')
$serviceName = $null
foreach ($candidate in $serviceCandidates) {
    $svc = Get-Service -Name $candidate -ErrorAction SilentlyContinue
    if ($svc) {
        $serviceName = $candidate
        break
    }
}

if (-not $serviceName) {
    Write-Host "No MySQL Windows service detected. Installing service 'MySQL'..."
    & $mysqldExe --install MySQL --defaults-file="$mysqlHome\my.ini"
    $serviceName = 'MySQL'
}

$svcState = Get-Service -Name $serviceName -ErrorAction SilentlyContinue
if (-not $svcState) {
    throw "MySQL service '$serviceName' is not available after install. Check MySQL installation."
}

if ($svcState.Status -ne 'Running') {
    Write-Host "Starting MySQL service '$serviceName'..."
    Start-Service -Name $serviceName
}

Write-Host "MySQL service is running."
Write-Host ""
Write-Host "Now run the database setup script from the repo root:"
Write-Host "  Get-Content .\setup-database.sql | & '$mysqlExe' -u root -p"
Write-Host ""
Write-Host "If you are prompted for a password, use the MySQL root password for your machine."
Write-Host "If root login is configured without a password, press Enter at the prompt."
Write-Host ""
Write-Host "After that, start the API with:"
Write-Host "  cd .\apps\api"
Write-Host "  npm install"
Write-Host "  npx prisma generate"
Write-Host "  npx prisma migrate dev"
Write-Host "  npx prisma db seed"
Write-Host "  npm run start:dev"
Write-Host ""
Write-Host "Then start the app from the repo root:"
Write-Host "  npm run dev"
Write-Host ""
Write-Host "Super User login: superuser@gruma.co.zw / GrumaAdmin123!"
