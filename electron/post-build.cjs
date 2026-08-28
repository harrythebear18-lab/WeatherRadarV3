const fs = require('fs');
const path = require('path');

const rootDir = path.join(__dirname, '..', 'dist-electron', 'electron');

// Recursively rename all .js to .cjs and collect local module names
function processDir(dir) {
  const localModules = new Set();
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  // First pass: rename .js → .cjs in this directory
  for (const entry of entries) {
    if (entry.isFile() && entry.name.endsWith('.js')) {
      const oldPath = path.join(dir, entry.name);
      const newName = entry.name.replace('.js', '.cjs');
      fs.renameSync(oldPath, path.join(dir, newName));
      localModules.add(newName.replace('.cjs', ''));
    }
  }

  // Recurse into subdirectories
  for (const entry of entries) {
    if (entry.isDirectory()) {
      const subModules = processDir(path.join(dir, entry.name));
      // Merge subdirectory module names
      for (const m of subModules) localModules.add(m);
    }
  }

  return localModules;
}

// Collect ALL local module names across all directories first
function collectAllModules(dir, base = '') {
  const modules = new Map(); // moduleName -> relative path prefix
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.isFile() && entry.name.endsWith('.cjs')) {
      const modName = entry.name.replace('.cjs', '');
      const relPath = base ? `${base}/${modName}` : modName;
      modules.set(modName, relPath);
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      const modName = entry.name.replace('.js', '');
      const relPath = base ? `${base}/${modName}` : modName;
      modules.set(modName, relPath);
    } else if (entry.isDirectory()) {
      const subBase = base ? `${base}/${entry.name}` : entry.name;
      const subModules = collectAllModules(path.join(dir, entry.name), subBase);
      for (const [k, v] of subModules) modules.set(k, v);
    }
  }

  return modules;
}

// Step 1: Recursively rename .js → .cjs
processDir(rootDir);

// Step 2: Collect all module names with their relative paths
const allModules = collectAllModules(rootDir);

// Step 3: Patch require() paths in all .cjs files recursively
function patchRequires(dir, base = '') {
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.isFile() && entry.name.endsWith('.cjs')) {
      const fp = path.join(dir, entry.name);
      let content = fs.readFileSync(fp, 'utf8');

      // Replace require("./moduleName") and require("./subdir/moduleName") with .cjs
      content = content.replace(
        /require\(["'](\.\/[^"']+)["']\)/g,
        (match, modPath) => {
          // Remove leading ./
          const relPath = modPath.replace(/^\.\//, '');
          // Check if it already has an extension
          if (relPath.endsWith('.cjs') || relPath.endsWith('.js')) return match;

          // Try to find this module in our collected set
          if (allModules.has(relPath)) {
            return `require("./${relPath}.cjs")`;
          }

          // Also check just the last segment (for cross-directory requires)
          const lastSeg = relPath.split('/').pop();
          if (allModules.has(lastSeg)) {
            const fullPath = allModules.get(lastSeg);
            return `require("./${fullPath}.cjs")`;
          }

          return match;
        }
      );

      fs.writeFileSync(fp, content);
    } else if (entry.isDirectory()) {
      patchRequires(path.join(dir, entry.name), base ? `${base}/${entry.name}` : entry.name);
    }
  }
}

patchRequires(rootDir);

console.log('Post-build: recursively renamed .js → .cjs and patched require paths');
