'use strict';

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');
const nativeRoot = path.join(projectRoot, 'native');
const binRoot = path.join(nativeRoot, 'bin');
const goCache = path.join(os.tmpdir(), 'accessibility-lens-go-cache');

function outputPath(...segments) {
    return path.join(binRoot, ...segments);
}

function replaceFile(source, destination) {
    fs.copyFileSync(source, destination);
    fs.rmSync(source);
}

function buildGoBinary(goos, goarch, destination) {
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.mkdirSync(goCache, { recursive: true });

    const temporary = `${destination}.${process.pid}.tmp`;
    fs.rmSync(temporary, { force: true });

    const result = spawnSync('go', ['build', '-trimpath', '-o', temporary, './cmd/accessibility_lens_native'], {
        cwd: nativeRoot,
        env: {
            ...process.env,
            CGO_ENABLED: '0',
            GOARCH: goarch,
            GOCACHE: goCache,
            GOOS: goos,
        },
        stdio: 'inherit',
    });

    if (result.error) {
        fs.rmSync(temporary, { force: true });
        throw result.error;
    }
    if (result.status !== 0) {
        fs.rmSync(temporary, { force: true });
        throw new Error(`Go build failed for ${goos}/${goarch}`);
    }

    fs.chmodSync(temporary, 0o755);
    replaceFile(temporary, destination);
    console.log(`Built ${path.relative(projectRoot, destination)}`);
}

function buildMac() {
    buildGoBinary('darwin', 'amd64', outputPath('darwin-x64', 'accessibility_lens_native'));
    buildGoBinary('darwin', 'arm64', outputPath('darwin-arm64', 'accessibility_lens_native'));
}

function buildWindows() {
    buildGoBinary('windows', 'amd64', outputPath('win32-x64', 'accessibility_lens_native.exe'));
}

function main() {
    const target = process.argv[2] || 'all';
    if (!['all', 'mac', 'win'].includes(target)) {
        throw new Error(`Unknown target "${target}". Expected all, mac, or win.`);
    }

    if (target === 'all' || target === 'win') {
        buildWindows();
    }
    if (target === 'all' || target === 'mac') {
        buildMac();
    }
}

try {
    main();
} catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
}
