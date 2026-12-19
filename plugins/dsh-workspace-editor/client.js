/**
 * Client half of the workspace editor bundle.
 *
 * Registers a document renderer that replaces the read-only text preview with
 * an editable buffer for text files. The buffer is persisted through the Host
 * write route and guarded by the version the editor opened, so an agent edit
 * that lands in between is reported instead of overwritten.
 */
window.__ModuleLoader__.load({
  id: '@local/workspace-editor',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState } = React

    /** Implementation identity: the keyed document slot key and the registry id. */
    const EDITOR_ID = '@local/workspace-editor/editor'
    /** Locale namespace owned by this plugin. */
    const NS = 'workspaceEditor'
    /** Exact Host route that replaces the file. */
    const WRITE_ROUTE = '/api/workspace-editor.write'
    /** Largest file the editor opens, matching the Host-side write limit. */
    const MAX_EDIT_BYTES = 1024 * 1024

    /**
     * Suffixes the editor claims. Formats with their own richer preview stay
     * with it; the viewer dropdown still offers the editor for every claim.
     */
    const TEXT_EXTENSIONS = [
      'md', 'markdown', 'mdx', 'txt', 'text', 'log', 'rst', 'adoc', 'tex',
      'json', 'jsonc', 'json5', 'jsonl', 'ndjson', 'yml', 'yaml', 'toml', 'ini', 'cfg', 'conf',
      'properties', 'env', 'xml', 'plist', 'gradle', 'nix',
      'js', 'mjs', 'cjs', 'jsx', 'ts', 'mts', 'cts', 'tsx', 'vue', 'svelte',
      'css', 'scss', 'sass', 'less', 'styl', 'html', 'htm', 'xhtml', 'svg',
      'py', 'pyi', 'rb', 'php', 'go', 'rs', 'java', 'kt', 'kts', 'swift', 'm', 'mm',
      'c', 'h', 'cc', 'cpp', 'cxx', 'hpp', 'hh', 'cs', 'fs', 'vb', 'lua', 'pl', 'pm',
      'r', 'jl', 'dart', 'ex', 'exs', 'erl', 'hrl', 'hs', 'lhs', 'clj', 'cljs', 'scala', 'sc',
      'sh', 'bash', 'zsh', 'fish', 'ps1', 'bat', 'cmd', 'sql', 'graphql', 'gql',
      'proto', 'tf', 'hcl', 'cmake', 'mk', 'dockerfile', 'containerfile',
      'patch', 'diff', 'srt', 'vtt', 'gitignore', 'gitattributes', 'editorconfig',
    ]

    const en = {
      'title': 'Editor',
      'loading': 'Opening the file…',
      'save': 'Save',
      'retry': 'Retry',
      'revert': 'Revert',
      'saved': 'Saved',
      'unsaved': 'Unsaved changes',
      'conflict': 'The file changed on disk.',
      'load-disk': 'Load from disk',
      'overwrite': 'Overwrite',
      'stale': 'The file changed on disk while you were editing.',
      'too-large': 'The file is too large to edit here (limit 1 MiB).',
      'not-text': 'The file is not valid UTF-8 text.',
      'read-failed': 'The file could not be opened.',
      'save-failed': 'Saving failed.',
      'sandbox-denied': 'Writing is not allowed in this workspace.',
      'bad-address': 'This tab does not address a session file.',
    }

    const ru = {
      'title': 'Редактор',
      'loading': 'Открываю файл…',
      'save': 'Сохранить',
      'retry': 'Повторить',
      'revert': 'Отменить',
      'saved': 'Сохранено',
      'unsaved': 'Есть несохранённые изменения',
      'conflict': 'Файл изменился на диске.',
      'load-disk': 'Загрузить с диска',
      'overwrite': 'Перезаписать',
      'stale': 'Пока вы редактировали, файл изменился на диске.',
      'too-large': 'Файл слишком большой для редактирования здесь (лимит 1 МиБ).',
      'not-text': 'Файл не является текстом UTF-8.',
      'read-failed': 'Не удалось открыть файл.',
      'save-failed': 'Не удалось сохранить.',
      'sandbox-denied': 'Запись в это рабочее пространство запрещена.',
      'bad-address': 'Вкладка не указывает на файл сессии.',
    }

    /**
     * Read back the session and path a `dsh-resource://file/session/…` address names.
     * @param address - the tab's file address.
     * @returns the parts, or undefined for any other address scope.
     */
    function parseSessionFile(address) {
      const prefix = 'dsh-resource://file/session/'
      if (typeof address !== 'string' || !address.startsWith(prefix)) return undefined
      const end = address.search(/[?#]/)
      const segments = address.slice(prefix.length, end === -1 ? undefined : end).split('/')
      const id = segments.shift()
      if (id === undefined || id === '') return undefined
      try {
        return { sessionId: decodeURIComponent(id), path: segments.map(decodeURIComponent).join('/') }
      } catch {
        return undefined
      }
    }

    /**
     * Decode native bytes as UTF-8, rejecting invalid sequences.
     * @param data - the read bytes.
     * @returns the text.
     */
    function decodeUtf8(data) {
      const bytes = data instanceof Uint8Array ? data : new Uint8Array(data)
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    }

    /** The Host reader, bound during apply so the component holds no context. */
    let readBytes = null
    /** The locale lookup, rebound on every render so effects need no dependency. */
    const translate = { t: key => key }

    /** The product's highlighted code block and its path-to-language table. */
    let CodeBlock = null
    let languageForPath = null
    try {
      const primitives = require('@deepseek-ai/dsh-client-ui-primitives')
      CodeBlock = primitives.CodeBlock ?? null
      languageForPath = primitives.languageForPath ?? null
    } catch {
      // Highlighting is an enhancement; the plain textarea still edits.
    }

    /** Largest buffer the highlighter re-tokenizes on every edit. */
    const HIGHLIGHT_LIMIT = 50_000

    /**
     * The backdrop and the input layer must share every metric that affects
     * glyph position, or the caret drifts away from the colored text. The
     * overrides beat the code block's own `font` shorthand and inline styles.
     */
    const LAYER_CSS = `
.we-editor .we-backdrop pre,
.we-editor textarea {
  font-family: var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace) !important;
  font-size: 13px !important;
  line-height: 20px !important;
  letter-spacing: 0 !important;
  tab-size: 2 !important;
  font-variant-ligatures: none !important;
  font-feature-settings: normal !important;
}
.we-editor .we-backdrop pre {
  position: absolute !important;
  top: 0 !important;
  left: 0 !important;
  margin: 0 !important;
  padding: 16px !important;
  min-width: 0 !important;
  white-space: pre !important;
  word-break: normal !important;
  overflow-wrap: normal !important;
  overflow: hidden !important;
  background: transparent !important;
}
.we-editor textarea {
  padding: 16px !important;
  margin: 0;
  border: 0;
  outline: none;
  resize: none;
  background: transparent;
  color: transparent;
  white-space: pre;
  overflow: auto;
}
.we-editor textarea::selection { background: rgba(120, 150, 255, 0.35); }
`

    /** Shared button chrome. */
    const buttonStyle = {
      font: 'inherit', fontSize: '12px', lineHeight: '20px', padding: '0 10px',
      borderRadius: '6px', border: '1px solid rgba(127,127,127,.35)',
      background: 'transparent', color: 'inherit', cursor: 'pointer',
    }

    /** Shared muted note chrome. */
    const noteStyle = { fontSize: '12px', opacity: 0.75, padding: '8px 12px' }

    /**
     * Editable document body for text files.
     * @param props - document body inputs: content, wrap, address, and locale.
     * @returns the editor pane, or its loading and failure states.
     */
    function Editor(props) {
      const { content, wrap, resourceAddress } = props
      const t = props.t ?? translate.t
      translate.t = t
      const file = useMemo(() => parseSessionFile(resourceAddress), [resourceAddress])
      const [state, setState] = useState({
        draft: null, disk: '', version: undefined, phase: 'loading', message: null, conflictText: null,
      })
      const stateRef = useRef(state)
      stateRef.current = state

      const revision = content !== undefined && content.kind === 'renderer' ? content.revision : 0

      useEffect(() => {
        if (content === undefined || content.kind !== 'renderer') return undefined
        if (readBytes === null) return undefined
        if (file === undefined) {
          setState(prev => ({ ...prev, phase: 'failed', message: 'bad-address' }))
          return undefined
        }
        const controller = new AbortController()
        let alive = true
        void (async () => {
          let result
          try {
            result = await readBytes(file, controller.signal)
          } catch {
            result = null
          }
          if (!alive) return
          const fail = key => {
            content.failed()
            setState(prev => ({ ...prev, phase: 'failed', message: key }))
          }
          if (result === null || !result.ok) return fail('read-failed')
          const value = result.value
          const size = typeof value.bytes === 'number' ? value.bytes : value.data.length
          // A window that stops before EOF means the file is larger than the editor limit.
          if (value.eof !== true || size > MAX_EDIT_BYTES) return fail('too-large')
          let text
          try {
            text = decodeUtf8(value.data)
          } catch {
            return fail('not-text')
          }
          content.loaded(value.version)
          setState(prev => {
            const dirty = prev.draft !== null && prev.draft !== prev.disk
            const next = { ...prev, disk: text, version: value.version, conflictText: null, message: null }
            if (prev.draft === null || !dirty) return { ...next, draft: text, phase: 'ready' }
            // Keep the edits; report a disk version that moved underneath them.
            return { ...next, phase: text !== prev.disk ? 'stale' : prev.phase }
          })
        })()
        return () => {
          alive = false
          controller.abort()
        }
        // The tab keeps one file; a revision is a fresh read, and the owner
        // callbacks belong to the revision that started this effect.
      }, [revision, file?.sessionId, file?.path])

      const patch = useCallback(update => {
        setState(prev => ({ ...prev, ...update }))
      }, [])

      const save = useCallback(async force => {
        const snapshot = stateRef.current
        if (file === undefined || snapshot.draft === null) return
        patch({ phase: 'saving', message: null })
        let status = 0
        let payload = null
        try {
          const response = await fetch(WRITE_ROUTE, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              sessionId: file.sessionId,
              path: file.path,
              text: snapshot.draft,
              expectedVersion: force === true ? undefined : snapshot.version,
              force: force === true,
            }),
          })
          status = response.status
          payload = await response.json().catch(() => null)
        } catch {
          patch({ phase: 'error', message: 'save-failed' })
          return
        }
        if (status === 200 && payload !== null && payload.ok === true) {
          const saved = stateRef.current.draft ?? ''
          patch({
            disk: saved,
            version: payload.version,
            phase: 'saved',
            message: null,
            conflictText: null,
          })
          return
        }
        if (status === 409) {
          patch({
            phase: 'conflict',
            conflictText: typeof payload?.text === 'string' ? payload.text : null,
            version: payload?.version ?? stateRef.current.version,
          })
          return
        }
        const code = payload?.error
        patch({ phase: 'error', message: code === 'too-large' ? 'too-large' : code === 'sandbox-denied' ? 'sandbox-denied' : 'save-failed' })
      }, [file, patch])

      const revert = useCallback(() => {
        const snapshot = stateRef.current
        patch({ draft: snapshot.disk, phase: 'ready', message: null, conflictText: null })
      }, [patch])

      const loadDisk = useCallback(() => {
        const snapshot = stateRef.current
        if (snapshot.conflictText === null) return
        patch({ draft: snapshot.conflictText, disk: snapshot.conflictText, phase: 'ready', message: null, conflictText: null })
      }, [patch])

      const onKeyDown = useCallback(event => {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
          event.preventDefault()
          void save(false)
          return
        }
        if (event.key === 'Escape') {
          event.preventDefault()
          revert()
        }
      }, [revert, save])

      const backdropRef = useRef(null)
      const moverRef = useRef(null)
      const inputRef = useRef(null)
      const language = useMemo(() => {
        if (languageForPath === null || file === undefined) return undefined
        return languageForPath(file.path)
      }, [file])
      const highlightable = state.draft !== null && CodeBlock !== null && state.draft.length <= HIGHLIGHT_LIMIT

      /** Keep the highlighted layer under the caret while the input scrolls. */
      const syncScroll = useCallback(() => {
        const mover = moverRef.current
        const input = inputRef.current
        if (mover === null || input === null) return
        mover.style.transform = `translate(${-input.scrollLeft}px, ${-input.scrollTop}px)`
      }, [])

      // Runs after every render: the highlighter replaces its own subtree when
      // a grammar finishes loading, and the input keeps its scroll position.
      useEffect(() => {
        syncScroll()
      })

      if (state.draft === null) {
        return h('div', { style: { ...noteStyle, padding: '16px', display: 'flex', gap: '8px', alignItems: 'center' } },
          h('span', null, state.message === null ? t('loading') : t(state.message)),
          state.phase === 'failed' && content.kind === 'renderer'
            ? h('button', { type: 'button', style: buttonStyle, onClick: () => { content.reload() } }, t('retry'))
            : null)
      }

      const dirty = state.draft !== state.disk
      const saving = state.phase === 'saving'
      const status = state.message !== null
        ? t(state.message)
        : state.phase === 'saved'
          ? t('saved')
          : state.phase === 'stale' || state.phase === 'conflict'
            ? t(state.phase === 'conflict' ? 'conflict' : 'stale')
            : dirty ? t('unsaved') : ''

      const banner = state.phase === 'conflict'
        ? h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', padding: '8px 12px', fontSize: '12px' } },
          h('span', { style: { opacity: 0.85 } }, t('conflict')),
          state.conflictText !== null ? h('button', { type: 'button', style: buttonStyle, onClick: loadDisk }, t('load-disk')) : null,
          h('button', { type: 'button', style: buttonStyle, onClick: () => { void save(true) } }, t('overwrite')))
        : state.phase === 'stale'
          ? h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', padding: '8px 12px', fontSize: '12px' } },
            h('span', { style: { opacity: 0.85 } }, t('stale')),
            h('button', { type: 'button', style: buttonStyle, onClick: revert }, t('load-disk')),
            h('button', { type: 'button', style: buttonStyle, onClick: () => { void save(true) } }, t('overwrite')))
          : null

      return h('div', { style: { display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0, height: '100%', width: '100%' } },
        h('div', {
          style: {
            display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 12px',
            borderBottom: '1px solid rgba(127,127,127,.2)', fontSize: '12px',
          },
        },
        h('span', { style: { opacity: 0.8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, status),
        h('span', { style: { flex: '1 1 auto' } }),
        h('button', {
          type: 'button', style: { ...buttonStyle, opacity: !dirty || saving ? 0.5 : 1 },
          disabled: !dirty || saving, onClick: () => { void save(false) },
        }, t('save')),
        h('button', {
          type: 'button', style: { ...buttonStyle, opacity: !dirty || saving ? 0.5 : 1 },
          disabled: !dirty || saving, onClick: revert,
        }, t('revert'))),
        banner,
        h('div', {
          className: 'we-editor',
          style: { position: 'relative', display: 'flex', flex: '1 1 auto', minHeight: 0, overflow: 'hidden' },
        },
        h('style', null, LAYER_CSS),
        highlightable
          ? h('div', {
            ref: backdropRef,
            className: 'we-backdrop',
            style: { position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' },
            'aria-hidden': true,
          },
          h('div', {
            ref: moverRef,
            style: { position: 'absolute', top: 0, left: 0, width: 'max-content', minWidth: '100%' },
          },
          h(CodeBlock, {
            code: state.draft,
            lang: language,
            showHeader: false,
            lineNumbers: false,
            wrap: false,
          })))
          : null,
        h('textarea', {
          ref: inputRef,
          value: state.draft,
          wrap: 'off',
          spellCheck: false,
          autoCapitalize: 'off',
          autoCorrect: 'off',
          autoFocus: true,
          onChange: event => patch({ draft: event.target.value, phase: 'ready', message: null }),
          onKeyDown,
          onScroll: syncScroll,
          style: {
            position: 'absolute', inset: 0, width: '100%', height: '100%', boxSizing: 'border-box',
            caretColor: 'var(--dsw-alias-label-primary, currentColor)',
          },
        })))
    }

    return {
      inject: ['slots', 'locale', 'documentPreviews', 'remote', 'remote.workspaceFiles'],
      apply(ctx) {
        readBytes = (file, signal) => ctx.remote.workspaceFiles.readBytes(
          file.sessionId,
          file.path,
          { range: { offset: 0, length: MAX_EDIT_BYTES } },
          signal,
        )
        ctx.effect(() => ctx.locale.register(NS, { en, ru }), 'workspace-editor: dictionaries')
        const t = ctx.locale.bind(NS)
        translate.t = t
        ctx.effect(() => ctx.documentPreviews.register({
          id: EDITOR_ID,
          extensions: TEXT_EXTENSIONS,
          priority: 'extension',
          title: () => t('title'),
          loading: 'renderer',
          wrap: true,
        }), 'workspace-editor: document renderer')
        ctx.effect(() => ctx.slots.inject('sidebar.right.tab.document', () => ctx.slots.register(
          { name: 'sidebar.right.tab.document', key: EDITOR_ID, locale: NS }, Editor,
        )), 'workspace-editor: document body')
      },
    }
  },
})
