@echo off
chcp 65001 >nul
title 同频 - 一键恢复网站
echo ============================================
echo   同频  一键恢复网站 + 重建自动守护
echo ============================================
echo.
net session >nul 2>&1
if %errorlevel% neq 0 (
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)
if not exist "C:\buddy-server\server.js" (
  echo 找不到网站文件，请确认在服务器电脑上运行
  pause
  exit /b 1
)
echo 正在恢复服务并重建守护（约 10 秒）...
echo.
del /q "C:\buddy-server\_restore.b64" >nul 2>&1
echo|set /p="JEVycm9yQWN0aW9uUHJlZmVyZW5jZSA9ICdDb250aW51ZScKJHJvb3QgPSAnQzpcYnVkZHktc2VydmVyJwpXcml0ZS1Ib3N0ICc9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PScKV3JpdGUtSG9zdCAnICDlkIzpopHnvZHnq5kgIOS4gOmUruaBouWkjSArIOmHjeW7uuiHquWKqOWuiOaKpCcKV3JpdGUtSG9zdCAnPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0nCldyaXRlLUhvc3QgJycKJG5vZGUgPSAnQzpcbm9kZWpzLXBvcnRhYmxlXG5vZGUtdjIwLjE4LjAtd2luLXg2NFxub2RlLmV4ZScKaWYgKC1ub3QgKFRlc3QtUGF0aCAkbm9kZSkpIHsgJG5vZGUgPSAnQzpcUHJvZ3JhbSBGaWxlc1xub2RlanNcbm9kZS5leGUnIH0KV3JpdGUtSG9zdCAoJ05vZGU6ICcgKyAkbm9kZSkKCiMgPT09PT0gMSkg56uL5Y2z5ouJ6LW35pyN5YqhID09PT09CiRsaXN0ZW4gPSBHZXQtTmV0VENQQ29ubmVjdGlvbiAtTG9jYWxQb3J0IDMwMDAgLVN0YXRlIExpc3RlbiAtRXJyb3JBY3Rpb24gU2lsZW50bHlDb250aW51ZQppZiAoJGxpc3RlbikgewogIFdyaXRlLUhvc3QgJ1tPS10g5pyN5Yqh5pys5p2l5bCx5Zyo">>"C:\buddy-server\_restore.b64"
echo|set /p="6L+Q6KGMJwp9IGVsc2UgewogIFdyaXRlLUhvc3QgJ1shXSDmnI3liqHmsqHlnKjot5HvvIzmraPlnKjlkK/liqguLi4nCiAgaWYgKFRlc3QtUGF0aCAkbm9kZSkgewogICAgU3RhcnQtUHJvY2VzcyAtRmlsZVBhdGggJG5vZGUgLUFyZ3VtZW50TGlzdCAoJyInICsgJHJvb3QgKyAnXHNlcnZlci5qcyInKSAtV29ya2luZ0RpcmVjdG9yeSAkcm9vdCAtV2luZG93U3R5bGUgSGlkZGVuCiAgICBXcml0ZS1Ib3N0ICdbT0tdIOW3suWPkeWHuuWQr+WKqOWRveS7pCcKICB9IGVsc2UgewogICAgV3JpdGUtSG9zdCAnW0ZBSUxdIOaJvuS4jeWIsCBOb2RlLmV4Ze+8jOaXoOazleWQr+WKqCcKICB9Cn0KCiMgPT09PT0gMikg562J5b6F5bm26aqM6K+BID09PT09ClN0YXJ0LVNsZWVwIC1TZWNvbmRzIDgKJG9rID0gJGZhbHNlCnRyeSB7CiAgJHIgPSBJbnZva2UtV2ViUmVxdWVzdCAtVXJpICdodHRwOi8vMTI3LjAuMC4xOjMwMDAvJyAtVXNlQmFzaWNQYXJzaW5nIC1UaW1lb3V0U2VjIDgKICAkb2sgPSAoJHIuU3RhdHVzQ29kZSAtZXEgMjAwKQp9IGNhdGNoIHt9CmlmICgkb2spIHsgV3JpdGUtSG9zdCAnW09LXSDnvZHnq5nlt7LmgaLlpI3vvIzlj6/ku6XmiZPlvIDk">>"C:\buddy-server\_restore.b64"
echo|set /p="uobvvIEnIH0KZWxzZSB7IFdyaXRlLUhvc3QgJ1tGQUlMXSDnvZHnq5nov5jmsqHotbfmnaXvvIzor7fmiorov5nkuKrnqpflj6PmiKrlm77lj5HmiJEnIH0KCiMgPT09PT0gMykg5YaZ5a6I5oqk6ISa5pysIGd1YXJkLnBzMSA9PT09PQokZ3VhcmQgPSBAJwokRXJyb3JBY3Rpb25QcmVmZXJlbmNlID0gJ1NpbGVudGx5Q29udGludWUnCiRyb290ID0gJ0M6XGJ1ZGR5LXNlcnZlcicKJG5vZGUgPSAnQzpcbm9kZWpzLXBvcnRhYmxlXG5vZGUtdjIwLjE4LjAtd2luLXg2NFxub2RlLmV4ZScKaWYgKC1ub3QgKFRlc3QtUGF0aCAkbm9kZSkpIHsgJG5vZGUgPSAnQzpcUHJvZ3JhbSBGaWxlc1xub2RlanNcbm9kZS5leGUnIH0KJGxpc3RlbiA9IEdldC1OZXRUQ1BDb25uZWN0aW9uIC1Mb2NhbFBvcnQgMzAwMCAtU3RhdGUgTGlzdGVuIC1FcnJvckFjdGlvbiBTaWxlbnRseUNvbnRpbnVlCmlmICgtbm90ICRsaXN0ZW4gLWFuZCAoVGVzdC1QYXRoICRub2RlKSkgewogIFN0YXJ0LVByb2Nlc3MgLUZpbGVQYXRoICRub2RlIC1Bcmd1bWVudExpc3QgKCciJyArICRyb290ICsgJ1xzZXJ2ZXIuanMiJykgLVdvcmtpbmdEaXJlY3RvcnkgJHJvb3QgLVdpbmRvd1N0eWxlIEhp">>"C:\buddy-server\_restore.b64"
echo|set /p="ZGRlbgp9CidACnRyeSB7CiAgW0lPLkZpbGVdOjpXcml0ZUFsbFRleHQoKEpvaW4tUGF0aCAkcm9vdCAnZ3VhcmQucHMxJyksICRndWFyZCwgKE5ldy1PYmplY3QgVGV4dC5VVEY4RW5jb2RpbmcoJGZhbHNlKSkpCiAgV3JpdGUtSG9zdCAnW09LXSDlrojmiqTohJrmnKzlt7LlhpnlhaUgZ3VhcmQucHMxJwp9IGNhdGNoIHsKICBXcml0ZS1Ib3N0ICgnW0ZBSUxdIOWGmeWuiOaKpOiEmuacrOWksei0pTogJyArICRfLkV4Y2VwdGlvbi5NZXNzYWdlKQp9CgojID09PT09IDQpIOazqOWGjOiuoeWIkuS7u+WKoe+8muavjzHliIbpkp/mo4DmtYvkuIDmrKHvvIzmjILkuoboh6rliqjmi4notbcgPT09PT0KdHJ5IHsKICBzY2h0YXNrcyAvQ3JlYXRlIC9UTiAiU2FtZUZyZXFHdWFyZCIgL1RSICJwb3dlcnNoZWxsLmV4ZSAtTm9Qcm9maWxlIC1FeGVjdXRpb25Qb2xpY3kgQnlwYXNzIC1XaW5kb3dTdHlsZSBIaWRkZW4gLUZpbGUgQzpcYnVkZHktc2VydmVyXGd1YXJkLnBzMSIgL1NDIE1JTlVURSAvTU8gMSAvUlUgU1lTVEVNIC9STCBISUdIRVNUIC9GIHwgT3V0LU51bGwKICBXcml0ZS1Ib3N0ICdbT0tdIOiHquWKqOWuiOaKpOW3suiuvue9ru+8iOavjzHliIbpkp/m">>"C:\buddy-server\_restore.b64"
echo|set /p="o4DmtYvvvIzmjILkuoboh6rliqjmi4notbfvvIknCn0gY2F0Y2ggewogIFdyaXRlLUhvc3QgKCdbRkFJTF0g6K6+572u5a6I5oqk5aSx6LSlOiAnICsgJF8uRXhjZXB0aW9uLk1lc3NhZ2UpCn0KCldyaXRlLUhvc3QgJycKV3JpdGUtSG9zdCAnPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0nCldyaXRlLUhvc3QgJyAg5a6M5oiQ44CC546w5Zyo5Yi35pawIGh0dHA6Ly80Ny4xMTQuMTIxLjExOjMwMDAvJwpXcml0ZS1Ib3N0ICc9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PScK">>"C:\buddy-server\_restore.b64"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$b=[IO.File]::ReadAllText('C:\buddy-server\_restore.b64');[IO.File]::WriteAllText('C:\restore.ps1',[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($b)));& 'C:\restore.ps1'"
del /q "C:\buddy-server\_restore.b64" >nul 2>&1
echo.
echo ============================================
echo  看到 [OK] 网站已恢复 后，刷新网址即可
echo  如果显示 [FAIL]，请把窗口截图发给助手
echo ============================================
pause
