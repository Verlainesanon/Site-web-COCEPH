@echo off
set GIT_TERMINAL_PROMPT=0
echo === Push vers GitHub - COCPEH ===
mingit2\cmd\git.exe add .
for /f "tokens=2 delims==" %%I in ('wmic os get localdatetime /format:list') do set datetime=%%I
set commitdate=%datetime:~0,4%-%datetime:~4,2%-%datetime:~6,2%_%datetime:~8,2%h%datetime:~10,2%
mingit2\cmd\git.exe commit -m "deploy: mise_a_jour_%commitdate%"
mingit2\cmd\git.exe branch -M main
mingit2\cmd\git.exe remote set-url origin https://github.com/Verlainesanon/Site-web-COCEPH.git >nul 2>&1 || mingit2\cmd\git.exe remote add origin https://github.com/Verlainesanon/Site-web-COCEPH.git
mingit2\cmd\git.exe push -u origin main
echo === Push termine! ===
pause
