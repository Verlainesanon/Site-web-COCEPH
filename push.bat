set GIT_TERMINAL_PROMPT=0
mingit2\cmd\git.exe add .
mingit2\cmd\git.exe commit -m "Initial_commit_of_COCPEH_site"
mingit2\cmd\git.exe branch -M main
mingit2\cmd\git.exe remote set-url origin https://github.com/Verlainesanon/Site-web-COCEPH.git >nul 2>&1 || mingit2\cmd\git.exe remote add origin https://github.com/Verlainesanon/Site-web-COCEPH.git
mingit2\cmd\git.exe push -u origin main
