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

Roblox Studio's MCP server itself is part of Roblox Studio and is not redistributed here;
see <https://create.roblox.com/docs/studio/mcp> and Roblox's Terms of Use.
