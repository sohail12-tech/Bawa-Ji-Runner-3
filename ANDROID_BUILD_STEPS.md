# Bawa Ji Runner — Android APK Build Instructions

Direct Android APK compilation requires the Android SDK and Gradle toolchain. Follow these steps on your computer to build a signed or debug APK:

1. Extract `bawaji-runner-project.zip`.
2. Open a terminal in the extracted folder and install dependencies:
   ```bash
   npm install
   npm run build
   ```
3. Install Capacitor CLI & Android platform:
   ```bash
   npm install @capacitor/core @capacitor/cli @capacitor/android
   npx cap add android
   npx cap sync android
   ```
4. Open the Android project in Android Studio:
   ```bash
   npx cap open android
   ```
5. In Android Studio, select **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

## Replacing the 4 Character Models (.GLB / .GLTF)

You can import your four `.glb` or `.gltf` character models directly inside the running game:
- Open **Characters** from the main menu.
- Select any of the four runner slots (**Zain**, **Ayesha**, **Tariq**, **Bawaji**).
- Click **Import GLB/GLTF** and choose your model file. It is saved persistently in IndexedDB and used immediately in both preview and gameplay.

## Replacing Voice-Over Audio Clips

Open **Audio & Settings** from the main menu to play, replace, or reset each of the 16 audio event slots. Your uploaded `.aac` voice recording has already been sliced into 10 MP3 clips in `public/assets/audio/`.
