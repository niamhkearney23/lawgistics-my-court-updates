import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PUBLIC_DIR } from './http.js';

/**
 * Files a page links to with a short content hash on the end, such as site.css?v=<hash>. An address like that can be
 * cached for a year, and a changed file still reaches readers at once, because a new hash is a new address.
 * The hashes are read once, when the server starts, and only for the files named here.
 */
const VERSIONED = ['css/site.css', 'js/scamhelp.js'];
const VERSIONS = new Map(VERSIONED.map((rel) => {
  try {
    return [rel, crypto.createHash('sha256').update(fs.readFileSync(path.join(PUBLIC_DIR, rel))).digest('hex').slice(0, 10)];
  } catch {
    return [rel, ''];
  }
}));

/** The hash of one of those files. It is '' for any other file, and for one that could not be read. */
export const assetVersion = (rel) => VERSIONS.get(rel) || '';
/** The address a page links to for a file under public/: with its hash on the end when it has one. */
export const asset = (rel) => `/assets/${rel}${assetVersion(rel) ? `?v=${assetVersion(rel)}` : ''}`;

/** Uploaded photographs get a random name each time, so a given address never changes content. */
export const UPLOAD_NAME = /^\d+-[0-9a-f]{12}\.(jpg|png|webp)$/;
