@echo off
cd /d "%~dp0"
echo Starting Oorvani (API on 5050, storefront on 3000). Keep this window open.
npm run dev
pause
