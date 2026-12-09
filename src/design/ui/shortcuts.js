// The keyboard: tools by letter (Shapr3D's and Fusion's where they agree),
// Esc to back out, Enter to finish, Delete, undo and redo, and numbers while
// drawing go to the sizes box.

import { useEffect } from "react";
import { newDraft } from "../viewport/drawing.js";
import { extrudeNow, textNow } from "./Tools.jsx";
import { startTyping } from "./DimensionInput.jsx";

const TOOL_KEYS = { l: "line", r: "rect", c: "circle", a: "arc", g: "polygon" };

const typingIn = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

export function useShortcuts(editor, viewport) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.defaultPrevented || typingIn(e.target)) return;
      const s = editor.get();
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (key === "Escape") {
        e.preventDefault();
        editor.escape();
        return;
      }
      // The quote panel open: its form has the keys.
      if (s.quote) return;
      if (mod && key === "z") {
        e.preventDefault();
        if (e.shiftKey) editor.redo();
        else editor.undo();
        return;
      }
      if (mod && key === "y") {
        e.preventDefault();
        editor.redo();
        return;
      }
      if (mod && key === "s") {
        e.preventDefault();
        editor.exportAs("json");
        return;
      }
      if (mod || e.altKey) return;
      if (/^[0-9.]$/.test(key) || key === "-") {
        if (startTyping(editor, key)) e.preventDefault();
        return;
      }
      switch (key) {
        case "Enter":
          if (s.sketch && s.draft?.kind === "line" && s.draft.points.length) editor.set({ draft: newDraft("line") });
          else if (s.extrude) editor.finishExtrude();
          else if (s.sketch) editor.finishSketch();
          else return;
          break;
        case "Delete":
        case "Backspace":
          if (!s.selection) return;
          editor.deleteSelection();
          break;
        case "v":
          editor.setTool(s.sketch ? "pointer" : "select");
          break;
        case "s":
          if (s.sketch) return;
          editor.beginSketch();
          break;
        case "e":
          extrudeNow(editor);
          break;
        case "m":
          editor.setTool(s.tool === "move" ? "select" : "move");
          break;
        case "b":
          editor.beginPlace({ kind: "shape", shape: "box" });
          break;
        case "p":
          editor.set({ library: !s.library });
          break;
        case "t":
          if (s.sketch) return;
          textNow(editor);
          break;
        case "f":
          viewport.current?.fit();
          break;
        case "h":
          viewport.current?.home();
          break;
        default:
          if (TOOL_KEYS[key]) editor.setTool(TOOL_KEYS[key]);
          else return;
      }
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editor, viewport]);
}
