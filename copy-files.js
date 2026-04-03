const fs = require("fs");
const path = require("path");

const filesToCopy = [
  { from: "public/manifest.json", to: "dist/manifest.json" },
  { from: "public/popup.html", to: "dist/popup.html" }
];

const dirsToCopy = [
  { from: "public/icons", to: "dist/icons" }
];

function copyFile(from, to) {
  const toDir = path.dirname(to);
  fs.mkdirSync(toDir, { recursive: true });
  fs.copyFileSync(from, to);
  console.log(`Copied ${from} -> ${to}`);
}

function copyDir(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });

  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
      console.log(`Copied ${srcPath} -> ${destPath}`);
    }
  }
}

for (const file of filesToCopy) {
  if (fs.existsSync(file.from)) {
    copyFile(file.from, file.to);
  }
}

for (const dir of dirsToCopy) {
  copyDir(dir.from, dir.to);
}