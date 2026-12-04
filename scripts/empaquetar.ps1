$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
$projectDirectory = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$destination = Join-Path $projectDirectory 'YulisaSpa-entrega.zip'
if (Test-Path -LiteralPath $destination) {
    throw 'Ya existe YulisaSpa-entrega.zip. Conserva o renombra esa entrega antes de generar otra.'
}
$allowedRoots = @('frontend', 'backend', 'lia-service', 'database', 'qa', 'scripts', 'docs', 'tasks')
$allowedFiles = @('README.md', 'AGENTS.md', 'PROGRESO.md', 'RELEVO.md', '.gitignore', '.dockerignore', '.env.example', 'compose.yaml', 'database/seeds/YulisaSpaDB_Docker_Demo.sql')
$stream = [IO.File]::Open($destination, [IO.FileMode]::CreateNew)
$archive = [IO.Compression.ZipArchive]::new($stream, [IO.Compression.ZipArchiveMode]::Create)
try {
    $files = @(foreach ($directory in $allowedRoots) { Get-ChildItem -LiteralPath (Join-Path $projectDirectory $directory) -File -Recurse })
    $files += @(foreach ($file in $allowedFiles) { Get-Item -LiteralPath (Join-Path $projectDirectory $file) })
    foreach ($file in $files) {
        $relative = $file.FullName.Substring($projectDirectory.Length + 1).Replace('\', '/')
        if ($relative -match '(^|/)(node_modules|__pycache__|uploads|\.demo-data|\.tienda|\.venv)(/|$)' -or
            $file.Name -match '^\.env' -and $file.Name -ne '.env.example' -or
            $file.Extension -in '.zip', '.log', '.pyc', '.tmp') { continue }
        $entry = $archive.CreateEntry($relative, [IO.Compression.CompressionLevel]::Optimal)
        $inputStream = $file.OpenRead()
        $outputStream = $entry.Open()
        try { $inputStream.CopyTo($outputStream) } finally { $inputStream.Dispose(); $outputStream.Dispose() }
    }
} finally { $archive.Dispose(); $stream.Dispose() }
$check = [IO.Compression.ZipFile]::OpenRead($destination)
try {
    if ($check.Entries.FullName -match '(^|/)\.env(\.demo)?$|node_modules/|__pycache__/|uploads/|\.demo-data/') {
        throw 'El paquete contiene un archivo excluido.'
    }
    Write-Output "Paquete verificado con $($check.Entries.Count) archivos."
} finally { $check.Dispose() }
