#define MyAppName "Tahmin Arenasi 1.2"
#define MyAppVersion "1.2.0"
#define MyAppPublisher "Tahmin Arenasi"
#define MyAppExeName "TahminArenasi.exe"

[Setup]
AppId={{A21C8D9E-2F74-4A7C-9B31-1D5F6E8A2042}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={autopf}\Tahmin Arenasi 1.2
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
OutputDir=..\installer-output
OutputBaseFilename=TahminArenasi_Kurulum_v{#MyAppVersion}_x64
SetupIconFile=..\Tahmin_Arenasi_Yerel_Windows_Uygulamasi\app.ico
UninstallDisplayIcon={app}\{#MyAppExeName}
ArchitecturesAllowed=x64
ArchitecturesInstallIn64BitMode=x64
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

[Icons]
Name: "{autoprograms}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "Tahmin Arenasi'ni baslat"; Flags: postinstall nowait skipifsilent
