$ErrorActionPreference = "Stop"
$sourcePath = "Tahmin_Arenasi_Yerel_Windows_Uygulamasi/MainWindow.xaml.cs"
$source = Get-Content $sourcePath -Raw
$questionPath = "Tahmin_Arenasi_Yerel_Windows_Uygulamasi/questions.json"
$questions = Get-Content $questionPath -Raw | ConvertFrom-Json

function Assert-Contains([string]$Name, [string]$Pattern) {
  if ($source -notmatch $Pattern) { throw "Feature check failed: $Name" }
  Write-Host "PASS: $Name"
}

if ($questions.Count -lt 1) { throw "Question bank is empty." }
$keys = @($questions | ForEach-Object { ([string]$_.q).ToLowerInvariant() -replace '[^\p{L}\p{N}]', '' })
if (($keys | Sort-Object -Unique).Count -ne $keys.Count) { throw "Duplicate question text found." }
if (@($questions | Where-Object { [string]::IsNullOrWhiteSpace($_.q) -or [string]::IsNullOrWhiteSpace($_.c) }).Count -gt 0) { throw "Question/category cannot be empty." }
Write-Host "PASS: question bank structure and uniqueness ($($questions.Count) questions)"

Assert-Contains "round starter rotates by question" 'roundStarter\s*=\s*\(roundStarterOffset\s*\+\s*round\)\s*%\s*players\.Count'
Assert-Contains "custom question duplicate guard" 'bank\.Any\(x\s*=>\s*QuestionKey\(x\)\s*==\s*QuestionKey\(q\)\)'
Assert-Contains "custom question atomic save" 'File\.Move\(temp,user,true\)'
Assert-Contains "category spacing queue" 'recentCategories\.Count\s*>\s*7'
Assert-Contains "champion reward wheel persists inventory" 'playerRewards\[sorted\[0\]\.Name\]\.Add\(prize\);SavePlayerRewards\(\)'
Assert-Contains "reward inventory has persistent save" 'SavePlayerRewards\(\)'
Assert-Contains "tie-break flow exists" 'void ResolveTieBreak\(\)'
Assert-Contains "game statistics persist" 'SaveStats\(\)'
Assert-Contains "game history is appended" 'game_history\.txt'
Assert-Contains "backup archive is created" 'ZipFile\.Open\(dlg\.FileName'
Assert-Contains "answer timer auto-locks" 'SubmitGuess\(true\)'
Assert-Contains "risk mode scoring exists" 'gameMode\.StartsWith\("Risk"'
Assert-Contains "final round double scoring exists" 'doubleFinal\s*&&\s*round\s*==\s*totalRounds\s*-\s*1'
Assert-Contains "cancelled rival selection cannot target self" 'int Rival\(\).*?return choice\s*==\s*MessageBoxResult\.Yes\s*\?\s*rivals\[0\]\s*:\s*-1'
if ($source -match 'int Rival\(\).*?return choice\s*==\s*MessageBoxResult\.Yes\s*\?\s*rivals\[0\]\s*:\s*idx') { throw "Unsafe rival-cancel fallback detected." }

Write-Host "All source-integrity checks passed."
