# Run with PowerShell: & .\install.ps1 [--source DIRECTORY] [--] [CLI arguments]
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$nodeVersion = '24.23.0'
# A release writes its version and the SHA-256 of its package into the copy it publishes.
$kitVersion = ''
$kitDigest = ''
$releases = 'https://github.com/pathbit/AgentModelKit/releases'
$runtimeStage = $null
$sourceStage = $null
$exitCode = 1
$originalPath = $env:Path

function Receive-File([string] $Url, [string] $OutputPath, [int] $Redirects = 0) {
    $originalProtocol = [Net.ServicePointManager]::SecurityProtocol
    try {
        if ($PSVersionTable.PSVersion.Major -le 5) {
            [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        }
        $ProgressPreference = 'SilentlyContinue'
        Invoke-WebRequest -Uri $Url -OutFile $OutputPath -UseBasicParsing -TimeoutSec 180 -MaximumRedirection $Redirects
    } finally {
        [Net.ServicePointManager]::SecurityProtocol = $originalProtocol
    }
}

function Get-Sha256([string] $File) {
    $stream = [IO.File]::OpenRead($File)
    try {
        $sha256 = [Security.Cryptography.SHA256]::Create()
        try {
            return [BitConverter]::ToString($sha256.ComputeHash($stream)).Replace('-', '').ToLowerInvariant()
        } finally {
            $sha256.Dispose()
        }
    } finally {
        $stream.Dispose()
    }
}

function Expand-Zip([string] $Archive, [string] $Directory) {
    if ($PSVersionTable.PSVersion.Major -le 5) {
        Add-Type -AssemblyName 'System.IO.Compression.FileSystem'
    }
    [IO.Compression.ZipFile]::ExtractToDirectory($Archive, $Directory)
}

function Test-KitSource([string] $Directory) {
    return (Test-Path -LiteralPath (Join-Path $Directory 'src/agentmodelkit.mjs') -PathType Leaf) -and
        (Test-Path -LiteralPath (Join-Path $Directory 'package.json') -PathType Leaf)
}

function New-Stage([string] $Cache, [string] $Prefix) {
    [void][IO.Directory]::CreateDirectory($Cache)
    $stage = Join-Path $Cache ('.' + $Prefix + '.' + [Guid]::NewGuid().ToString('N').Substring(0, 12))
    [void][IO.Directory]::CreateDirectory($stage)
    return $stage
}

try {
    $cli = $args
    $kit = $null
    if ($cli.Count -gt 0 -and $cli[0] -ceq '--source') {
        if ($cli.Count -lt 2) { throw 'Pass a checkout directory after --source.' }
        $kit = (Resolve-Path -LiteralPath $cli[1]).ProviderPath
        if (-not (Test-KitSource $kit)) { throw "No AgentModelKit source found at $kit." }
        $cli = @($cli | Select-Object -Skip 2)
    } elseif ($PSScriptRoot -and (Test-KitSource $PSScriptRoot)) {
        $kit = $PSScriptRoot
    }
    if ($cli.Count -gt 0 -and $cli[0] -ceq '--') { $cli = @($cli | Select-Object -Skip 1) }
    if (-not $kit -and -not $kitVersion) {
        throw "This copy installs no release. Use $releases/latest/download/install.ps1, or pass --source with a checkout."
    }

    if ($env:AMK_BOOTSTRAP_CACHE) {
        $cache = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($env:AMK_BOOTSTRAP_CACHE)
    } elseif ($env:LOCALAPPDATA) {
        $cache = Join-Path $env:LOCALAPPDATA 'AgentModelKit'
    } else {
        $cache = Join-Path ([IO.Path]::GetTempPath()) 'AgentModelKit'
    }

    $node = Get-Command 'node.exe' -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    $nodeExe = $null
    if ($node) {
        & $node.Source -e 'process.exit(parseInt(process.versions.node,10) < 18 ? 1 : 0)' 2>$null
        if ($LASTEXITCODE -eq 0) { $nodeExe = $node.Source }
    }
    if (-not $nodeExe) {
        $architecture = $env:PROCESSOR_ARCHITEW6432
        if (-not $architecture) { $architecture = $env:PROCESSOR_ARCHITECTURE }
        switch ($architecture) {
            'AMD64' {
                $platform = 'win-x64'
                $expected = '7f8cb5585b380e593928948c25f94dedea987f5f5a8d51fbbf3b2a1511cc8772'
            }
            'ARM64' {
                $platform = 'win-arm64'
                $expected = 'aae1d7736df4a9ba8d29aa4e15690b067f3444d19c1988ffddc9edfa7e9fc348'
            }
            default { throw "Automatic Node.js installation is unavailable for Windows architecture '$architecture'. Put Node.js 18+ on PATH." }
        }
        $asset = "node-v$nodeVersion-$platform"
        $runtime = Join-Path $cache $asset
        if (-not (Test-Path -LiteralPath $runtime)) {
            $runtimeStage = New-Stage $cache 'node'
            $archive = Join-Path $runtimeStage 'node.zip'
            [Console]::Error.WriteLine("AgentModelKit: downloading Node.js $nodeVersion LTS for $platform.")
            Receive-File "https://nodejs.org/dist/v$nodeVersion/$asset.zip" $archive
            if ((Get-Sha256 $archive) -ne $expected) {
                throw 'Node.js archive SHA-256 did not match. It was not extracted.'
            }
            Expand-Zip $archive $runtimeStage
            $extracted = Join-Path $runtimeStage $asset
            if (-not (Test-Path -LiteralPath (Join-Path $extracted 'node.exe') -PathType Leaf)) {
                throw 'The Node.js archive did not contain Node.js.'
            }
            try {
                [IO.Directory]::Move($extracted, $runtime)
            } catch [IO.IOException] {
                if (-not (Test-Path -LiteralPath $runtime -PathType Container)) { throw }
            }
        }
        $runtimeItem = Get-Item -LiteralPath $runtime
        if (-not $runtimeItem.PSIsContainer -or ($runtimeItem.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            throw "The Node.js cache is not an ordinary directory at $runtime."
        }
        $nodeExe = Join-Path $runtime 'node.exe'
        & $nodeExe --version > $null
        if ($LASTEXITCODE -ne 0) {
            throw 'The cached Node.js could not run. Choose a fresh AMK_BOOTSTRAP_CACHE.'
        }
        $env:Path = "$runtime$([IO.Path]::PathSeparator)$originalPath"
    }

    if (-not $kit) {
        # The tar of Windows itself. Another tar on PATH may not accept a drive letter.
        $tar = Join-Path $env:SystemRoot 'System32\tar.exe'
        if (-not (Test-Path -LiteralPath $tar -PathType Leaf)) { throw "Unpacking needs $tar (Windows 10 1803 or later)." }
        $sourceStage = New-Stage $cache 'source'
        $archive = Join-Path $sourceStage 'kit.tgz'
        [Console]::Error.WriteLine("AgentModelKit: downloading release $kitVersion from GitHub.")
        # A release asset is served through one redirect to GitHub's file host.
        Receive-File "$releases/download/v$kitVersion/agentmodelkit-$kitVersion.tgz" $archive 5
        if ((Get-Sha256 $archive) -ne $kitDigest) {
            throw "The AgentModelKit $kitVersion package SHA-256 did not match. It was not extracted."
        }
        $kit = Join-Path $sourceStage 'package'
        [void][IO.Directory]::CreateDirectory($kit)
        & $tar -xzf $archive -C $kit --strip-components=1
        if ($LASTEXITCODE -ne 0 -or -not (Test-KitSource $kit)) { throw 'The downloaded package did not contain AgentModelKit.' }
    }
    if ($cli.Count -eq 0) {
        if (-not [Console]::IsInputRedirected -and -not [Console]::IsOutputRedirected) { $cli = @('init') }
        else { $cli = @('--help') }
    }
    & $nodeExe (Join-Path $kit 'src/agentmodelkit.mjs') @cli
    $exitCode = $LASTEXITCODE
} catch {
    [Console]::Error.WriteLine("AgentModelKit: $($_.Exception.Message)")
} finally {
    $env:Path = $originalPath
    foreach ($stage in @($sourceStage, $runtimeStage)) {
        if ($stage) { Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue }
    }
}
exit $exitCode
