# PixelKit — Image Utility Studio

PixelKit is a browser-based image workspace built with React, Vite, Tailwind CSS, and the Canvas API. Uploads stay in the browser; there is no image-processing backend.

## Features

- Compress and convert images to JPEG, PNG, or WebP with a live preview.
- Resize, crop, rotate, and adjust brightness, contrast, and saturation.
- Inspect browser-readable file metadata, encode an image as a Base64 data URL, and pick pixel colors.
- Add text watermarks or meme captions, round image corners, resize to a square post, remove a uniform corner-matched background color, and split images into a ZIP of tiles.
- Light and dark themes, responsive layouts, tool search, and local theme/recent-tool preferences.

## Run locally

```sh
npm install
npm run dev
```

Create a production build with `npm run build` and inspect it with `npm run preview`.

## Deployment

The included GitHub Actions workflow builds and publishes `dist` to GitHub Pages. In Actions, Vite uses the repository project path; local development and preview use `/`. Enable GitHub Pages with **GitHub Actions** as the source in repository settings. Replace `YOUR_PRODUCTION_DOMAIN` in the canonical, Open Graph, robots, and sitemap metadata before asking search engines to index the site.

## Privacy and limitations

Image processing is performed locally in the browser. PixelKit does not send image files to a server. The app limits uploads to 40 MB to reduce browser memory pressure. Browser decoding support determines which input formats work. Animated images are treated as a single browser-decoded frame. Metadata is limited to what the File API and image decoder expose; EXIF and GPS data are not read.

Background removal is a simple solid-color operation based on the average corner color. It is not AI subject segmentation and can remove similar colors in the foreground. The current tool set does not include local AI or PDF export.

## Stack

React, Vite, Tailwind CSS, Lucide React, Canvas API, File API, and JSZip.
