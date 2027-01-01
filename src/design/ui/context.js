// The editor and the 3D view, for every panel.

import { createContext, useContext } from "react";
import { useStore } from "../state/store.js";

export const EditorContext = createContext(null);

export const useEditor = () => useContext(EditorContext).editor;
// A ref holding the Viewport once it's up (camera moves: fit, home).
export const useViewportRef = () => useContext(EditorContext).viewport;

export function useEditorState(selector) {
  const { editor } = useContext(EditorContext);
  return useStore(editor.store, selector);
}
