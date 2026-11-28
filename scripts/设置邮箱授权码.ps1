# 同频找搭子 - 设置 QQ 邮箱发信通道
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName Microsoft.VisualBasic
Add-Type -AssemblyName System.Windows.Forms

$dir = "C:\buddy-server"
$cfg = Join-Path $dir "config.json"
if (-not (Test-Path $dir)) {
  [System.Windows.Forms.MessageBox]::Show("未找到 $dir`n请先运行完整版部署脚本", "错误")
  exit
}

# 读取现有值作为默认值，方便修改
$oldMail = ""
$oldPass = ""
if (Test-Path $cfg) {
  try {
    $old = Get-Content $cfg -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($old.smtp.user -and $old.smtp.user -notlike "*你的QQ*") { $oldMail = $old.smtp.user }
    if ($old.smtp.pass -and $old.smtp.pass -notlike "*授权码*") { $oldPass = $old.smtp.pass }
  } catch { }
}

$mail = [Microsoft.VisualBasic.Interaction]::InputBox(
  "请输入用来发送验证码的 QQ 邮箱`n例如 12345678@qq.com", "配置发信邮箱", $oldMail)
if ([string]::IsNullOrWhiteSpace($mail)) { exit }

$pass = [Microsoft.VisualBasic.Interaction]::InputBox(
  "请输入 16 位 SMTP 授权码`n（不是 QQ 密码！在 QQ邮箱 设置-账户 里生成）", "配置授权码", $oldPass)
if ([string]::IsNullOrWhiteSpace($pass)) { exit }

$pass = $pass.Trim()
if ($pass.Length -lt 16) {
  [System.Windows.Forms.MessageBox]::Show(
    "授权码长度是 $($pass.Length) 位，应该是 16 位。`n你填的可能是 QQ 密码或者模板文字。`n请重新运行本脚本填写。", "授权码不对")
  exit
}

$obj = @{ smtp = @{ user = $mail.Trim(); pass = $pass } }
$json = $obj | ConvertTo-Json -Depth 3
[IO.File]::WriteAllText($cfg, $json, (New-Object System.Text.UTF8Encoding($false)))

# 重启服务让配置生效
$task = "BuddyDataServer"
Stop-ScheduledTask -TaskName $task -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2
Start-ScheduledTask -TaskName $task
Start-Sleep -Seconds 4

# 诊断
$msg = ""
try {
  $d = Invoke-RestMethod -Uri "http://localhost:3000/api/mail-diagnose" -TimeoutSec 25
  $msg = "配置已写入`n`n邮箱: $($d.userMasked)`n授权码长度: $($d.passLength) 位`n配置状态: 完成`n`n现在去网站用自己的 QQ 邮箱点「获取验证码」，看能否收到邮件。"
} catch {
  $msg = "配置已写入，但诊断失败: $($_.Exception.Message)`n`n请打开网站测试获取验证码。"
}
[System.Windows.Forms.MessageBox]::Show($msg, "同频找搭子 - 发信通道配置")
