@echo off
setlocal
if "%~1"=="" (echo Usage: build.cmd output-directory & exit /b 2)
set "out=%~f1"
if not defined VSCMD_VER (
  for /f "usebackq tokens=*" %%i in (`"%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe" -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath`) do set "vs=%%i"
)
if defined vs call "%vs%\VC\Auxiliary\Build\vcvars64.bat" >nul
if not exist "%out%\build" mkdir "%out%\build"
pushd "%out%\build"
cl /nologo /std:c++17 /EHsc /W4 /utf-8 /O2 /Fe:collector.exe "%~dp0collector.cpp" && collector.exe "%out%"
set "result=%errorlevel%"
popd
exit /b %result%
