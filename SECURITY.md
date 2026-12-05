# Security Policy

## Supported Versions

| Version | Supported |
| :--- | :--- |
| `1.1.x` | Yes |
| `1.0.x` | Security fixes only |

---

## Privacy & Client-Side Security Architecture

**CodeGalaxy 3D** is engineered as a zero-backend, client-only application:

- **Local Folder Isolation**: Dropped or picked local directories are read exclusively in the browser sandbox via the File System Access API (`getAsFileSystemHandle` / `showDirectoryPicker`). No source files are ever uploaded to external servers.
- **GitHub Token Handling**: Optional Personal Access Tokens entered in the HUD are stored strictly in React memory (`useState`) for the active session and are never persisted to `localStorage`, cookies, or telemetry logs.
- **Safe Syntax Highlighting**: Source files displayed in the Live Code Preview Drawer are rendered via `highlight.js/lib/core` with HTML escaping on fallback paths and capped preview lengths (`48 KB`) to prevent UI freezes on malformed/minified artifacts.

---

## Reporting a Vulnerability

Please **do not** open public GitHub issues for security vulnerabilities.

Instead, report vulnerabilities via GitHub's private Security Advisories page (`https://github.com/opencleave-dev/codegalaxy-3d/security/advisories/new`) or email `opencleave-dev@users.noreply.github.com` with:
- A clear description of the vulnerability and potential impact
- Steps or a minimal proof-of-concept to reproduce the issue
- Affected version or commit SHA

Maintainers aim to acknowledge reports within **48 hours** and provide remediation guidance or a patch release promptly.
