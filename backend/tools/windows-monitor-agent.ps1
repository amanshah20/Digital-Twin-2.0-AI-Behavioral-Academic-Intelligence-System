param(
  [Parameter(Mandatory=$true)]
  [string]$JwtToken,

  [string]$BackendUrl = "http://localhost:5000",
  [int]$IntervalSeconds = 1
)

Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;

public static class Win32Api {
  [DllImport("user32.dll")]
  public static extern IntPtr GetForegroundWindow();

  [DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
  public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);

  [DllImport("user32.dll")]
  public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);
}
"@

Write-Host "Windows monitor agent started. Sending active-window event every $IntervalSeconds second(s)..."

$distractionKeywords = @(
  'spotify', 'whatsapp', 'instagram', 'facebook', 'discord', 'telegram', 'steam', 'epic', 'game', 'poki', 'youtube', 'netflix', 'x.com', 'twitter'
)

$headers = @{
  Authorization = "Bearer $JwtToken"
  "Content-Type" = "application/json"
}

$lastWindowKey = ""

while ($true) {
  try {
    $hWnd = [Win32Api]::GetForegroundWindow()

    if ($hWnd -eq [IntPtr]::Zero) {
      Start-Sleep -Seconds $IntervalSeconds
      continue
    }

    $titleBuilder = New-Object System.Text.StringBuilder 1024
    [void][Win32Api]::GetWindowText($hWnd, $titleBuilder, $titleBuilder.Capacity)
    $windowTitle = $titleBuilder.ToString().Trim()

    [uint32]$processId = 0
    [void][Win32Api]::GetWindowThreadProcessId($hWnd, [ref]$processId)

    $processName = 'UnknownApp'
    try {
      $process = Get-Process -Id $processId -ErrorAction Stop
      $processName = $process.ProcessName
    } catch {}

    if ([string]::IsNullOrWhiteSpace($windowTitle)) {
      Start-Sleep -Seconds $IntervalSeconds
      continue
    }

    $combined = ("$processName $windowTitle").ToLowerInvariant()
    $isDistraction = $false

    foreach ($keyword in $distractionKeywords) {
      if ($combined.Contains($keyword)) {
        $isDistraction = $true
        break
      }
    }

    $windowKey = "$processName|$windowTitle"
    if ($windowKey -eq $lastWindowKey) {
      Start-Sleep -Seconds $IntervalSeconds
      continue
    }

    $lastWindowKey = $windowKey

    $payload = @{
      appName = $processName
      windowTitle = $windowTitle
      category = $(if ($isDistraction) { "distraction" } else { "study" })
      durationSeconds = $IntervalSeconds
      isStudyRelated = -not $isDistraction
      source = "powershell-agent"
    } | ConvertTo-Json

    Invoke-RestMethod -Method Post -Uri "$BackendUrl/api/monitoring/events/window" -Headers $headers -Body $payload | Out-Null
  }
  catch {
    Write-Warning "Failed to send active window event: $($_.Exception.Message)"
  }

  Start-Sleep -Seconds $IntervalSeconds
}
