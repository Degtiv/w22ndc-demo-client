@echo off
setlocal EnableExtensions DisableDelayedExpansion
set "CLIENT_JAVA="
if defined JAVA_HOME if exist "%JAVA_HOME%\bin\java.exe" set "CLIENT_JAVA=%JAVA_HOME%\bin\java.exe"
if not defined CLIENT_JAVA for /d %%J in ("%LOCALAPPDATA%\w22ndc-tools\jdk21\*") do if exist "%%~fJ\bin\java.exe" set "CLIENT_JAVA=%%~fJ\bin\java.exe"
if not defined CLIENT_JAVA set "CLIENT_JAVA=java.exe"
pushd "%~dp0" || exit /b 1
"%CLIENT_JAVA%" --source 21 DemoClient.java %*
set "CLIENT_EXIT=%ERRORLEVEL%"
popd
exit /b %CLIENT_EXIT%
