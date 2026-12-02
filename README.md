# Handswipe Viewer

A browser image viewer you can page through by waving your hand in front of the camera.

Load one or more zip files of images (or a folder), and the images inside are sorted by name and shown one at a time. Hand tracking runs in the browser with MediaPipe, so a swipe in the air turns the page.

## Features

- Open zip files, folders, or zip share links (Dropbox links are converted to direct downloads)
- Hand-swipe navigation through the camera, plus screen swipes, edge taps, and arrow keys (F for full screen)
- Adjustable swipe distance, reverse direction, and wrap-around at the ends
- Optional camera preview and hand track bar
- Saved profiles that reload a set of zips, including on another device when they come from links

## Running it

Serve the folder over HTTPS or localhost (the camera needs a secure origin) and open `index.html`. ZIP loading uses JSZip from a CDN. Camera gestures download the MediaPipe hand tracker on demand. On iPhone and Safari, profiles remember file names and ask you to pick the files again.

## Updates and releases

Open the file selection screen to check for updates. Choose **Later** to defer a
waiting release for the current browser session. A manual check offers it again.
Before choosing **Update now**, save any profile changes, clear loaded files, and
close any other Handswipe Viewer windows. Profiles store settings and file names,
links, or browser file handles. Keep your original files so you can reopen them.

Existing installations with the pre-update worker receive the first migration
through the browser's normal lifecycle. Close all viewer windows once the browser
has downloaded the worker, then reopen the app. Later releases use the in-app
update controls.

GitHub Pages serves the static files directly. After changing the app shell, worker,
or icons, generate and verify the release from the repository root:

```sh
python3 tools/release.py 1.0.1 --notes "Describe the changes"
python3 tools/release.py --check
node --test
```

Commit the page, worker, changed assets, and `version.json` together. Before merging
a release, exercise it at the project subpath over localhost or HTTPS with the
previous worker installed. Check the live page, `sw.js`, and `version.json` after
an approved deployment. For rollback, restore the intended working source in a
reviewed branch and generate a fresh release using that source. Keep older caches
while existing clients might still need them.
