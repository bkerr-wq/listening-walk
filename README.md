# Listening Walk · v0.1.0

A small field recorder and listening journal. Record a sound, add a place you name, weather, habitat and any notes. Play the recording back from the journal. Listening Walk does not classify sounds or automatically attach your GPS position.

## Open locally

From this directory:

```sh
python3 -m http.server 8000
```

Open <http://localhost:8000/>. Microphone access needs HTTPS outside localhost. On a phone, use the published HTTPS link rather than your computer's local network address. To verify path-relative deployment locally, serve the app's parent directory on another port and open `http://localhost:8001/listening-walk/`.

On iPhone, open in Safari, allow the mic on your first recording, and use **Share → Add to Home Screen** if you want an icon. Open the app while online and let it finish loading once before going offline. Safari and an installed Home Screen app may use different local storage; make your test recording in the one you intend to use.

## Recordings and export

- Recordings and notes stay in IndexedDB in the app copy on this device. They are not synced or automatically uploaded.
- Export individual audio files and the JSON metadata separately if you want backups. The JSON does not contain the sound. Exported files can be shared from your device using its normal Share controls.
- Clearing the site's data, removing its installed app, or a device storage cleanup can remove your local journal. Export anything you want to keep.
- FrogID can be opened separately if you want to check a possible frog call. Using Listening Walk never sends it a recording, location or notes automatically.

## Quick release check

1. Serve both at the root and at a subpath. Check the manifest and icons load.
2. On HTTPS, grant mic access, record, save, play, reload and confirm the journal still has the clip and your entered metadata.
3. Export audio and metadata and check each file. Test a mic refusal as well.
4. After the online load, use Airplane Mode and reopen cold; record and play another clip. Confirm nothing is sent out.
5. Increment the service-worker cache version for app-shell changes before publishing. Do not change the local database name just to update the release.
