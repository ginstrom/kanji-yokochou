import { defineConfig } from "vite";

// The KanjiVG-derived stroke data (CC BY-SA 3.0, src/strokes/kanjivg-k10.json) is emitted as its own chunk,
// dist/assets/kanjivg-*.js, so the licence boundary (design D3) is a file in the build as well as in the source.
// It stays a static import: the entry imports the chunk before it runs, so guides are there when the desk opens.
export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: "kanjivg", test: /src[\\/]strokes[\\/]kanjivg-k10\.json$/ }],
        },
      },
    },
  },
});
