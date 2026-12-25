import { describe, expect, it } from 'vitest';
import { groupParent, groupsInside, moveGroup } from './groupMove';
import { parse } from './mermaid';

const nested = `flowchart TD
  subgraph Outer[外側]
    subgraph Inner[内側]
      A[作業A] --> B[作業B]
    end
    C[作業C]
  end
  subgraph Other[別の箱]
    D[作業D]
  end
  B --> C --> D
  linkStyle 0 stroke:#f00
  linkStyle 2 stroke:#00f`;

describe('groupParent / groupsInside', () => {
  it('reads the nesting of a flowchart', () => {
    expect(groupParent(nested, 'flowchart', 'Inner')).toBe('Outer');
    expect(groupParent(nested, 'flowchart', 'Outer')).toBe('');
    expect(groupParent(nested, 'flowchart', 'Nope')).toBeUndefined();
    expect(groupsInside(nested, 'flowchart', 'Outer')).toEqual(['Inner']);
  });
  it('does not move a swimlane lane', () => {
    const lanes = 'swimlane-beta LR\n  subgraph A\n    x\n  end\n  subgraph B\n    y\n  end';
    expect(groupParent(lanes, 'flowchart', 'A')).toBeUndefined();
    expect(moveGroup(lanes, 'flowchart', 'A', 'B')).toBeUndefined();
  });
});

describe('moveGroup: flowchart', () => {
  it('moves a nested box into another box, with its contents and indentation', async () => {
    const moved = moveGroup(nested, 'flowchart', 'Inner', 'Other');
    expect(moved).toBe(`flowchart TD
  subgraph Outer[外側]
    C[作業C]
  end
  subgraph Other[別の箱]
    D[作業D]
    subgraph Inner[内側]
      A[作業A] --> B[作業B]
    end
  end
  B --> C --> D
  linkStyle 0 stroke:#f00
  linkStyle 2 stroke:#00f`);
    await expect(parse(moved ?? '')).resolves.toBeTruthy();
    expect(groupParent(moved ?? '', 'flowchart', 'Inner')).toBe('Other');
  });
  it('moves a nested box out of every box, after the outermost one', () => {
    expect(moveGroup(nested, 'flowchart', 'Inner', '')).toBe(`flowchart TD
  subgraph Outer[外側]
    C[作業C]
  end
  subgraph Inner[内側]
    A[作業A] --> B[作業B]
  end
  subgraph Other[別の箱]
    D[作業D]
  end
  B --> C --> D
  linkStyle 0 stroke:#f00
  linkStyle 2 stroke:#00f`);
  });
  it('moves a box into an earlier box and keeps linkStyle on the same arrows', () => {
    const code = `flowchart TD
  subgraph P
    X --> Y
  end
  subgraph Q
    M --> N
  end
  linkStyle 1 stroke:#f00`;
    expect(moveGroup(code, 'flowchart', 'Q', 'P')).toBe(`flowchart TD
  subgraph P
    X --> Y
    subgraph Q
      M --> N
    end
  end
  linkStyle 1 stroke:#f00`);
    expect(moveGroup(code, 'flowchart', 'P', 'Q')).toBe(`flowchart TD
  subgraph Q
    M --> N
    subgraph P
      X --> Y
    end
  end
  linkStyle 0 stroke:#f00`);
  });
  it('refuses a move into itself, into a box inside it, or to where it is', () => {
    expect(moveGroup(nested, 'flowchart', 'Outer', 'Outer')).toBeUndefined();
    expect(moveGroup(nested, 'flowchart', 'Outer', 'Inner')).toBeUndefined();
    expect(moveGroup(nested, 'flowchart', 'Inner', 'Outer')).toBeUndefined();
    expect(moveGroup(nested, 'flowchart', 'Outer', '')).toBeUndefined();
    expect(moveGroup(nested, 'flowchart', 'Inner', 'Nope')).toBeUndefined();
  });
});

describe('moveGroup: architecture', () => {
  const arch = `architecture-beta
  group cloud(cloud)[Cloud]
  group net(server)[Network] in cloud
  group other(cloud)[Other]
  service web(server)[Web] in net
  service db(database)[DB] in other`;
  it('moves a group into another group and out of every one', async () => {
    const moved = moveGroup(arch, 'architecture', 'net', 'other');
    expect(moved).toContain('  group net(server)[Network] in other');
    expect(moved?.indexOf('group other')).toBeLessThan(moved?.indexOf('group net') ?? 0);
    await expect(parse(moved ?? '')).resolves.toBeTruthy();
    expect(moveGroup(arch, 'architecture', 'net', '')).toContain('  group net(server)[Network]\n');
    expect(groupParent(arch, 'architecture', 'net')).toBe('cloud');
    expect(groupsInside(arch, 'architecture', 'cloud')).toEqual(['net']);
  });
  it('refuses a cycle and a move to where it is', () => {
    expect(moveGroup(arch, 'architecture', 'cloud', 'net')).toBeUndefined();
    expect(moveGroup(arch, 'architecture', 'net', 'cloud')).toBeUndefined();
    expect(moveGroup(arch, 'architecture', 'cloud', 'cloud')).toBeUndefined();
  });
});
