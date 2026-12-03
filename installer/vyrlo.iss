; Vyrlo installer (Inno Setup 6). Build it with `npm run build:installer`, which stages the files and passes
; AppVersion and Stage. Per-user install, no admin rights; only the Visual C++ Runtime step may ask for permission.

#ifndef AppVersion
  #define AppVersion "0.0.0"
#endif
#ifndef Stage
  #error Build with npm run build:installer (Stage is not set)
#endif

[Setup]
; Never change AppId: it is how Windows and updates recognise an existing Vyrlo install.
AppId={{8C5E2B1A-4F7D-4E3B-9A61-2D0F5C7B9E14}
AppName=Vyrlo
AppVersion={#AppVersion}
AppVerName=Vyrlo {#AppVersion}
AppPublisher=KoolDudeDev
AppPublisherURL=https://github.com/KoolDudeGameDev/vyrlo-releases
AppSupportURL=https://ko-fi.com/kooldudedev
DefaultDirName={localappdata}\Programs\Vyrlo
DefaultGroupName=Vyrlo
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
OutputBaseFilename=Vyrlo-Setup-{#AppVersion}
SetupIconFile=vyrlo.ico
; The licence terms page. Silent installs (in-app updates) skip it: the user accepted the terms when first installing.
LicenseFile={#Stage}\LICENSE
UninstallDisplayIcon={app}\vyrlo.ico
UninstallDisplayName=Vyrlo
Compression=lzma2/max
SolidCompression=yes
LZMANumBlockThreads=4
WizardStyle=modern
SetupLogging=yes
; Everything Setup starts inherits RedirectionGuard, even "as original user" in a per-user install. It makes uv fail
; ("untrusted mount point", os error 448): uv links its Python version folder with a junction, and Vyrlo started
; from the Finish page would hit the same link. The guard protects elevated installers writing to shared folders;
; this one is per-user, no admin, into the user's own folder.
RedirectionGuard=no

[Messages]
WelcomeLabel2=This installs Vyrlo [ver] and everything it needs: the video tools, the speech recognizer, face tracking and the speech models.%n%nKeep the internet on: setting up downloads about 1 to 3 GB and takes a few minutes.

[InstallDelete]
; An update replaces the app's own folders. Projects (work), models and downloads (.cache), Python (.venv) and
; settings (.env) are never touched, except the one unused .cache folder below.
Type: filesandordirs; Name: "{app}\server"
Type: filesandordirs; Name: "{app}\web"
Type: filesandordirs; Name: "{app}\workers"
Type: filesandordirs; Name: "{app}\scripts"
Type: filesandordirs; Name: "{app}\assets"
Type: filesandordirs; Name: "{app}\presets"
Type: filesandordirs; Name: "{app}\docs"
Type: filesandordirs; Name: "{app}\node_modules"
Type: filesandordirs; Name: "{app}\runtime"
; Template reference videos that earlier versions downloaded; nothing uses them now.
Type: filesandordirs; Name: "{app}\.cache\references"

[Files]
Source: "{#Stage}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\Vyrlo"; Filename: "{app}\runtime\node\node.exe"; Parameters: """{app}\scripts\launch.mjs"""; WorkingDir: "{app}"; IconFilename: "{app}\vyrlo.ico"; Comment: "Turn long videos into Shorts"
Name: "{autodesktop}\Vyrlo"; Filename: "{app}\runtime\node\node.exe"; Parameters: """{app}\scripts\launch.mjs"""; WorkingDir: "{app}"; IconFilename: "{app}\vyrlo.ico"; Comment: "Turn long videos into Shorts"

[Run]
Filename: "{app}\runtime\node\node.exe"; Parameters: """{app}\scripts\launch.mjs"""; WorkingDir: "{app}"; Description: "Start Vyrlo now"; Flags: postinstall nowait; Check: SetupFinished

[Code]
const
  STEP_COUNT = 5;
var
  StepsOk: Boolean;
  DeleteData: Boolean;

function SetupFinished: Boolean;
begin
  Result := StepsOk;
end;

function GB(N: Integer): Int64;
begin
  Result := N;
  Result := Result * 1024 * 1024 * 1024;
end;

{ Folder page: warn about OneDrive (it would upload several GB) and about a nearly full drive. }
function NextButtonClick(CurPageID: Integer): Boolean;
var
  Dir: String;
  Free, Total: Int64;
begin
  Result := True;
  if CurPageID <> wpSelectDir then Exit;
  Dir := WizardDirValue;
  if Pos('onedrive', Lowercase(Dir)) > 0 then
    Result := MsgBox('This folder is inside OneDrive. Vyrlo keeps videos, renders and speech models here (several GB), and OneDrive would upload all of it.' + #13#10#13#10 + 'Install here anyway?', mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES;
  if Result and GetSpaceOnDisk64(ExtractFileDrive(Dir) + '\', Free, Total) and (Free < GB(15)) then
    Result := MsgBox('Only ' + IntToStr(Free div GB(1)) + ' GB is free on this drive. Vyrlo needs about 15 GB for speech models, downloads and renders.' + #13#10#13#10 + 'Install here anyway?', mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES;
end;

function StepName(I: Integer): String;
begin
  case I of
    0: Result := 'vcredist';
    1: Result := 'setup';
    2: Result := 'faces';
    3: Result := 'gpu';
  else
    Result := 'models';
  end;
end;

function StepLabel(I: Integer): String;
begin
  case I of
    0: Result := 'Checking the Microsoft Visual C++ Runtime';
    1: Result := 'Installing the speech recognizer and video downloader';
    2: Result := 'Installing face tracking';
    3: Result := 'Checking the graphics card';
  else
    Result := 'Downloading the speech models';
  end;
end;

{ install-step.mjs writes why a step failed, in plain words, to install-step.txt. }
function StepReason(App: String): String;
var
  Text: AnsiString;
begin
  if LoadStringFromFile(App + '\install-step.txt', Text) then
    Result := String(Text)
  else
    Result := 'The step stopped without saying why. Click Try again. If it keeps failing, send the file install.log from ' + App + ' to whoever set up Vyrlo for you.';
end;

{ Runs the five setup steps after the files are copied. Each failure offers Try again, Open the log or Stop. }
function RunSteps: Boolean;
var
  Page: TOutputMarqueeProgressWizardPage;
  App, Node: String;
  I, Code, Answer: Integer;
begin
  Result := False;
  App := ExpandConstant('{app}');
  Node := App + '\runtime\node\node.exe';
  Page := CreateOutputMarqueeProgressPage('Setting up Vyrlo', 'This takes a few minutes the first time. Keep the internet on.');
  Page.Show;
  try
    for I := 0 to STEP_COUNT - 1 do
    begin
      repeat
        Page.SetText(StepLabel(I) + '...', 'Step ' + IntToStr(I + 1) + ' of ' + IntToStr(STEP_COUNT));
        Page.Animate;
        if Exec(Node, '"' + App + '\scripts\install-step.mjs" ' + StepName(I), App, SW_HIDE, ewWaitUntilTerminated, Code) and (Code = 0) then
          Break;
        Answer := IDNO;
        while Answer = IDNO do
        begin
          Answer := TaskDialogMsgBox(StepLabel(I) + ' did not finish', StepReason(App), mbError, MB_YESNOCANCEL, ['Try again', 'Open the log', 'Stop'], 0);
          if Answer = IDNO then
            ShellExec('open', App + '\install.log', '', '', SW_SHOWNORMAL, ewNoWait, Code);
        end;
        if Answer = IDCANCEL then
        begin
          MsgBox('Vyrlo is installed but not fully set up yet. Run this installer again to finish; it continues where it stopped.', mbInformation, MB_OK);
          Exit;
        end;
      until False;
    end;
    Result := True;
  finally
    Page.Hide;
  end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then
    StepsOk := RunSteps;
end;

{ Uninstall: the app files always go. Projects, settings and models only when the person says so. }
procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  App: String;
begin
  App := ExpandConstant('{app}');
  if CurUninstallStep = usUninstall then
    DeleteData := (not UninstallSilent) and (MsgBox('Also delete your Vyrlo projects, settings and downloaded speech models?' + #13#10#13#10 + 'Choose No to keep them in ' + App + '.', mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES);
  if CurUninstallStep = usPostUninstall then
  begin
    DelTree(App + '\.venv', True, True, True);
    DelTree(App + '\.cache\tmp', True, True, True);
    DeleteFile(App + '\install.log');
    DeleteFile(App + '\install-step.txt');
    if DeleteData then
    begin
      DelTree(App + '\work', True, True, True);
      DelTree(App + '\.cache', True, True, True);
      DeleteFile(App + '\.env');
      { The app also reads settings saved under these names by Notepad or Explorer. }
      DeleteFile(App + '\.env.txt');
      DeleteFile(App + '\.env.env');
      DeleteFile(App + '\env');
    end;
    RemoveDir(App);
  end;
end;
