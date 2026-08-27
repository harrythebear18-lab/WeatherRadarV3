const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..', 'dist-electron', 'electron');

// Rename all .js to .cjs
for (const f of fs.readdirSync(dir)) {
  if (f.endsWith('.js')) {
    fs.renameSync(path.join(dir, f), path.join(dir, f.replace('.js', '.cjs')));
  }
}

// Patch local require() paths to use .cjs extension
const cjsFiles = fs.readdirSync(dir).filter(f => f.endsWith('.cjs'));
const localModules = new Set(cjsFiles.map(f => f.replace('.cjs', '')));

for (const f of cjsFiles) {
  const fp = path.join(dir, f);
  let content = fs.readFileSync(fp, 'utf8');
  // Replace require("./moduleName") with require("./moduleName.cjs") for local modules
  content = content.replace(
    /require\(["']\.\/([a-zA-Z0-9_]+)["']\)/g,
    (match, modName) => {
      if (localModules.has(modName)) {
        return `require("./${modName}.cjs")`;
      }
      return match;
    }
  );
  fs.writeFileSync(fp, content);
}

console.log('Post-build: renamed .js → .cjs and patched local require paths');
