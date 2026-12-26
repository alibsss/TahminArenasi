#define MyAppName "Tahmin Arenasi"
#define MyAppVersion "1.10.0"
#define MyAppPublisher "Tahmin Arenasi"
#define MyAppExeName "TahminArenasi13.exe"

[Setup]
AppId={{B31D9EAF-3A85-4B8D-AC42-2E6A7F9B3153}
AppName=TAHMİN ARENASI
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={autopf}\TAHMİN ARENASI 1.3 YENİ
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
OutputDir=..\installer-output
OutputBaseFilename=TAHMIN_ARENASI_1.10.0_KURULUM_x64
SetupIconFile=..\Tahmin_Arenasi_Yerel_Windows_Uygulamasi\app.ico
UninstallDisplayIcon={app}\{#MyAppExeName}
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequired=admin
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
CloseApplications=yes
RestartApplications=no

[Languages]
Name: "turkish"; MessagesFile: "compiler:Languages\Turkish.isl"

[Tasks]
Name: "desktopicon"; Description: "Masaustune kisayol olustur"; GroupDescription: "Ek secenekler:"; Flags: unchecked

[Files]
Source: "..\Tahmin_Arenasi_Yerel_Windows_Uygulamasi\bin\Release\net8.0-windows\win-x64\publish\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

; 1.3 kisayollari yeni adla degistirilir; oyun kayitlari %AppData% altinda durur ve silinmez.
[InstallDelete]
Type: files; Name: "{autoprograms}\Tahmin Arenasi 1.3.lnk"
Type: files; Name: "{autodesktop}\Tahmin Arenasi 1.3.lnk"

[Icons]
Name: "{autoprograms}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "Tahmin Arenasi'ni baslat"; Flags: postinstall nowait skipifsilent
