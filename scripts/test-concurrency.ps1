param(
    [string]$BaseUrl = "http://localhost:8000",
    [int]$ParallelCount = 10
)

$ErrorActionPreference = "Stop"

Write-Host "1. Creating fresh PENDING ticket at $BaseUrl/api/tickets ..." -ForegroundColor Cyan
$createBody = @{
    container_number = "RACE" + (Get-Random -Minimum 1000000 -Maximum 9999999)
    plate_number     = "B 8888 CON"
    driver_name      = "Parallel Tester"
    cargo_type       = "FCL 40FT"
    notes            = "Concurrency race-condition test"
} | ConvertTo-Json

$created = Invoke-RestMethod -Uri "$BaseUrl/api/tickets" -Method Post -ContentType "application/json" -Body $createBody
$ticketCode = $created.data.ticket_code
Write-Host "   Created ticket: $ticketCode" -ForegroundColor Green

Write-Host "2. Firing $ParallelCount parallel POST /api/gate/scan requests..." -ForegroundColor Cyan
$jobs = 1..$ParallelCount | ForEach-Object {
    Start-Job -ScriptBlock {
        param($url, $code, $idx)
        $payload = @{ ticket_code = $code; gate_lane = "GATE-IN-01" } | ConvertTo-Json
        try {
            $resp = Invoke-WebRequest -Uri "$url/api/gate/scan" -Method Post -ContentType "application/json" -Body $payload -UseBasicParsing
            [PSCustomObject]@{ Index = $idx; Status = [int]$resp.StatusCode; Body = $resp.Content }
        } catch {
            $statusCode = 0
            if ($_.Exception.Response) {
                $statusCode = [int]$_.Exception.Response.StatusCode
            }
            [PSCustomObject]@{ Index = $idx; Status = $statusCode; Body = $_.ErrorDetails.Message }
        }
    } -ArgumentList $BaseUrl, $ticketCode, $_
}

$results = $jobs | Wait-Job | Receive-Job
$jobs | Remove-Job

$results | Sort-Object Index | ForEach-Object {
    Write-Host ("   Request #{0:D2} -> HTTP {1}" -f $_.Index, $_.Status)
}

$okCount = @($results | Where-Object { $_.Status -eq 200 }).Count
$conflictCount = @($results | Where-Object { $_.Status -eq 409 }).Count

Write-Host ""
Write-Host "Summary: 200 OK = $okCount | 409 Conflict = $conflictCount | Total = $ParallelCount" -ForegroundColor Yellow

if ($okCount -eq 1 -and $conflictCount -eq ($ParallelCount - 1)) {
    Write-Host "PASS: Pessimistic locking prevented double-scan!" -ForegroundColor Green
    exit 0
} else {
    Write-Host "FAIL: Unexpected concurrency result!" -ForegroundColor Red
    exit 1
}
