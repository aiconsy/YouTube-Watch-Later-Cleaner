// Builds the Chrome Web Store ZIP. Written in plain Node so it gives the same result on
// Windows, macOS and Linux (the CI runner), without PowerShell or a zip program.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { crc32, deflateRawSync, inflateRawSync } from 'node:zlib';

const root = resolve(import.meta.dirname, '..');
const source = resolve(root, 'extension');
const output = resolve(root, 'dist/youtube-watch-later-cleaner.zip');

const files = readdirSync(source, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative(source, join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
  .sort();
if (!files.includes('manifest.json')) throw new Error('manifest.json is missing from extension/');

const DOS_DATE = (1 << 5) | 1; // 1 January 1980: the same input always gives the same ZIP
const UTF8 = 0x0800;
const DEFLATE = 8;
const bodies = [];
const directory = [];
let offset = 0;

for (const name of files) {
  const data = readFileSync(join(source, name));
  const packed = deflateRawSync(data, { level: 9 });
  if (!inflateRawSync(packed).equals(data)) throw new Error(`Could not pack ${name}`);
  const nameBytes = Buffer.from(name, 'utf8');

  // Fields shared by the local header and the directory entry.
  const shared = Buffer.alloc(26);
  shared.writeUInt16LE(20, 0);
  shared.writeUInt16LE(UTF8, 2);
  shared.writeUInt16LE(DEFLATE, 4);
  shared.writeUInt16LE(0, 6);
  shared.writeUInt16LE(DOS_DATE, 8);
  shared.writeUInt32LE(crc32(data), 10);
  shared.writeUInt32LE(packed.length, 14);
  shared.writeUInt32LE(data.length, 18);
  shared.writeUInt16LE(nameBytes.length, 22);

  const local = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), shared, nameBytes, packed]);
  const tail = Buffer.alloc(14);
  tail.writeUInt32LE(offset, 10);
  directory.push(Buffer.concat([Buffer.from('PK\x01\x02\x14\x00', 'latin1'), shared, tail, nameBytes]));
  bodies.push(local);
  offset += local.length;
}

const central = Buffer.concat(directory);
const end = Buffer.alloc(22);
end.write('PK\x05\x06', 0, 'latin1');
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(central.length, 12);
end.writeUInt32LE(offset, 16);

mkdirSync(resolve(root, 'dist'), { recursive: true });
writeFileSync(output, Buffer.concat([...bodies, central, end]));
console.log(`Packaged ${files.length} files in ${output}`);
