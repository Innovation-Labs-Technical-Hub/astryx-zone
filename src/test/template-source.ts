/// <reference types="node" />
import {readFileSync} from 'node:fs';
import {expect, it} from 'vitest';

/** What somebody copies: the notice, what the header says to change, and the imports. */
export function testTemplateSource(id: string, named: string[]) {
  const source = readFileSync(`src/templates/${id}/${id}.tsx`, 'utf8').replaceAll('\r\n', '\n');
  const unwrapped = (text: string) => text.replace(/\n\s*\*? ?/g, ' ');

  it("carries Meta's full MIT notice", () => {
    const text = unwrapped(source);
    expect(text).toContain('Copyright (c) 2026 Meta Platforms, Inc.');
    expect(text).toContain('Permission is hereby granted, free of charge');
    expect(text).toContain('The above copyright notice and this permission notice shall be included');
    expect(text).toContain('THE SOFTWARE IS PROVIDED "AS IS"');
    expect(text).toContain('OUT OF OR IN CONNECTION WITH THE SOFTWARE');
  });

  it('names, in the header alone, everything a reader must change', () => {
    const header = unwrapped(source.slice(0, source.indexOf('MIT License')));
    for (const name of [...named, 'index.css']) expect(header).toContain(name);
  });

  if (named.includes('LOAD ON OPEN')) {
    it('keeps the line to uncomment for loading on open', () => {
      expect(source).toMatch(/^\s*\/\/ useEffect\(\(\) => void reload\(/m);
    });
  }

  it('imports only React and the pinned Astryx packages', () => {
    const imported = [...source.matchAll(/^import (?:[^'"]*? from )?['"]([^'"]+)['"]/gms)].map(
      match => match[1],
    );
    expect(imported.length).toBeGreaterThan(5);
    for (const name of imported) {
      expect(name).toMatch(/^(react$|@astryxdesign\/(core|theme-neutral)(\/|$))/);
    }
    expect(imported).toContain('@astryxdesign/core/reset.css');
    expect(imported).toContain('@astryxdesign/core/astryx.css');
    expect(imported).toContain('@astryxdesign/theme-neutral/theme.css');
  });

  it('asks for no remote picture, font or request', () => {
    const code = source.slice(source.indexOf("'use client'"));
    expect(code).not.toMatch(/https?:\/\/|\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage/);
  });
}
