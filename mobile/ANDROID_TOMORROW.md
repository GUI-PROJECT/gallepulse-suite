# Android on this PC (Windows 11, PowerShell)

Everything below was prepared without the Android SDK. No Gradle build, APK, phone or emulator has been tried yet. The project needs JDK 21 or newer, Android SDK 37, Gradle 9.8.2 (downloads itself) and Node 24 or newer. Phones need Android 8 or newer.

## 1. Install, once
1. Install the newest stable **Android Studio** from https://developer.android.com/studio. Keep "Android SDK" and "Android SDK Platform" ticked.
2. Open it once. In **More Actions > SDK Manager**:
   - *SDK Platforms*: tick **Android API 37**.
   - *SDK Tools*: tick **Android SDK Build-Tools**, **Android SDK Platform-Tools** and **Android SDK Command-line Tools**.
   - Press Apply and accept the licences.
3. Some phones also need the maker's USB driver. For Google phones, tick **Google USB Driver** in *SDK Tools*.

## 2. In every new PowerShell window
```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:Path"
Set-Location C:\GALLE\gallepulse-suite\mobile
node --version
java -version
adb version
```
Java must say 21 or higher.

## 3. Build the debug APK
```powershell
npm install
npm run build:debug
npx cap sync android
Set-Location android
.\gradlew.bat assembleDebug
Set-Location ..
```
The first Gradle run downloads a lot and can take many minutes. The APK is:
`C:\GALLE\gallepulse-suite\mobile\android\app\build\outputs\apk\debug\app-debug.apk`

Use `build:debug`, not `build`. Only the debug build knows the local server and has the developer pages.

## 4. Turn on USB debugging on the phone
1. **Settings > About phone**: tap **Build number** 7 times.
2. **Settings > System > Developer options**: turn on **USB debugging**.
3. Connect the cable, choose **File transfer**, and accept **Allow USB debugging**.

```powershell
adb devices
```
The phone must be listed as `device`.

## 5. Connect to the local server
In a second PowerShell window, and leave it open:
```powershell
Set-Location C:\GALLE\gallepulse-suite
npm run backend
```
In the first window:
```powershell
adb reverse tcp:5180 tcp:5180
adb reverse --list
```
Now 127.0.0.1:5180 on the phone is this PC. Keep the port 5180 on both sides, because the server checks it. Run `adb reverse` again after unplugging the cable or restarting the phone.

## 6. Install and open
```powershell
adb install -r android\app\build\outputs\apk\debug\app-debug.apk
adb shell am start -n lk.gallepulse.visitor/.MainActivity
```

## 7. Check on the phone (only possible with the APK)
- Back: sheet, page, Explore, leave. Both the button and the edge swipe.
- Header and bottom bar clear of the status bar, camera hole and gesture bar, with no double space.
- Status bar icons readable in Day and Night.
- Splash, then the first screen, with no white flash. At most 3 seconds.
- Keyboard: the bottom bar hides and the field stays visible (More > Server).
- SOS opens the dialler with 119 and 1990 already typed. **Do not press call.**
- Live places and sea levels. Airplane mode shows "Offline. Updated ...".
- Largest system text size.
- A place > Directions: the phone's map app opens at the right spot.
- The photo grows from its card and returns with the Back swipe.
- Write a review: the keyboard does not hide the text or the button.
- Explore > Show what is near you: the phone asks only after the tap. Try Allow (precise), Allow (approximate) and Do not allow. Repeat indoors, and with Location turned off.

## 8. Five likely errors
1. **`JAVA_HOME is not set` or `Unsupported class file major version`**: run section 2 again. If the folder is different, look in Android Studio at *Settings > Build Tools > Gradle > Gradle JDK*.
2. **`SDK location not found` or `Failed to install ... licences have not been accepted`**: check `$env:ANDROID_HOME`, then run `& "$env:ANDROID_HOME\cmdline-tools\latest\bin\sdkmanager.bat" --licenses` and answer `y`.
3. **`adb devices` is empty or says `unauthorized`**: unlock the phone and accept the question, try another cable (some only charge), then `adb kill-server` and `adb devices`.
4. **`INSTALL_FAILED_UPDATE_INCOMPATIBLE`**: another build is installed. `adb uninstall lk.gallepulse.visitor` removes it and its saved tickets, then install again.
5. **The app says "No connection yet"**: check that `npm run backend` is running and repeat `adb reverse`. In Chrome on the phone, open `http://127.0.0.1:5180/api/state`. If Chrome shows data but the app does not, the phone's Android may guard 127.0.0.1 for apps that target SDK 37. This is not confirmed: test it by changing `targetSdkVersion` to `36` in `android/variables.gradle`, building again, and tell Claude the result. On the PC, `chrome://inspect` shows the app's own error.

## Before a release (later)
Set `VITE_API_BASE_URL` to the hosted `https://` address, run `npm run build`, `npx cap sync android`, and sign with a key kept outside this repository.
