// Asks for a design file to open (a .json saved from here, or a 3MF made here).

// Asks for a part made elsewhere to import (STL, 3MF or STEP).
export function chooseImportFile(editor) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".stl,.3mf,.step,.stp,.iges,.igs";
  input.style.display = "none";
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    input.remove();
    if (file) editor.importModel(file);
  });
  document.body.append(input);
  input.click();
}

export function chooseDesignFile(editor) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json,.3mf,application/json,model/3mf";
  input.style.display = "none";
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    input.remove();
    if (file) editor.openFile(file);
  });
  // Safari wants it in the page to open the picker.
  document.body.append(input);
  input.click();
}
