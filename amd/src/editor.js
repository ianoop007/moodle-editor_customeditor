// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

/**
 * Editor initialisation module for the Anoop Kakkur Rich Text Editor.
 *
 * @module     editor_customeditor/editor
 * @package
 * @copyright 2026 Anoop Kakkur <anoopkakkur@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/**
 * Per-editor write-back functions, keyed by textarea element ID.
 *
 * Each function copies its editor's content into the hidden textarea only when
 * it is safe to do so (see safeWriteBack in init). Editors that never finished
 * loading are not registered, so their textarea keeps the original content.
 *
 * @type {Map<string, Function>}
 */
const writeBackRegistry = new Map();

/**
 * Write a diagnostic message to the browser console.
 *
 * @param {string} elementid The textarea element ID.
 * @param {string} message The message.
 */
const logDiagnostic = (elementid, message) => {
    window.console.warn('[customeditor] ' + elementid + ': ' + message);
};

/**
 * Decide whether an HTML string has no meaningful content.
 *
 * Text, images, media, tables and similar elements all count as content,
 * so an image-only or table-only document is never treated as empty.
 *
 * @param {string} html The HTML to check.
 * @returns {boolean} True when the HTML has no text and no content elements.
 */
const isEmptyHtml = (html) => {
    if (!html || !html.trim()) {
        return true;
    }
    const doc = new DOMParser().parseFromString(html, 'text/html');
    if (doc.body.textContent.replace(/\u00a0/g, ' ').trim() !== '') {
        return false;
    }
    return !doc.body.querySelector('img, video, audio, iframe, object, embed, svg, canvas, table, hr, math, input');
};

/**
 * Sync all editor iframes in a form to their textareas.
 *
 * @param {HTMLFormElement} form The form element.
 */
const syncAllEditors = (form) => {
    const iframes = form.querySelectorAll('[id^=custom-editor-iframe-]');
    iframes.forEach((iframe) => {
        const taId = iframe.id.replace('custom-editor-iframe-', '');
        const writeBack = writeBackRegistry.get(taId);
        if (writeBack) {
            writeBack();
        }
    });
};

/**
 * Initialise the custom editor for a given textarea.
 *
 * @param {string} elementid The textarea element ID.
 */
export const init = (elementid) => {
    const initEditor = () => {
        const textarea = document.getElementById(elementid);
        if (!textarea) {
            return;
        }
        if (textarea.dataset.customEditorInit) {
            return;
        }
        textarea.dataset.customEditorInit = 'true';

        // Read the editor URL from the global config set by PHP (via js_init_code, runs before AMD).
        const editorurl = (window.customeditorUrls && window.customeditorUrls[elementid]) || '';
        if (!editorurl) {
            return;
        }

        // Snapshot the textarea content NOW — at initialisation time — before any
        // form submit handlers can overwrite it via syncAllEditors().
        // Reading textarea.value at iframe 'load' time is too late: if the user
        // submitted a previous entry on this same page, syncAllEditors() may have
        // already written the previous entry's content back into this textarea,
        // causing the new editor to show stale content from the previous submission.
        const initialContent = textarea.value || '';

        textarea.style.display = 'none';

        // Hide any existing Atto or TinyMCE wrappers.
        const attoWrap = textarea.closest('.editor_atto_wrap');
        if (attoWrap) {
            attoWrap.style.display = 'none';
        }
        const tinyWrap = textarea.parentNode.querySelector('.tox.tox-tinymce');
        if (tinyWrap) {
            tinyWrap.style.display = 'none';
        }

        // Create the editor wrapper and iframe.
        const wrapper = document.createElement('div');
        wrapper.id = 'custom-editor-wrap-' + elementid;

        const urlParams = new URLSearchParams(editorurl.split('?')[1] || '');
        const editorHeightSetting = urlParams.get('editor_height') || '0';

        // Resolve the actual CSS height to use for the wrapper.
        // If editor_height is '0' (the default), auto-detect from the textarea's
        // rows attribute — which is set by each Moodle plugin's own form definition.
        // This means HotQuestion (rows=3) gets a compact editor and Diary (rows=10)
        // gets a taller one, matching exactly what the plugin author intended.
        // If editor_height is any other value (e.g. '75vh', '400px'), use it as-is.
        let editorHeight;
        if (!editorHeightSetting || editorHeightSetting === '0') {
            // Auto mode: derive height from textarea rows attribute.
            // Each row ≈ 24px (line-height) + top/bottom padding overhead of ~140px
            // for the toolbar rows, status bar, and IME/voice bars.
            const rows = parseInt(textarea.rows, 10) || 5;
            const px = Math.max(200, rows * 24 + 140);
            editorHeight = px + 'px';
        } else {
            editorHeight = editorHeightSetting;
        }

        wrapper.style.cssText = 'width:100%;margin-bottom:0.5rem;' +
            'resize:vertical;overflow:hidden;' +
            'min-height:200px;height:' + editorHeight + ';' +
            'border:1px solid #ccc;border-radius:8px;position:relative';

        const iframe = document.createElement('iframe');
        iframe.id = 'custom-editor-iframe-' + elementid;
        iframe.src = editorurl;
        iframe.setAttribute('allowfullscreen', 'true');
        iframe.setAttribute('allow', 'microphone');

        iframe.style.cssText = 'width:100%;height:100%;border:none;border-radius:8px;' +
            'background:#fff;display:block';

        wrapper.appendChild(iframe);
        textarea.parentNode.insertBefore(wrapper, textarea);

        // ─── Safe content loading and sync (Issue #9 follow-up) ───
        // The editor only writes back to the textarea once it has confirmed
        // that the original content really reached the editor. Until then the
        // textarea keeps the content Moodle rendered, so a failed load can never
        // blank out existing text on save.
        const MAX_LOAD_ATTEMPTS = 20;
        const LOAD_RETRY_MS = 250;
        const LOAD_WATCHDOG_MS = 20000;
        const LATE_CHECK_MS = 1500;
        let ready = false;
        let failed = false;
        let loadedOnce = false;
        let userInteracted = false;
        let heartbeat = null;
        let emptyWriteWarned = false;

        const safeWriteBack = () => {
            if (!ready || failed) {
                return false;
            }
            let html;
            try {
                html = iframe.contentWindow.getMoodleEditorContent();
            } catch (ignore) {
                // Iframe may have navigated or been removed.
                return false;
            }
            if (typeof html !== 'string') {
                return false;
            }
            // Never replace existing content with an empty editor unless the user
            // actually worked in the editor (for example deleted everything).
            if (!userInteracted && isEmptyHtml(html) && !isEmptyHtml(textarea.value)) {
                if (!emptyWriteWarned) {
                    emptyWriteWarned = true;
                    logDiagnostic(elementid, 'editor is empty but the field has content; keeping the field content.');
                }
                return false;
            }
            textarea.value = html;
            return true;
        };

        const fallbackToTextarea = (reason) => {
            if (failed) {
                return;
            }
            failed = true;
            ready = false;
            writeBackRegistry.delete(elementid);
            if (heartbeat) {
                clearInterval(heartbeat);
                heartbeat = null;
            }
            logDiagnostic(elementid, 'could not load content into the editor (' + reason + '). ' +
                'Showing the plain text area instead so no content is lost.');
            wrapper.style.display = 'none';
            textarea.style.display = '';
        };

        const markInteracted = () => {
            userInteracted = true;
        };

        const attachSync = () => {
            const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
            const editorEl = iframeDoc.getElementById('editor');
            const sourceEl = iframeDoc.getElementById('sourceEditor');
            let syncTimer;
            const debouncedSync = () => {
                markInteracted();
                clearTimeout(syncTimer);
                syncTimer = setTimeout(safeWriteBack, 300);
            };
            if (editorEl) {
                editorEl.addEventListener('input', debouncedSync);
            }
            if (sourceEl) {
                sourceEl.addEventListener('input', debouncedSync);
            }
            // Any direct use of the editor (typing, clicking a toolbar button,
            // pasting or dropping) counts as the user working in it.
            ['keydown', 'pointerdown', 'paste', 'drop'].forEach((type) => {
                iframeDoc.addEventListener(type, markInteracted, true);
            });
            // Heartbeat: sync every 5 s as a fallback for paste, drag-drop,
            // toolbar actions (bold, insert image…) that may not fire 'input'.
            if (heartbeat) {
                clearInterval(heartbeat);
            }
            heartbeat = setInterval(() => {
                if (!document.body.contains(iframe)) {
                    clearInterval(heartbeat);
                    heartbeat = null;
                    return;
                }
                safeWriteBack();
            }, 5000);
        };

        const applyContent = (content, attempt) => {
            if (failed) {
                return;
            }
            try {
                const win = iframe.contentWindow;
                if (typeof win.setMoodleEditorContent !== 'function' ||
                        typeof win.getMoodleEditorContent !== 'function') {
                    throw new Error('editor API not available');
                }
                if (!isEmptyHtml(content)) {
                    win.setMoodleEditorContent(content);
                    if (isEmptyHtml(win.getMoodleEditorContent())) {
                        throw new Error('content did not reach the editor');
                    }
                }
                ready = true;
                writeBackRegistry.set(elementid, safeWriteBack);
                attachSync();
                if (attempt > 1) {
                    logDiagnostic(elementid, 'content loaded after ' + attempt + ' attempts.');
                }
                // Late check: if something inside the editor clears the content
                // shortly after loading, put the original content back once.
                setTimeout(() => {
                    try {
                        if (!failed && !userInteracted && !isEmptyHtml(content) &&
                                isEmptyHtml(win.getMoodleEditorContent())) {
                            logDiagnostic(elementid, 'content was cleared after loading; restoring it.');
                            win.setMoodleEditorContent(content);
                        }
                    } catch (ignore) {
                        // Iframe may have navigated or been removed.
                    }
                }, LATE_CHECK_MS);
            } catch (e) {
                if (attempt < MAX_LOAD_ATTEMPTS) {
                    setTimeout(() => applyContent(content, attempt + 1), LOAD_RETRY_MS);
                } else {
                    fallbackToTextarea(e.message);
                }
            }
        };

        // If the iframe never loads at all, show the textarea instead of a blank box.
        setTimeout(() => {
            if (!loadedOnce) {
                fallbackToTextarea('editor frame did not load');
            }
        }, LOAD_WATCHDOG_MS);

        iframe.addEventListener('load', () => {
            if (failed) {
                return;
            }
            // On the first load use the snapshot taken at initialisation (not
            // textarea.value, which a previous submission may have overwritten).
            // If the frame reloads later (for example because another script moved
            // it in the page), use the textarea, which holds the latest safe sync.
            const content = loadedOnce ? (textarea.value || '') : initialContent;
            loadedOnce = true;
            ready = false;
            writeBackRegistry.delete(elementid);
            applyContent(content, 1);
        });

        // ─── Moodle File Picker integration ───
        // Listen for postMessage from the editor iframe requesting the file picker.
        // Opens Moodle's built-in M.core_filepicker, and sends the selected file URL back.
        // eslint-disable-next-line complexity
        window.addEventListener('message', (event) => {
            // Only process messages originating from THIS editor's iframe.
            // Without this check, every init() listener fires for every iframe's
            // messages, causing duplicate file-picker opens on multi-textarea pages.
            if (event.source !== iframe.contentWindow) {
                return;
            }
            if (!event.data || event.data.type !== 'customeditor-filepicker') {
                return;
            }
            if (event.data.action !== 'open') {
                return;
            }

            // Determine the file type requested: 'image' (default), 'video', 'audio', or 'all'
            const fileType = event.data.fileType || 'image';
            const isFileAttach = fileType === 'all';
            const isVideo = fileType === 'video';
            const isAudio = fileType === 'audio';
            // Check if M.core_filepicker is available (Moodle's file picker)
            if (typeof M === 'undefined' || !M.core_filepicker) {
                try {
                    iframe.contentWindow.postMessage({
                        type: 'customeditor-filepicker-response',
                        url: '',
                        error: 'File picker not available'
                    }, '*');
                } catch (err) {
                    window.console.warn('File picker not available:', err);
                }
                return;
            }

            // Get file picker options passed from lib.php via $fpoptions
            const moodleFpOptions = (window.customeditorFpOptions && window.customeditorFpOptions[elementid])
                ? window.customeditorFpOptions[elementid]
                : null;

            // Build file picker config — use Moodle's fpoptions if available
            let fpConfig = null;

            if (moodleFpOptions) {
                // Pick the best fpoptions source based on file type.
                // fpoptions is keyed by type: 'image', 'media', 'link'
                let preferredOpts = null;
                if (isVideo || isAudio) {
                    preferredOpts = moodleFpOptions.media || moodleFpOptions.image || null;
                } else {
                    preferredOpts = moodleFpOptions.image || moodleFpOptions.media || null;
                }
                if (preferredOpts) {
                    fpConfig = {
                        ...preferredOpts,
                        formcallback: null // Will be set below
                    };
                }
            }

            // Fallback: try to borrow config from existing file pickers on the page
            if (!fpConfig && M.core_filepicker.instances) {
                const existingPickers = Object.values(M.core_filepicker.instances);
                for (const picker of existingPickers) {
                    if (picker.options && picker.options.repositories) {
                        fpConfig = {
                            ...picker.options,
                            formcallback: null
                        };
                        break;
                    }
                }
            }

            // Last resort: minimal config
            if (!fpConfig) {
                fpConfig = {
                    env: 'editor',
                    itemid: textarea.dataset.itemid || 0,
                    context: M.cfg.contextid || 1,
                    clientId: 'customeditor_' + elementid + '_' + Date.now(),
                    acceptedTypes: 'image',
                    maxbytes: -1,
                    maxfiles: 1
                };
            }

            // Ensure correct client_id and accepted_types based on file type
            fpConfig.clientId = 'customeditor_' + elementid + '_' + Date.now();
            if (isFileAttach) {
                fpConfig.acceptedTypes = '*';
            } else if (isVideo) {
                fpConfig.acceptedTypes = 'video';
            } else if (isAudio) {
                fpConfig.acceptedTypes = 'audio';
            } else {
                fpConfig.acceptedTypes = 'image';
            }

            // Determine the response message type to send back to the iframe
            let responseType = 'customeditor-filepicker-response'; // Default: image
            if (isFileAttach) {
                responseType = 'customeditor-fileattach-response';
            } else if (isVideo) {
                responseType = 'customeditor-videopicker-response';
            } else if (isAudio) {
                responseType = 'customeditor-audiopicker-response';
            }

            // Open the file picker
            try {
                fpConfig.formcallback = (params) => {
                    const fileUrl = params.url || '';
                    const fileName = params.file || '';
                    try {
                        iframe.contentWindow.postMessage({
                            type: responseType,
                            url: fileUrl,
                            filename: fileName
                        }, '*');
                    } catch (err) {
                        window.console.warn('File picker response error:', err);
                    }
                };
                M.core_filepicker.show(Y, fpConfig);
            } catch (err) {
                window.console.warn('File picker open error:', err);
                try {
                    iframe.contentWindow.postMessage({
                        type: responseType,
                        url: '',
                        error: 'Could not open file picker: ' + err.message
                    }, '*');
                } catch (e2) {
                    // Silently fail
                }
            }
        });

        // Bind form submit to sync content back to textarea.
        const form = textarea.closest('form');
        if (form && !form.dataset.customEditorBound) {
            form.dataset.customEditorBound = 'true';
            form.addEventListener('submit', () => {
                syncAllEditors(form);
            }, true);
            const buttons = form.querySelectorAll(
                '[type=submit], .btn-primary, [name=submitbutton], [name=submitbutton2]'
            );
            buttons.forEach((btn) => {
                btn.addEventListener('click', () => {
                    syncAllEditors(form);
                });
            });
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initEditor);
    } else {
        setTimeout(initEditor, 300);
    }
};
