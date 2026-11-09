@echo off
REM ============================================
REM Script para build de edições específicas
REM Uso: deploy-edition.bat [edicao]
REM Exemplo: deploy-edition.bat financeiro
REM ============================================

setlocal enabledelayedexpansion

set "EDICAO=%1"
if "%EDICAO%"=="" (
    echo.
    echo Uso: deploy-edition.bat [edicao]
    echo.
    echo Edicoes disponiveis:
    echo   full            - L-ESTOQUE PRO (todos os modulos)
    echo   financeiro      - FinControl (controle financeiro)
    echo   estoque         - StockManager (gestao de estoque)
    echo   pdv             - VendaMax (ponto de venda)
    echo   ordens_servico  - OS Pro (ordens de servico)
    echo   catalogo        - LojaOnline (catalogo online)
    echo   crm             - CRM Plus (gestao de clientes)
    echo.
    exit /b 1
)

echo.
echo Buildando edicao: %EDICAO%
echo.

REM Criar .env temporario com a edicao
(
    echo VITE_SUPABASE_URL=%VITE_SUPABASE_URL%
    echo VITE_SUPABASE_ANON_KEY=%VITE_SUPABASE_ANON_KEY%
    echo VITE_APP_EDITION=%EDICAO%
) > .env.build

REM Buildar
call npm run build

if %errorlevel% equ 0 (
    echo.
    echo Build concluido com sucesso!
    echo Pasta: dist/
    echo.
) else (
    echo.
    echo Erro no build!
    exit /b 1
)

endlocal
