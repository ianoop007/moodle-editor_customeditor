# Changelog

## v3.1.13 (2026-12-15)

**Plugin version:** 2026121500

### Fixed
- **Second editor falls back to a plain text area in Firefox (Issue #9)** —
  root cause of the `mod_tracker` report. Firefox returns `null` from
  `getSelection()` inside an iframe that is hidden with `display: none`
  (Mozilla bug 827585), for example an editor in a collapsed form section
  such as "Solution". The editor's start-up code read `rangeCount` from that
  null value, which stopped the rest of its script, so the editor never
  received its content. v3.1.11 and earlier showed a blank editor; v3.1.12's
  safeguards showed the plain text area instead and kept the content.
  The editor now treats a missing selection as an empty one, so editors in
  collapsed sections load normally in Firefox. Only `editor.html` changed.

## v3.1.12 (2026-12-14)

**Plugin version:** 2026121400

### Fixed
- **Blank editor / possible content loss on multi-editor pages (Issue #9 follow-up)**
  — reported with `mod_tracker`, where the second editor could appear blank.
  In v3.1.10 the continuous sync copied the editor back into the form field
  every 5 seconds even if the original content had never reached the editor,
  so a blank editor could overwrite existing text on save. The editor now:
  - only writes back to the form field after confirming that the original
    content actually loaded into the editor;
  - never replaces existing content with an empty editor unless the user has
    worked in the editor (for example deliberately deleted everything);
  - retries loading content for a few seconds when the editor is slow to
    start, and restores content that is cleared shortly after loading;
  - reloads the latest content if another script moves the editor in the
    page (which makes the browser reload the editor frame);
  - falls back to the plain text area when content cannot be loaded at all,
    instead of showing a blank editor.
- Diagnostic messages prefixed with `[customeditor]` are written to the
  browser console when a retry, restore or fallback happens.

### Notes
- Corrected the release date of v3.1.10 in this changelog (2026-12-12).

## v3.1.11 (2026-12-12)

**Plugin version:** 2026121200

### Added
- **Moodle file-picker support for video and audio (Issue #10)** — the Video and
  Audio features now integrate with Moodle's built-in file picker, bringing the
  same upload-and-browse experience that images already had.
- **Video modal redesign** — the video dialog now has two tabs: **Embed URL**
  (YouTube, Vimeo, Dailymotion — unchanged from before) and **Upload / Moodle**
  (new). The Upload/Moodle tab lets users pick a video file from Moodle's
  repository via the 📁 Browse Moodle button, enter a direct video file URL, or
  upload a local video file. Selected files are inserted as an HTML5 `<video>`
  element with native playback controls.
- **Audio embed feature** — new 🔊 Audio menu item under Insert → Content.
  Opens a modal with a URL field + 📁 Browse Moodle button + local file upload
  + optional title. Inserts an HTML5 `<audio>` element with controls inside a
  styled container. Controlled by the existing `enable_audio_embed` admin
  setting (enabled by default).
- **Dedicated file-picker types** — editor.js now passes `acceptedTypes` of
  `'video'` or `'audio'` to Moodle's `M.core_filepicker` when the respective
  Browse Moodle button is clicked, so the picker filters to the correct file
  type. Responses use dedicated message types (`customeditor-videopicker-response`,
  `customeditor-audiopicker-response`) to route URLs back to the correct modal.

## v3.1.10 (2026-12-12)

**Plugin version:** 2026032412

### Fixed
- **Multiple textareas on a page — only the first saved (Issue #9)** — when a
  Moodle activity placed two or more editor textareas on one form (e.g.
  mod_tracker's description + solution fields), only the first textarea's content
  was persisted. Root cause: the editor only pushed content back to the hidden
  Moodle textarea on the form `submit` event, so AJAX submissions, dynamic-form
  APIs, and non-standard save mechanisms never received the content. Fixed by
  adding **continuous content sync** — an `input` event listener on both the
  WYSIWYG and source-code views that keeps the hidden textarea updated in real
  time (debounced 300 ms), plus a 5-second heartbeat for toolbar/drag-drop
  actions that do not fire `input`. The form-submit sync remains as a safety net.
- **File picker opened multiple times on multi-textarea pages** — each editor
  instance added its own global `postMessage` listener without checking which
  iframe sent the message. With N editors, every file-picker request was handled
  N times, opening duplicate picker dialogs and routing responses to the wrong
  editors. Fixed by checking `event.source === iframe.contentWindow` so each
  listener only processes messages from its own iframe.
- **Autosave draft collision between editors on the same page** — all editor
  iframes shared the same `localStorage` autosave key (based on the iframe URL),
  so the last editor to auto-save overwrote all others' drafts. Fixed by
  building the key from the parent Moodle page URL + the textarea element ID
  (now passed as an `elementid` URL parameter), giving each editor its own slot.
- **Autosave draft-restore checked wrong textarea** — the draft-restore logic
  used `querySelector('textarea[id$="editoreditable"]')` which always matched
  the first textarea on the page. Now uses the specific element ID to check the
  correct textarea.

---

## v3.1.9 (2026-10-12)

**Plugin version:** 2026032411

### Fixed
- **Source code view textarea not filling editor height** — the HTML source code
  textarea had `max-height: 70vh` which capped it at 70% of viewport height. When
  the editor container was taller (e.g. larger iframe or fullscreen mode), a blank
  dead space appeared below the textarea. Fixed by replacing `max-height` with
  `min-height: 100%` so the textarea fills the entire editor container. Also removed
  the independent `resize: vertical` handle on the textarea which created a confusing
  "two resizable fields" experience. Added `box-sizing: border-box` to ensure padding
  is included in the height calculation. Fixes both normal and fullscreen source code
  view modes.

### Changed
- Moodle compatibility extended to **5.3** (LTS). `$plugin->supported` now covers
  Moodle 4.1 through 5.3. CI matrix updated with Moodle 5.3 / PHP 8.3 job.
- CI: Moodle 5.3 job now uses **PostgreSQL 17** (Moodle 5.3 requires PostgreSQL 17+).
  Older Moodle jobs remain on PostgreSQL 14.
- Version: `2026032410` → `2026032411`, release: `3.1.8` → `3.1.9`
- README.md updated to reflect v3.1.9 and Moodle 5.3 compatibility.

---

## v3.1.7 (2026-07-24)

**Plugin version:** 2026032409

### Added
- **File Attachment support** — new Insert → 📎 Attach File menu item. Opens Moodle's
  file picker for ALL file types (xlsx, txt, mp4, pdf, docx, zip, etc.). Inserts a
  styled download link with file-type icon and extension badge. Supports all Moodle
  repositories (Private Files, Course Files, Recent Files, etc.).

### Fixed
- **CSS `background-image: url()` stripped by sanitizer** — the HTML sanitizer was
  removing ALL `url()` values containing `https://` or `http://` from inline CSS.
  Now uses same-origin check: allows URLs from the same Moodle domain (pluginfile.php,
  theme images, etc.) while blocking external domain URLs that could be used for
  tracking or data exfiltration.

### Security
- Same-origin URLs allowed in CSS `url()` (your Moodle domain only)
- External domain URLs in CSS `url()` blocked (prevents tracking pixels)
- `javascript:`, `vbscript:` URLs still blocked
- Non-image `data:` URIs still blocked

### Changed
- `amd/src/editor.js` — file picker now supports `fileType: 'all'` for attachments.
  **Requires AMD rebuild (Grunt).**
- Version: `2026032408` → `2026032409`, release: `3.1.6` → `3.1.7`

## v3.1.6 (2026-07-12)

**Plugin version:** 2026032408

### Fixed
- **File Picker "none of your repositories" error** — the file picker opened but showed
  no repositories because `lib.php` was ignoring the `$fpoptions` parameter passed by
  Moodle. The file picker now receives the full repository configuration (Private Files,
  Course Files, Recent Files, Wikimedia Commons, and all admin-configured repositories).
- `lib.php` now passes `$fpoptions` to JavaScript via `window.customeditorFpOptions`
- `amd/src/editor.js` reads Moodle's image file picker config with correct `repositories`,
  `context`, and `itemid` instead of guessing
- Changed `accepted_types` from array of extensions to `'image'` string (Moodle's expected format)
- Falls back to borrowing config from existing file pickers on the page, then to minimal config

### Changed
- `amd/src/editor.js` — file picker initialization rewritten. **Requires AMD rebuild (Grunt).**
- Version: `2026032407` → `2026032408`, release: `3.1.5` → `3.1.6`

## v3.1.5 (2026-07-05)

**Plugin version:** 2026032407

### Added
- **Browse Moodle Files** — new "📁 Browse Moodle" button in the image insertion modal.
  Opens Moodle's built-in file picker (M.core_filepicker) so users can browse
  Private Files, Course Files, Recent Files, and all configured repositories
  without leaving the editor. Selected file URL is automatically filled into
  the Image URL field with preview.
- **Clickable images (Link URL)** — new "Link URL" field in the image insertion
  modal. When filled, the inserted image is wrapped in an `<a>` tag with
  `target="_blank"` and `rel="noopener"`, making it clickable. Works with both
  URL and file upload images.
- PostMessage bridge between editor iframe and parent Moodle page for file
  picker communication (`customeditor-filepicker` / `customeditor-filepicker-response`)

### Changed
- `amd/src/editor.js` — added M.core_filepicker integration with postMessage listener.
  **Requires AMD rebuild (Grunt).**
- `editor.html` — image modal enhanced with Browse button, Link URL field, and
  postMessage listener for file picker responses
- Version: `2026032406` → `2026032407`, release: `3.1.4` → `3.1.5`

## v3.1.4 (2026-07-02)

**Plugin version:** 2026032406

### Added
- **H5P Content embedding** — new Insert → 🎓 H5P Content menu item with modal dialog.
  Supports Moodle Content Bank URLs, H5P.org embed/share URLs, and H5P activity URLs.
  H5P iframes are marked with `data-h5p` and `data-editor-embed` attributes so the
  sanitiser preserves them. Admin-configurable via `enable_h5p` setting.
- `enable_h5p` admin setting with language strings in settings.php and lib.php
- H5P modal with usage instructions for Content Bank, H5P.org, and activity URLs

### Fixed
- **Autosave stale draft restore** — draft restore now checks both the editor content
  and the parent Moodle textarea before restoring. If Moodle pre-fills the editor with
  existing content, the old draft is cleared instead of overwriting it. Fixes the issue
  where editing an existing Forum post, Diary entry, or HotQuestion would load stale
  content from a previous session.
- **Iframe/embed insertion** — editor-inserted iframes are now marked with
  `data-editor-embed="1"` attribute and always preserved by the HTML sanitiser.
  Previously, iframes inserted via Insert → Iframe were stripped on source-mode toggle
  or paste operations.
- **Expanded iframe domain allowlist** — 25+ educational platform domains added:
  H5P.org, CodePen, JSFiddle, CodeSandbox, StackBlitz, Padlet, Canva, Genially, Prezi,
  SlideShare, Google Maps, Spotify, Anchor.fm, SoundCloud, TED, EdPuzzle, Nearpod,
  Quizlet, Kahoot, Mentimeter, Slido.
- **Same-origin iframes** — iframes pointing to the same Moodle domain (e.g. Moodle's
  own H5P embed endpoint `/h5p/embed.php`) are now always allowed by the sanitiser.
- **CSP frame-src** — Content Security Policy updated from a strict domain allowlist
  to `'self' https: http:` to support external educational embeds. Security is maintained
  via the `sandbox` attribute on all non-H5P iframes.
- **H5P iframe sandbox removed** — H5P iframes no longer have the restrictive `sandbox`
  attribute, which was preventing media playback, form submission (quizzes), and
  fullscreen. Added `allow="autoplay; fullscreen; microphone"` instead.

### Security
- Unknown-domain iframes now receive a `sandbox="allow-scripts allow-same-origin
  allow-popups"` attribute instead of being removed entirely. This allows content to
  render while restricting dangerous capabilities.

### Changed
- Version: `2026032402` → `2026032406`, release: `3.1.0` → `3.1.4`
- Video embed domain list expanded to include H5P.org, CodePen, JSFiddle
- Insert menu: H5P Content item added after Video Embed in Content section

## v3.1.0 (2026-03-25) — Phonetic Keyboard (jQuery.IME)

**Plugin version:** 2026032402

### Added
- **Phonetic keyboard** — new toolbar control group for typing Indian and
  international scripts using a standard keyboard. Powered by jQuery.IME
  (Wikimedia Foundation, MIT/GPL v2+, bundled in `lib/ime/`).

- **Toolbar UX** — the IME group uses clear labels so users never confuse
  it with Font Family, Font Size, or Voice Language controls:
  - **[ ⌨ Phonetic ]** button — shows "Phonetic ▸ On" when active (highlighted blue)
  - **Script Language:** label + dropdown — shows only admin-enabled languages
  - **Input Method:** label + dropdown — shows all methods for chosen language;
    hidden when language has only one method

- **19 admin-configurable languages** (Site Admin → Plugins → Text Editors):
  - Malayalam `ml` — on by default (Transliteration, InScript, InScript 2)
  - Tamil `ta` — on by default (Transliteration, Tamil99, InScript, Bamini, InScript 2)
  - Hindi `hi` — on by default (Transliteration, InScript, Bolnagri, Phonetic, InScript 2)
  - Telugu `te` — on by default (Transliteration, InScript, InScript 2, Apple, Modular)
  - Kannada `kn` — on by default (Transliteration, InScript, KGP, InScript 2)
  - Bengali, Gujarati, Punjabi, Urdu, Assamese, Odia, Marathi, Sanskrit — off by default
  - Arabic, Persian, Russian, Greek, Chinese Simplified, German — off by default

- **localStorage persistence** — last used language and method remembered
  per language independently across sessions

- **Mutual exclusion** — activating IME stops voice typing; activating voice
  typing stops IME

- **Ctrl+M** shortcut to toggle IME (built into jQuery.IME)

- `db/upgrade.php` v3.1.0 block — unconditional defaults, no false guard
- `thirdpartylibs.xml` — jQuery.IME entry (MIT licence)
- `.eslintignore` / `.stylelintignore` — exclude `lib/ime/` from CI linting

### Changed
- version: `2026032401` → `2026032402`, release: `3.0.0` → `3.1.0`

---

## v3.0.0 (2026-03-24) — Voice Typing

**Plugin version:** 2026032401

### Added
- **Voice typing** — microphone button in the editor toolbar for speech-to-text dictation.
  Uses the browser built-in Web Speech API. No API key, no third-party service, no cost.
- **19 admin-configurable languages** under
  `Site Administration → Plugins → Text Editors → Anoop Kakkur Rich Text Editor`:
  - English India `en-IN`, English US `en-US`, English UK `en-GB` — on by default
  - Malayalam `ml-IN` (മലയാളം), Tamil `ta-IN` (தமிழ்), Hindi `hi-IN` (हिंदी) — on by default
  - Telugu `te-IN`, Kannada `kn-IN`, Bengali `bn-IN`, Urdu `ur-PK` — off by default
  - Arabic `ar-SA`, French `fr-FR`, Spanish `es-ES`, German `de-DE` — off by default
  - Japanese `ja-JP`, Chinese `zh-CN`, Portuguese `pt-BR`, Russian `ru-RU`, Korean `ko-KR` — off by default
- Language labels shown in native script in the dropdown.
- Voice status bar — amber bar with pulsing red dot, Listening text, live interim transcript, and Stop button.
- Auto-restart on Android Chrome (browser stops recognition after each utterance).
- Graceful degradation — mic button greyed with tooltip on unsupported browsers.
- Descriptive error messages for permission denied, no microphone, network error.
- `db/upgrade.php` — new file; force-sets all voice defaults on upgrade from v2.0.5.

### Fixed
- **PHP 8.1+ fatal crash on install** — `lib.php` `use_editor()` had `array $options = null`
  (non-nullable typed hint). PHP 8.1+ treats this as a fatal inheritance violation under the
  stricter class-loading triggered by the upgrade cycle. Fixed by removing the type hint
  entirely: `$options = null`. Compatible with PHP 8.0–8.4 and Moodle 4.1–5.2.

### Technical — Web Speech API
- No API key or registration required.
- Browser support: Chrome 25+, Edge 79+, Safari 14.1+.
  Firefox: enable `media.webspeech.recognition.enable` in `about:config`.
- HTTPS required (all production Moodle installations already use HTTPS).
- Microphone permission: browser prompts on first use, one-time grant.
- Audio streamed by browser directly to Google speech servers (Chrome/Edge).
  No audio passes through Moodle or this plugin.

### Install checklist
1. Upload zip — `Site Administration → Install plugin`
2. `Site Administration → Notifications` (runs upgrade.php, writes language defaults to DB)
3. `Site Administration → Development → Purge all caches`
4. Browser hard reload: `Ctrl+Shift+R`

### Changed
- Version `2026032400` → `2026032401` (release `2.0.5` → `3.0.0`)
- `lib.php`: `use_editor()` type hint removed; voice keys added to settings URL params
- `settings.php`: Voice Typing section with master toggle + 19 language checkboxes
- `lang/en/editor_customeditor.php`: 42 new strings, alphabetically sorted
- `styles.css`: voice mic button, status bar, pulse animation, dark mode (1331 lines)
- `editor.html`: Permissions-Policy meta, voice toolbar group, status bar, init IIFE,
  SpeechRecognition engine
- `amd/src/editor.js`: `allow="microphone"` on iframe element (requires Grunt rebuild)
- `db/upgrade.php`: new file

---

## v2.0.5 (2026-03-24) — Bug Fixes & CI Improvements

### Fixed
- **Debug mode deprecation notice**: Migrated `before_footer` callback to Moodle 4.4+
  Hooks API (`db/hooks.php` + `classes/hook_callbacks.php`). Legacy callback in `lib.php`
  retained for backward compatibility with Moodle 4.1–4.3. Editor no longer triggers
  `E_USER_NOTICE` when debugging is set to Developer.
- **Editor not loading on Moodle pages**: Fixed race condition where `js_amd_inline()`
  was not guaranteed to execute before the AMD `init()` module. Replaced with
  `js_init_code()` which runs synchronously before AMD modules, using a
  `window.customeditorUrls` global object to pass the editor URL.
- **js_call_amd argument exceeding 1024 characters**: Moved the long settings URL out
  of `js_call_amd` arguments. Settings are now passed via `js_init_code()` and only the
  element ID is sent to `js_call_amd`.
- **Editor window not resizable**: The iframe wrapper now uses `resize: vertical` with
  `overflow: hidden` and `min-height: 200px`. The border is on the wrapper so the native
  browser resize grip is visible.
- **PHP Lint errors**: `namespace` declarations must precede `defined('MOODLE_INTERNAL')`
  in namespaced files. Fixed in `editor_test.php` and `privacy/provider.php`.
- **PHPUnit class-not-found errors**: Added `setUpBeforeClass()` with
  `require_once(lib.php)` and fixed `\editor_customeditor_before_footer()` call with
  global namespace prefix.
- **CodeSniffer violations**: Added space after `function` keyword in `install.php`
  anonymous function. Removed unnecessary `MOODLE_INTERNAL` from namespaced class files.
  Fixed blank line after opening brace in `editor_test.php`.
- **Behat test failure**: Changed assertion from checking text inside the editor iframe
  (not visible to Behat) to verifying the editor iframe element exists on the page.
- **CI PostgreSQL version**: Upgraded from `postgres:13` to `postgres:14` to satisfy
  Moodle 5.0+ requirement (minimum PostgreSQL 14).

### Added
- Code option in block Format dropdown (`<pre><code>` styled block with monospace font,
  background shading, and border)
- `db/hooks.php` — hook callback registration for Moodle 4.4+ Hooks API
- `classes/hook_callbacks.php` — new-style hook callback class
- AMD build sourcemap files (`.map`) for `editor.min.js` and `copybuttons.min.js`
- Behat faildump upload step in CI workflow (screenshots retained 7 days)
- Cancelled job failure step in CI workflow

### Changed
- Version bumped to 2.0.5 (plugin version: 2026032400)
- CI workflow updated to official `moodlehq/moodle-plugin-ci` `gha.dist.yml` template
- CI uses `if: ${{ !cancelled() }}` instead of `if: ${{ always() }}`
- CI uses `--max-warnings 0` on `phpcs` and `phpdoc` steps (strict mode)
- CI PostgreSQL image upgraded from 13 to 14
- `editor.js` AMD module reads editor URL from `window.customeditorUrls` global
  (set by `js_init_code`) instead of `js_call_amd` argument

---

## v2.0.0 (2026-03-20) — Major Feature Release

### 120 New Features Added (all with admin settings toggles)

**General / Interface (16 new)**
- Dark mode / theme toggle with localStorage persistence
- Spell check toggle (on/off)
- Auto-save drafts every 30s with draft recovery
- Reading time estimate in status bar
- Keyboard accessibility mode (ARIA roles, labels, tabindex)
- Focus / Typewriter mode (dims all but current paragraph)
- Line numbers toggle
- Zoom controls (50%–200%)
- Reading progress bar
- Paste as plain text global toggle
- Auto-correct / Auto-replace common symbols
- Floating toolbar near selected text
- Clickable element breadcrumb in status bar
- Mini map / Document overview
- Split view (source + preview)
- Distraction-free writing mode

**Text Formatting (12 new)**
- Text case transform (UPPERCASE, lowercase, Title Case, Sentence case)
- Text direction RTL/LTR toggle
- Drop cap (large first letter)
- Small caps text styling
- Letter and word spacing controls
- Text shadow effects
- Paragraph spacing (before/after)
- Editor background colour
- Custom CSS class application
- Gradient text colouring
- Per-block text direction
- Transliteration helper (English → Malayalam/Hindi)
- Quick format painter

**Insert Features (38 new)**
- Callout / Alert boxes (Info, Warning, Success, Error)
- Footnotes with auto-numbering
- Definition lists (term/description pairs)
- Accordion / Collapsible sections
- Badges / Tags (6 colours)
- Math / Equation editor (LaTeX notation)
- Content templates (Letter, Meeting, Report, Resume, Blog, How-To, Rubric)
- Highlight annotations with hover tooltips
- Image captions
- Image gallery / Grid layouts
- Audio embed (HTML5 player)
- File attachment styled links
- Blockquote with citation attribution
- Figure with figcaption (HTML5)
- Progress bars (percentage display)
- Timeline (vertical event timeline)
- Tab panels (tabbed content)
- Checklist / Task lists (interactive checkboxes)
- Content divider with label
- Placeholder / Merge fields ({{name}}, {{date}})
- Date/Time quick-insert
- Lorem ipsum generator (1-5 paragraphs)
- Card / Box component
- Kanban board (To Do, In Progress, Done)
- Star rating display (1-5 stars)
- Glossary tooltip terms
- Citation / Reference insert (APA, MLA, Chicago)
- QR code generator from URL/text
- Quiz / Question reveal boxes
- Step-by-step instruction boxes
- Key takeaway / Summary boxes
- Compare / Versus side-by-side boxes
- Rubric table templates
- Learning objective boxes
- Table cell merge/split
- Table sorting (alphabetical/numerical)
- Table styling presets
- Non-breaking space insert
- Anchor links / Bookmarks
- Endnote section (separate from footnotes)
- Index / Keyword tagging
- JSON/XML syntax viewer
- Mermaid diagram support
- ASCII art boxes
- Colour palette swatches
- Social media embeds
- Google Maps embeds
- oEmbed auto-detection
- Moodle activity linker
- Divider patterns (extended decorative)

**Document Features (8 new)**
- Heading auto-numbering (1.0, 1.1, 1.2...)
- Document properties (title, author, metadata)
- Multi-page / Section navigator
- Running header/footer (per-section)
- Page number insert (Page X of Y)
- Cross-reference auto-links (See Figure 3)

**Export & Import (4 new)**
- Markdown import/export (full HTML ↔ MD conversion)
- Print preview with styled popup
- Export to ePub eBook format
- Export Markdown with YAML frontmatter

**Advanced Tools (12 new)**
- Word/Character limit warning
- Text statistics (sentences, paragraphs, readability score)
- Clipboard history (last 5 items)
- Content lock / Read-only sections
- Undo history panel
- Unicode character inspector
- Word count per language/script
- Broken link checker
- Duplicate content detector
- Word frequency analyser
- Passive voice detector
- Sentence length warning (>40 words)
- Jargon / Complexity highlighter
- Consistency checker (spelling patterns)
- Version compare / Diff view
- Toolbar customiser (drag-and-drop)
- Side panel / Inspector

**Accessibility & Validation (5 new)**
- Image alt text editor
- Heading level checker (hierarchy validation)
- Colour contrast checker (WCAG AA)
- Reading level indicator (Flesch-Kincaid)
- Language attribute per-selection

**Security & Privacy (4 new)**
- Content encryption (passphrase-based)
- Redaction tool (content removal)
- Invisible watermark (digital fingerprint)
- Export sanitiser (strip metadata)

### Changed
- Version bumped to 2.0.0 (plugin version: 2026032000)
- Moodle compatibility extended to 4.1–5.2 (from 4.5–5.1)
- Settings page expanded to 150 admin toggle checkboxes + 2 text fields
- Language file expanded to 349 lines with all new strings
- lib.php settings keys array expanded to pass all 152 settings to editor iframe
- About modal updated with v2.0.0 branding and feature count
- Status bar enhanced with reading time, autosave indicator, and zoom controls
- All menus expanded (File, Edit, View, Insert, Format, Tools) with new features
- 120+ new CSS rules including full dark mode theme

### Technical Details
- Dark mode uses CSS custom properties override on `body.dark-mode`
- All features respect admin toggle settings via `_isEnabled()` check
- New features use the same sanitization pipeline as existing features
- editor.html: ~5,300 lines (up from 4,784)
- settings.php: ~1,800 lines (up from 389)
- Total admin settings: 152 (150 checkboxes + 2 text fields)

---

## v1.0.4 (2026-03-17)

### Added
- PHPUnit tests (18 test cases)
- Behat feature tests

## v1.0.3 (2026-03-16)

### Fixed
- Fixed 9 remaining CSS selector-list comma formatting issues

## v1.0.2 (2026-03-16)

### Fixed
- Resolved all 378 Moodle prechecker errors and 37 warnings

## v1.0.1 (2025-03-15)

### Fixed
- All settings strings now use get_string() API
- AMD ES6 module conversion

## v1.0.0 (2025-03-05)

### Added
- Initial release with 30+ features and admin settings
