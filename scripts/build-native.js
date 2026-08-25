'use strict';

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');
const nativeRoot = path.join(projectRoot, 'native');
const binRoot = path.join(nativeRoot, 'bin');
const goCache = path.join(os.tmpdir(), 'accessibility-lens-go-cache');

const machOCpu = {
    amd64: 0x01000007,
    arm64: 0x0100000c,
};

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

function readMachOSlice(file, expectedCpu) {
    const data = fs.readFileSync(file);
    if (data.length < 12) {
        throw new Error(`${file} is too small to be a Mach-O executable`);
    }

    const magicLittleEndian = data.readUInt32LE(0);
    const magicBigEndian = data.readUInt32BE(0);
    let cpu;
    let subtype;

    if (magicLittleEndian === 0xfeedfacf) {
        cpu = data.readUInt32LE(4);
        subtype = data.readUInt32LE(8);
    } else if (magicBigEndian === 0xfeedfacf) {
        cpu = data.readUInt32BE(4);
        subtype = data.readUInt32BE(8);
    } else {
        throw new Error(`${file} is not a 64-bit Mach-O executable`);
    }

    if (cpu !== expectedCpu) {
        throw new Error(`${file} contains CPU type 0x${cpu.toString(16)}, expected 0x${expectedCpu.toString(16)}`);
    }

    return { cpu, data, subtype };
}

function align(value, exponent) {
    const boundary = 2 ** exponent;
    return Math.ceil(value / boundary) * boundary;
}

function writeUniversalMachO(destination, definitions) {
    const slices = definitions.map(definition => ({
        ...readMachOSlice(definition.file, definition.cpu),
        alignment: definition.alignment,
    }));
    const headerSize = 8 + slices.length * 20;
    let nextOffset = headerSize;

    for (const slice of slices) {
        nextOffset = align(nextOffset, slice.alignment);
        slice.offset = nextOffset;
        nextOffset += slice.data.length;
        if (slice.offset > 0xffffffff || slice.data.length > 0xffffffff) {
            throw new Error('Mach-O slice exceeds the 32-bit FAT format limit');
        }
    }

    const universal = Buffer.alloc(nextOffset);
    universal.writeUInt32BE(0xcafebabe, 0);
    universal.writeUInt32BE(slices.length, 4);

    slices.forEach((slice, index) => {
        const entry = 8 + index * 20;
        universal.writeUInt32BE(slice.cpu, entry);
        universal.writeUInt32BE(slice.subtype, entry + 4);
        universal.writeUInt32BE(slice.offset, entry + 8);
        universal.writeUInt32BE(slice.data.length, entry + 12);
        universal.writeUInt32BE(slice.alignment, entry + 16);
        slice.data.copy(universal, slice.offset);
    });

    fs.mkdirSync(path.dirname(destination), { recursive: true });
    const temporary = `${destination}.${process.pid}.tmp`;
    fs.writeFileSync(temporary, universal, { mode: 0o755 });
    replaceFile(temporary, destination);
    console.log(`Built ${path.relative(projectRoot, destination)} (Universal 2)`);
}

function buildMac() {
    const amd64 = outputPath('darwin-amd64', 'accessibility_lens_native');
    const arm64 = outputPath('darwin-arm64', 'accessibility_lens_native');
    const universal = outputPath('darwin-universal', 'accessibility_lens_native');

    buildGoBinary('darwin', 'amd64', amd64);
    buildGoBinary('darwin', 'arm64', arm64);
    writeUniversalMachO(universal, [
        { file: amd64, cpu: machOCpu.amd64, alignment: 12 },
        { file: arm64, cpu: machOCpu.arm64, alignment: 14 },
    ]);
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
