"use client"

import { useEffect, useId, useRef, useState } from "react"
import { Bold, Code, ImagePlus, Italic, Link as LinkIcon, Underline } from "lucide-react"
import "./announce-editor.css"

function run(command: string, value?: string) {
  document.execCommand(command, false, value)
}

export function HtmlEditor({
  name,
  label,
  defaultValue,
  placeholder,
  dir,
  tall,
  onChange,
}: {
  name: string
  label: string
  defaultValue?: string
  placeholder?: string
  dir?: "ltr" | "rtl"
  tall?: boolean
  onChange?: (html: string) => void
}) {
  const areaId = useId()
  const ref = useRef<HTMLDivElement>(null)
  const [html, setHtml] = useState(defaultValue || "")
  const [source, setSource] = useState(false)

  useEffect(() => {
    if (ref.current) ref.current.innerHTML = defaultValue || ""
  }, [defaultValue])

  function emit(next: string) {
    setHtml(next)
    onChange?.(next)
  }

  function syncFromEditor() {
    emit(ref.current?.innerHTML || "")
  }

  function syncFromSource(next: string) {
    emit(next)
    if (ref.current) ref.current.innerHTML = next
  }

  function addLink() {
    const url = window.prompt("Lien (https://…)", "https://")
    if (!url) return
    run("createLink", url)
    syncFromEditor()
  }

  function addImage() {
    const url = window.prompt("URL de l’image", "https://")
    if (!url?.trim()) return
    const markup = `<img src="${url.trim()}" alt="" />`
    const current = ref.current?.innerHTML || html
    if (current.includes("shop-ad__media")) {
      const next = current.replace(
        /<div class="shop-ad__media">[\s\S]*?<\/div>/,
        `<div class="shop-ad__media">${markup}</div>`,
      )
      syncFromSource(next)
      return
    }
    if (ref.current && !source) {
      ref.current.focus()
      run("insertHTML", markup)
      syncFromEditor()
      return
    }
    syncFromSource(`${current}${markup}`)
  }

  const btn =
    "inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-[#020d1e]"
  const minH = tall ? "min-h-[16rem]" : "min-h-[7.5rem]"

  return (
    <label className="block text-sm">
      <span className="mb-1 flex items-center justify-between text-xs text-slate-500">
        {label}
          <button
            type="button"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#fd5300]"
            onClick={() => {
              if (source && ref.current) ref.current.innerHTML = html
              setSource((open) => !open)
            }}
          >
          <Code className="h-3 w-3" />
          {source ? "Visuel" : "HTML"}
        </button>
      </span>
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center gap-0.5 border-b border-slate-100 bg-slate-50 px-1 py-1">
          <button type="button" className={btn} title="Gras" onMouseDown={(event) => { event.preventDefault(); run("bold"); syncFromEditor() }}>
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button type="button" className={btn} title="Italique" onMouseDown={(event) => { event.preventDefault(); run("italic"); syncFromEditor() }}>
            <Italic className="h-3.5 w-3.5" />
          </button>
          <button type="button" className={btn} title="Souligné" onMouseDown={(event) => { event.preventDefault(); run("underline"); syncFromEditor() }}>
            <Underline className="h-3.5 w-3.5" />
          </button>
          <button type="button" className={btn} title="Lien" onMouseDown={(event) => { event.preventDefault(); addLink() }}>
            <LinkIcon className="h-3.5 w-3.5" />
          </button>
          <button type="button" className={btn} title="Image" onMouseDown={(event) => { event.preventDefault(); addImage() }}>
            <ImagePlus className="h-3.5 w-3.5" />
          </button>
          <span className="mx-1 h-4 w-px bg-slate-200" />
          <button type="button" className="h-6 w-6 rounded-full bg-[#fd5300]" title="Orange" onMouseDown={(event) => { event.preventDefault(); run("foreColor", "#fd5300"); syncFromEditor() }} />
          <button type="button" className="h-6 w-6 rounded-full border border-slate-200 bg-white" title="Blanc" onMouseDown={(event) => { event.preventDefault(); run("foreColor", "#ffffff"); syncFromEditor() }} />
          <button type="button" className="h-6 w-6 rounded-full bg-[#020d1e]" title="Noir" onMouseDown={(event) => { event.preventDefault(); run("foreColor", "#020d1e"); syncFromEditor() }} />
        </div>
        {source ? (
          <textarea
            value={html}
            dir={dir}
            rows={tall ? 14 : 5}
            placeholder={placeholder}
            onChange={(event) => syncFromSource(event.target.value)}
            className={`${minH} w-full resize-y bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 outline-none`}
          />
        ) : (
          <div
            id={areaId}
            ref={ref}
            dir={dir}
            contentEditable
            suppressContentEditableWarning
            data-placeholder={placeholder || ""}
            onInput={syncFromEditor}
            onBlur={syncFromEditor}
            className={`announce-html-editor ${minH} px-3 py-2 text-sm text-[#020d1e] outline-none empty:before:text-slate-400 empty:before:content-[attr(data-placeholder)]`}
          />
        )}
      </div>
      <input type="hidden" name={name} value={html} />
    </label>
  )
}
