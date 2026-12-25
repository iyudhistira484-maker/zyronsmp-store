# Third-party notices

This project vendors two MIT-licensed skill sets. Copies live in `.claude/skills/` and
`.agents/skills/` (identical content, installed for different AI clients).
Neither is affiliated with Roblox Corporation beyond the official plugin noted below.

## 1. EL4CTEO/roblox-skills (23 skills)

- Source: <https://github.com/EL4CTEO/roblox-skills>
- Pinned commit: `1cf65e4ca987b65ba2705f8ce6901aa66fc44d42` (2026-12-25)
- Installed skills: `roblox-luau`, `roblox-architecture`, `roblox-networking`,
  `roblox-security`, `roblox-code-review`, `roblox-data-stores`, `roblox-monetization`,
  `roblox-analytics-liveops`, `roblox-open-cloud`, `roblox-game-systems`,
  `roblox-characters-animation`, `roblox-npc-ai`, `roblox-physics`, `roblox-input`,
  `roblox-ui`, `roblox-audio`, `roblox-world-building`, `roblox-text-chat`,
  `roblox-performance`, `roblox-teleport-matchmaking`, `roblox-testing`, `roblox-tooling`,
  `roblox-studio-mcp` (each `SKILL.md` plus its `references/`).

```
MIT License

Copyright (c) 2026 EL4CTEO

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

To update: `npx skills add EL4CTEO/roblox-skills -a claude-code -a codex -a cursor -y`
(or re-run that repo's `scripts/install.sh`), then update the pinned commit above.

## 2. Roblox/roblox-studio-agent-plugin — `roblox-get-started` skill (Roblox Corporation)

- Source: <https://github.com/Roblox/roblox-studio-agent-plugin>
- Pinned commit: `57d72048b1d36da3621628dc280baa86e0c6b125` (2026-12-25), plugin v0.2.3
- Installed: only `skills/roblox-get-started/` (`SKILL.md`, `SECURITY.md`,
  `references/connect.md`, `references/install.md`, `references/troubleshoot.md`),
  as `roblox-get-started` in `.claude/skills/` and `.agents/skills/`.
  The plugin's MCP registration was **not** vendored — this repo registers Roblox Studio's
  built-in MCP server directly (see `docs/roblox-mcp-setup.md`), or you can install the
  official plugin in your client (`/plugin` in Claude Code; Codex marketplace) instead.

```
MIT License

Copyright (c) 2026 Roblox Corporation

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 3. SyphoDev-yt/roblox-ai-skills (3 skills: 3D models, maps, textures)

- Source: <https://github.com/SyphoDev-yt/roblox-ai-skills>
- Pinned commit: `cf6891a952c9dff7c6d102fc4fcedac8947bb90c` (2026-12-25)
- Installed: `roblox-3d-model`, `roblox-map`, `roblox-texture-gen`
  (skill folders only; their installers were not run. The 3D-model skill's
  Blender pipeline needs a local Blender install to execute its scripts.)
- Licence (upstream `LICENSE`, paraphrased key terms): free to use and modify
  in your own projects, including commercial Roblox games; you may not sell
  the skills or a modified copy, or put them in a paid bundle; **if you share
  them for free, link back to the SyphoDev YouTube channel as the source:
  <https://www.youtube.com/@SyphoDev>** (this repository does so here and in
  the README). Some reference files adapt MIT/Apache-2.0 material that stays
  under its own licence — see upstream `THIRD_PARTY_NOTICES.txt` at the pinned
  commit. Provided as is, with no warranty.

## 4. zriptic/roclicks-skills — `studify`

- Source: <https://github.com/zriptic/roclicks-skills>
- Pinned commit: `a8b66c1bb9cad59cc7c188a0688e80a0637a9f55` (2026-12-25)
- Installed: `studify` only (stud-style maps/buildings/props in Studio).

```
MIT License

Copyright (c) 2026 RoClicks (roclicks.gg)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 5. nonlooped/roblox-suite (3 skills: VFX, gamepasses, audit)

- Source: <https://github.com/nonlooped/roblox-suite>
- Pinned commit: `7c32357fc1e3957599d5959d5c8da88616e5ae8d` (2026-12-25)
- Installed: `roblox-vfx`, `roblox-gamepasses`, `roblox-audit` only (the rest
  of the suite overlaps the EL4CTEO pack already installed).

```
MIT License

Copyright (c) 2026 nonlooped

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

Roblox Studio's MCP server itself is part of Roblox Studio and is not redistributed here;
see <https://create.roblox.com/docs/studio/mcp> and Roblox's Terms of Use.
