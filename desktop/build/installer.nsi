Unicode true
RequestExecutionLevel user
Name "Шлюз"
OutFile "..\out\Shlyuz-${VERSION}-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\Shlyuz"
SetCompressor /FINAL zlib
BrandingText "Шлюз ${VERSION}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Шлюз"
VIAddVersionKey "CompanyName" "Шлюз"
VIAddVersionKey "FileDescription" "Шлюз — установка"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Шлюз"
!include "MUI2.nsh"
!include "x64.nsh"
!include "LogicLib.nsh"
!define APPKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Shlyuz"
!define WVKEY "Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
!define OLD "$LOCALAPPDATA\Programs\shlyuz-desktop"
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_BITMAP "installerHeader.bmp"
!define MUI_WELCOMEFINISHPAGE_BITMAP "installerSidebar.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "uninstallerSidebar.bmp"
!include "installer.nsh"
!insertmacro customWelcomePage
!insertmacro customPageAfterChangeDir
!insertmacro MUI_PAGE_INSTFILES
!insertmacro customFinishPage
!insertmacro customUnWelcomePage
!define MUI_PAGE_CUSTOMFUNCTION_SHOW un.ShlyuzProgressShown
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro customUninstallPage
!insertmacro MUI_UNPAGE_FINISH
!insertmacro MUI_LANGUAGE "Russian"

!macro CheckClosed
  System::Call 'kernel32::OpenMutexW(i 0x100000, i 0, w "Local\Shlyuz.Game.Window") p.r0'
  ${If} $0 != 0
    System::Call 'kernel32::CloseHandle(p r0)'
    MessageBox MB_OK|MB_ICONSTOP "Сначала закройте игру «Шлюз»." /SD IDOK
    SetErrorLevel 1
    Abort
  ${EndIf}
!macroend

Function .onInit
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\Shlyuz"
  ${IfNot} ${RunningX64}
    MessageBox MB_OK|MB_ICONSTOP "Требуется 64-разрядная Windows." /SD IDOK
    SetErrorLevel 1
    Abort
  ${EndIf}
  !insertmacro CheckClosed
FunctionEnd

Function un.onInit
  !insertmacro CheckClosed
FunctionEnd

Function CheckWebView
  SetRegView 32
  ReadRegStr $0 HKLM "${WVKEY}" "pv"
  ${If} $0 == ""
  ${OrIf} $0 == "0.0.0.0"
    ReadRegStr $0 HKCU "${WVKEY}" "pv"
  ${EndIf}
FunctionEnd

Section "Шлюз"
  SetShellVarContext current
  Call CheckWebView
  ${If} $0 == ""
  ${OrIf} $0 == "0.0.0.0"
    InitPluginsDir
    SetOutPath "$PLUGINSDIR"
    SetCompress off
    File "..\out\WebView2-x64.exe"
    SetCompress auto
    ExecWait '"$PLUGINSDIR\WebView2-x64.exe" /silent /install' $1
    Call CheckWebView
    ${If} $0 == ""
    ${OrIf} $0 == "0.0.0.0"
      MessageBox MB_OK|MB_ICONSTOP "Не удалось установить Microsoft WebView2. Код $1." /SD IDOK
      SetErrorLevel 21
      Quit
    ${EndIf}
  ${EndIf}

  ; Stage the complete replacement before retiring the old package.
  SetOutPath "$INSTDIR"
  File "..\out\payload\Шлюз.exe"
  File /nonfatal "..\out\payload\Шлюз.exe.config"
  File "..\out\payload\Microsoft.Web.WebView2.Core.dll"
  File "..\out\payload\Microsoft.Web.WebView2.WinForms.dll"
  File "..\out\payload\WebView2Loader.dll"
  SetOutPath "$INSTDIR\game"
  File /r "..\out\payload\game\*"
  SetOutPath "$INSTDIR"
  WriteUninstaller "$INSTDIR\Uninstall.exe"

  ; Use the existing per-user uninstaller only at its known legacy path.
  ; Never delete a user profile or execute a command taken from the registry.
  IfFileExists "${OLD}\resources\app.asar" 0 register
  IfFileExists "${OLD}\Шлюз.exe" 0 register
  IfFileExists "${OLD}\Uninstall Шлюз.exe" 0 oldError
  ; This legacy updater renames every file before removing its directory.
  ; Run the per-user uninstaller from a private temporary directory so the
  ; executable it is moving is not itself locked by Windows.
  InitPluginsDir
  ClearErrors
  CopyFiles /SILENT "${OLD}\Uninstall Шлюз.exe" "$PLUGINSDIR\shlyuz-previous.exe"
  IfErrors oldError
  StrCpy $2 0
  retryOld:
    IntOp $2 $2 + 1
    ClearErrors
    ExecWait '"$PLUGINSDIR\shlyuz-previous.exe" /S /KEEP_APP_DATA /currentuser --updated _?=${OLD}' $0
    IfErrors oldError
    ${If} $0 != 0
      IntCmp $2 3 oldError 0 oldError
      Sleep 1000
      Goto retryOld
    ${EndIf}
    IfFileExists "${OLD}\resources\app.asar" oldError
    Goto register
  oldError:
    MessageBox MB_OK|MB_ICONSTOP "Закройте предыдущую версию «Шлюза» и удалите её через приложения Windows. Затем запустите установку ещё раз." /SD IDOK
    SetErrorLevel 31
    Quit

  register:
  SetRegView 64
  WriteRegStr HKCU "${APPKEY}" "DisplayName" "Шлюз"
  WriteRegStr HKCU "${APPKEY}" "Publisher" "Шлюз"
  WriteRegStr HKCU "${APPKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${APPKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${APPKEY}" "DisplayIcon" "$INSTDIR\Шлюз.exe"
  WriteRegStr HKCU "${APPKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${APPKEY}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
  WriteRegDWORD HKCU "${APPKEY}" "NoRepair" 1
  WriteRegDWORD HKCU "${APPKEY}" "NoModify" 1
  CreateShortcut "$DESKTOP\Шлюз.lnk" "$INSTDIR\Шлюз.exe" "" "$INSTDIR\Шлюз.exe" 0
  CreateShortcut "$SMPROGRAMS\Шлюз.lnk" "$INSTDIR\Шлюз.exe" "" "$INSTDIR\Шлюз.exe" 0
SectionEnd

Section "Uninstall"
  SetRegView 64
  SetShellVarContext current
  Delete "$DESKTOP\Шлюз.lnk"
  Delete "$SMPROGRAMS\Шлюз.lnk"
  DeleteRegKey HKCU "${APPKEY}"
  Delete "$INSTDIR\Шлюз.exe"
  Delete "$INSTDIR\Шлюз.exe.config"
  Delete "$INSTDIR\Microsoft.Web.WebView2.Core.dll"
  Delete "$INSTDIR\Microsoft.Web.WebView2.WinForms.dll"
  Delete "$INSTDIR\WebView2Loader.dll"
  IfFileExists "$INSTDIR\game\host.cjs" 0 +2
  RMDir /r "$INSTDIR\game"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
