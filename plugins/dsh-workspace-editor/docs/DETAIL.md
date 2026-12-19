# Workspace editor

Turns the read-only text preview into an editable buffer, so a file opened from the sidebar or a link can be changed in place.

## What it does

- Claims text and source suffixes at the external band, so **Редактор** becomes the default viewer for them. Markdown, code, and plain-text views stay available in the preview's viewer dropdown.
- Reads the file through the workspace file service with a 1 MiB limit and reports the file's source version as displayed.
- Saves with `Ctrl+S` / `Cmd+S` or **Сохранить** through an authenticated Host route that writes with `ctx.fs`, only inside the Session workspace and only when the file's version still matches the one the editor opened.
- On a concurrent change (an agent edit, a formatter run) the banner offers **Загрузить с диска** or **Перезаписать** instead of silently replacing the buffer.
- `Escape` or **Отменить** restores the last loaded text. The document toolbar's reload reads the file again, and its wrap toggle switches the textarea between soft and hard wrapping.

## Limits

- UTF-8 text only; invalid UTF-8 and files above 1 MiB open with an explanation and no editor.
- Files addressed by absolute path without a Session, and files outside the Session workspace, are refused by the Host.
- Only the file's own suffix list claims editing; a file without a recognized suffix keeps the read-only plain-text preview.
- No autosave and no unsaved-change guard when the tab closes. No syntax highlighting inside the editor.
