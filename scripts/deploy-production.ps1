# Run only from a Windows checkout with the intended AWS profile and SAM CLI.
[CmdletBinding()]
param(
    [string]$Profile = "frostguard",
    [ValidatePattern('^[A-Za-z][A-Za-z0-9-]+$')][string]$Stack = "frost-guard",
    [string]$AlertFromEmail = "",
    [string]$CognitoEmailSourceArn = "",
    [string]$WeatherKeySecret = "",
    [switch]$Local,
    [switch]$NoSchedule,
    [switch]$UseContainer
)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$region = "ap-southeast-2"
$env:AWS_PROFILE = $Profile
$env:AWS_REGION = $region
$env:AWS_DEFAULT_REGION = $region
$env:AWS_PAGER = ""
function Invoke-Aws {
    & aws @args --profile $Profile --region $region --no-cli-pager
    if ($LASTEXITCODE -ne 0) { throw "AWS CLI failed ($LASTEXITCODE). See the error above." }
}
function Invoke-Checked {
    param([string]$Program, [string[]]$Arguments)
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program failed ($LASTEXITCODE)." }
}
function Get-StackOutputs([string]$Name) {
    $data = Invoke-Aws cloudformation describe-stacks --stack-name $Name --output json
    $outputs = @{}
    (($data -join [Environment]::NewLine) | ConvertFrom-Json).Stacks[0].Outputs | ForEach-Object {
        $outputs[$_.OutputKey] = $_.OutputValue
    }
    return $outputs
}
$identity = ((Invoke-Aws sts get-caller-identity --output json) -join [Environment]::NewLine) | ConvertFrom-Json
Write-Host "AWS account $($identity.Account), region $region, stack $Stack"
$index = Join-Path $PWD 'backend\app\knowledge\titan-index.json'
$py = (Resolve-Path .\.venv\Scripts\python.exe).Path
Invoke-Checked $py @('-m','pytest','backend/tests','-q')
try {
    if (-not (Test-Path $index)) {
        Invoke-Checked $py @('backend/advisor_cli.py','--build-index')
    } else {
        Invoke-Checked $py @('backend/advisor_cli.py','--diagnose')
    }
} catch {
    Write-Warning "Frost index unavailable. General AI chat works independently; frost guidance will use curated fallback until the index is rebuilt."
}
$origin = "http://localhost:5173"
$hostStack = "$Stack-web"
if (-not $Local) {
    Invoke-Aws cloudformation deploy --stack-name $hostStack --template-file infrastructure/hosting.yaml --no-fail-on-empty-changeset
    $hosting = Get-StackOutputs $hostStack
    $origin = $hosting.WebsiteUrl
    if (-not $origin) { throw "Hosting origin missing." }
}
# Preserve FunctionName (Environment) when updating an existing stack.
$environment = "prod"
$priorErrorPreference = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
$previous = @( & aws cloudformation describe-stacks --stack-name $Stack --profile $Profile --region $region --output json 2>&1 )
$lookupStatus = $LASTEXITCODE
$ErrorActionPreference = $priorErrorPreference
if ($lookupStatus -ne 0 -and (($previous -join " ") -notmatch "does not exist")) {
    throw "Could not determine existing stack state. $previous"
}
if ($lookupStatus -eq 0) {
    $old = (($previous -join [Environment]::NewLine) | ConvertFrom-Json).Stacks[0]
    $priorEnv = $old.Parameters | Where-Object ParameterKey -eq 'Environment'
    if ($priorEnv.ParameterValue) { $environment = $priorEnv.ParameterValue }
    # On repeat deployment, leave configured optional services in place unless overridden.
    foreach ($key in @("AlertFromEmail","CognitoEmailSourceArn","WeatherKeySecret")) {
        if (-not $PSBoundParameters.ContainsKey($key)) {
            $prior = $old.Parameters | Where-Object ParameterKey -eq $key
            if ($prior.ParameterValue) { Set-Variable -Name $key -Value $prior.ParameterValue }
        }
    }
}
$buildArgs = @("build","--template-file","infrastructure/template.yaml","--region",$region)
if ($UseContainer) { $buildArgs += "--use-container" }
Invoke-Checked sam $buildArgs
foreach ($logical in @("FrostGuardFunction","AlertWorker","AlertProcessor")) {
    $artifact = Join-Path ".aws-sam/build" $logical
    foreach ($devFile in @("tests","advisor_cli.py","requirements-dev.txt",".pytest_cache",".ruff_cache",".coverage")) {
        $devPath = Join-Path $artifact $devFile
        if (Test-Path -LiteralPath $devPath) { Remove-Item -LiteralPath $devPath -Force -Recurse }
    }
}
$schedule = if ($NoSchedule) { "DISABLED" } else { "ENABLED" }
$overrides = @("FrontendOrigin=$origin","AdvisoryMode=bedrock",
    "Environment=$environment","AlertScheduleState=$schedule")
if($AlertFromEmail){$overrides+="AlertFromEmail=$AlertFromEmail"}
if($CognitoEmailSourceArn){$overrides+="CognitoEmailSourceArn=$CognitoEmailSourceArn"}
if($WeatherKeySecret){$overrides+="WeatherKeySecret=$WeatherKeySecret"}
Invoke-Checked sam (@("deploy","--template-file",".aws-sam/build/template.yaml",
    "--stack-name",$Stack,"--region",$region,"--profile",$Profile,
    "--resolve-s3","--capabilities","CAPABILITY_IAM","--confirm-changeset",
    "--no-fail-on-empty-changeset","--parameter-overrides")+ $overrides)
$api = Get-StackOutputs $Stack
if(-not ($api.ApiUrl -and $api.UserPoolId -and $api.UserPoolClientId)){throw "Missing API outputs."}
$settings = "VITE_API_URL=$($api.ApiUrl)\nVITE_USER_POOL_ID=$($api.UserPoolId)\nVITE_USER_POOL_CLIENT_ID=$($api.UserPoolClientId)".Replace("\n",[Environment]::NewLine)
$target = Join-Path $PWD 'frontend\.env.local'
if(Test-Path $target){Copy-Item $target (Join-Path ([System.IO.Path]::GetTempPath()) ("FrostGuard-env-"+[guid]::NewGuid()+".backup"))}
[System.IO.File]::WriteAllText($target,$settings+[Environment]::NewLine,[System.Text.UTF8Encoding]::new($false))
$health = Invoke-RestMethod "$($api.ApiUrl)/health"
if ($health.status -ne 'healthy') { throw "API health check failed." }
Push-Location frontend
try{
    Invoke-Checked npm.cmd @('ci')
    Invoke-Checked npm.cmd @('test')
    Invoke-Checked npm.cmd @('run','build')
    if(-not $Local){
        # Upload versioned assets first, then entry point. Keep old cached assets valid.
        Invoke-Aws s3 sync dist "s3://$($hosting.Bucket)/" --exclude index.html --cache-control 'public,max-age=86400' --only-show-errors
        Invoke-Aws s3 cp dist/index.html "s3://$($hosting.Bucket)/index.html" --cache-control 'no-cache' --content-type 'text/html; charset=utf-8' --only-show-errors
        Invoke-Aws cloudfront create-invalidation --distribution-id $hosting.DistributionId --paths '/index.html' '/' --output json | Out-Null
        Write-Host "Live site: $origin"
    } else {
        Write-Host "Backend updated. Run npm.cmd run dev from frontend and open $origin"
    }
}finally{Pop-Location}
