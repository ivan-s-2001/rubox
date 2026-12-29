; Shlyuz native NSIS skin. electron-builder retains all real installation,
; update, silent mode, registry, shortcuts, archive extraction and removal sections.
!define MUI_BGCOLOR "20282A"
!define MUI_TEXTCOLOR "EDE0C6"
!define MUI_HEADERIMAGE_BITMAP_STRETCH "AspectFitHeight"
!define MUI_WELCOMEFINISHPAGE_BITMAP_STRETCH "AspectFitHeight"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP_STRETCH "AspectFitHeight"
!define MUI_INSTFILESPAGE_COLORS "EDE0C6 20282A"
!define MUI_INSTFILESPAGE_PROGRESSBAR "colored"
!define MUI_ABORTWARNING
!define MUI_UNABORTWARNING

; Match the original installer: per-user deployment, no elevation or mode prompt.
; Uninstaller still respects the installation scope recorded in the registry.
!macro customInstallMode
  !ifndef BUILD_UNINSTALLER
    StrCpy $isForceCurrentInstall "1"
  !endif
!macroend

!macro customWelcomePage
  !define MUI_WELCOMEPAGE_TITLE "ШЛЮЗ — вход в убежище"
  !define MUI_WELCOMEPAGE_TITLE_3LINES
  !define MUI_WELCOMEPAGE_TEXT "Локальная настольная игра для 4–16 участников.$\r$\n$\r$\nУстановятся игра, иллюстрации и автономный голос диктора. Интернет для игры и озвучки не нужен.$\r$\n$\r$\nУстановка в папку текущего пользователя. На распаковку большого комплекта потребуется несколько минут."
  !define MUI_PAGE_CUSTOMFUNCTION_SHOW ShlyuzWelcomeShown
  !insertmacro MUI_PAGE_WELCOME
!macroend

; This hook runs immediately before the stock real extraction/progress page.
!macro customPageAfterChangeDir
  !define MUI_PAGE_HEADER_TEXT "Подготовка убежища"
  !define MUI_PAGE_HEADER_SUBTEXT "Распаковка игры и локального голоса. Не закрывайте окно."
  !define MUI_INSTFILESPAGE_FINISHHEADER_TEXT "Комплект установлен"
  !define MUI_INSTFILESPAGE_FINISHHEADER_SUBTEXT "Готово к автономной игре."
  !define MUI_PAGE_CUSTOMFUNCTION_SHOW ShlyuzProgressShown
!macroend

!macro customFinishPage
  !define MUI_FINISHPAGE_TITLE "ШЛЮЗ готов"
  !define MUI_FINISHPAGE_TEXT "Установка завершена.$\r$\n$\r$\nЗапустите «Шлюз» с рабочего стола или из меню «Пуск». Подключите телевизор и телефоны к одной локальной сети, затем отсканируйте код на общем экране.$\r$\n$\r$\nГолосовой движок уже включён в комплект."
  !define MUI_FINISHPAGE_BUTTON "Готово"
  !insertmacro MUI_PAGE_FINISH
!macroend

!macro customUnWelcomePage
  !define MUI_WELCOMEPAGE_TITLE "ШЛЮЗ — закрытие убежища"
  !define MUI_WELCOMEPAGE_TITLE_3LINES
  !define MUI_WELCOMEPAGE_TEXT "Удалится игра, её иллюстрации и встроенный голосовой движок.$\r$\n$\r$\nПеред удалением завершите партию и закройте игру. Системные файлы и другие приложения не затрагиваются."
  !define MUI_PAGE_CUSTOMFUNCTION_SHOW un.ShlyuzWelcomeShown
  !insertmacro MUI_UNPAGE_WELCOME
!macroend

; The stock per-user uninstall mode page consumes the next SHOW hook even
; when skipped; use the supported actual removal section hook instead.
!macro customUnInstall
  ${IfNot} ${Silent}
    Call un.ShlyuzProgressShown
  ${EndIf}
!macroend

; The stock assisted template inserts MUI_UNPAGE_FINISH after this hook.
!macro customUninstallPage
  !define MUI_FINISHPAGE_TITLE "ШЛЮЗ закрыт"
  !define MUI_FINISHPAGE_TEXT "Удаление завершено. Игра и встроенный голосовой движок удалены."
  !define MUI_FINISHPAGE_BUTTON "Готово"
!macroend

; Use real native controls; no simulated progress. The measured dialog
; contains nested page #32770, status 1006 and msctls_progress32 1004.
; Keep native action buttons and status text intact.
!macro ShlyuzProgressPalette STATUS
  Push $0
  Push $1
  Push $2
  Push $3
  Push $4
  Push $5
  Push $6
  FindWindow $0 "#32770" "" $HWNDPARENT
  SetCtlColors $0 EDE0C6 20282A
  GetDlgItem $1 $0 1004
  System::Call 'uxtheme::SetWindowTheme(p r1,w "",w "") i'
  SendMessage $1 0x2001 0 0x00434B4D
  SendMessage $1 0x409 0 0x0045B5E4
  ; Move the existing native status label directly beneath the actual bar.
  ; Derive coordinates from the bar's current DPI-adjusted HWND rectangle.
  System::Alloc 16
  Pop $2
  System::Call 'user32::GetWindowRect(p r1,p r2)i'
  System::Call 'user32::MapWindowPoints(p 0,p r0,p r2,i 2)i'
  System::Call '*$2(i .r3,i .r4,i .r5,i .r6)'
  System::Free $2
  IntOp $5 $5 - $3
  IntOp $2 $6 - $4
  IntOp $4 $2 / 2
  IntOp $4 $6 + $4
  IntOp $6 $2 * 2
  GetDlgItem $1 $0 1006
  System::Call 'user32::MoveWindow(p r1,i r3,i r4,i r5,i r6,i 1)i'
  SetCtlColors $1 EDE0C6 20282A
  SendMessage $1 ${WM_SETTEXT} 0 "STR:${STATUS}"
  GetDlgItem $1 $HWNDPARENT 1037
  SetCtlColors $1 EDE0C6 20282A
  GetDlgItem $1 $HWNDPARENT 1038
  SetCtlColors $1 EDE0C6 20282A
  Pop $6
  Pop $5
  Pop $4
  Pop $3
  Pop $2
  Pop $1
  Pop $0
!macroend

!macro customHeader
  !ifndef BUILD_UNINSTALLER
    Function ShlyuzWelcomeShown
      GetDlgItem $0 $HWNDPARENT 1
      SendMessage $0 ${WM_SETTEXT} 0 "STR:Установить"
    FunctionEnd
    Function ShlyuzProgressShown
      !insertmacro ShlyuzProgressPalette "Подготовка локальных файлов…"
    FunctionEnd
  !else
    Function un.ShlyuzWelcomeShown
      GetDlgItem $0 $HWNDPARENT 1
      SendMessage $0 ${WM_SETTEXT} 0 "STR:Удалить"
    FunctionEnd
    Function un.ShlyuzProgressShown
      !insertmacro ShlyuzProgressPalette "Удаление локальных файлов…"
    FunctionEnd
  !endif
!macroend
