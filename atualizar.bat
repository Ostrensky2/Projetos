@echo off
echo ========================================
echo  ATUALIZANDO PROJETOS NA VERCEL
echo ========================================
echo.
git add .
git commit -m "Atualizacao %date% %time%"
git push
echo.
echo ========================================
echo  CONCLUIDO! Aguarde 1-2 min na Vercel
echo ========================================
pause
