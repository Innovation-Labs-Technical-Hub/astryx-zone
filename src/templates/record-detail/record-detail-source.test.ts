/// <reference types="node" />
import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';

const source = readFileSync('src/templates/record-detail/record-detail.tsx', 'utf8');

describe('the Record detail file people copy', () => {
  it("carries Meta's full MIT notice", () => {
    const text = source.replace(/\n\s*\*? ?/g, ' ');
    expect(text).toContain('Copyright (c) 2026 Meta Platforms, Inc.');
    expect(text).toContain('Permission is hereby granted, free of charge');
    expect(text).toContain(
      'The above copyright notice and this permission notice shall be included',
    );
    expect(text).toContain('THE SOFTWARE IS PROVIDED "AS IS"');
  });

  it('has the line the header says to uncomment to load on opening', () => {
    expect(source).toMatch(/LOAD ON OPEN:.*\r?\n.*\r?\n  \/\/ useEffect\(\(\) => void reload\(\), \[\]\);/);
    expect(source).toContain('async function reload()');
  });

  it('tells someone who has only the file to set the order number', () => {
    const header = source.slice(0, source.indexOf('MIT License')).replace(/\n\s*\*? ?/g, ' ');
    expect(header).toContain('set ORDER_ID from the address of your page');
  });

  it('imports only React and the pinned Astryx packages', () => {
    const imported = [...source.matchAll(/^import (?:[^'"]*? from )?['"]([^'"]+)['"]/gms)].map(
      match => match[1],
    );
    expect(imported.length).toBeGreaterThan(10);
    for (const name of imported) {
      expect(name).toMatch(/^(react$|@astryxdesign\/(core|theme-neutral)(\/|$))/);
    }
    expect(imported).toContain('@astryxdesign/core/reset.css');
    expect(imported).toContain('@astryxdesign/core/astryx.css');
    expect(imported).toContain('@astryxdesign/theme-neutral/theme.css');
  });
});
