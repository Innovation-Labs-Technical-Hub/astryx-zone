/// <reference types="node" />
import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import pkg from '../../../package.json';

const source = readFileSync('src/templates/sign-in/sign-in.tsx', 'utf8');

describe('the Sign in file people copy', () => {
  it("carries Meta's full MIT notice", () => {
    const text = source.replace(/\n\s*\*? ?/g, ' ');
    expect(text).toContain('Copyright (c) 2026 Meta Platforms, Inc.');
    expect(text).toContain('Permission is hereby granted, free of charge');
    expect(text).toContain(
      'The above copyright notice and this permission notice shall be included',
    );
    expect(text).toContain('THE SOFTWARE IS PROVIDED "AS IS"');
  });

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

  it('pins the three Astryx packages exactly', () => {
    expect(pkg.dependencies['@astryxdesign/core']).toBe('0.7.34');
    expect(pkg.dependencies['@astryxdesign/theme-neutral']).toBe('0.7.34');
    expect(pkg.devDependencies['@astryxdesign/cli']).toBe('0.7.34');
  });
});
