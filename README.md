# Command Pocket

A clean, hierarchical command pocket for Visual Studio Code and compatible editors. Organize frequently used commands in nested groups and sub-groups, inherit working directories cleanly, reorder via drag and drop, import project scripts, export/import your setup via JSON, and copy or run commands right from the Activity Bar.

## Features

- **Nested Groups & Sub-groups**: Create groups and sub-groups at any depth to keep project commands organized.
- **Working Directory Inheritance**: Set a default working directory (`cwd`) on a group, and let child commands or sub-groups inherit it automatically—or override `cwd` on individual commands when needed.
- **Import from Project (`package.json`)**: Quickly import npm scripts from your workspace `package.json` as `npm run <script>` shortcuts, keeping the sidebar clean and preserving chained commands (`&&`) across different shells.
- **Export & Import Groups (JSON)**: Export your command groups to a JSON file and import them on another machine to seamlessly reuse your setup.
- **Drag & Drop**: Drag commands or sub-groups to reorder items, move commands across groups, or restructure sub-groups.
- **One-Click Copy & Run**:
  - Click a command item to copy it to the clipboard.
  - Use the inline run/stop action on a command item to run or stop it in a dedicated VS Code terminal, and toggle between long-running and short-lived modes when needed.
- **Streamlined Context Menu**: Right-click items or groups for `Copy Command`, `Edit`, `Set Working Directory`, `Toggle Running Mode`, and `Delete`.

## Installation

- **Cursor / Windsurf / VSCodium / Trae**: Search for **Command Pocket** directly in the Extensions sidebar and click **Install**.
- **Visual Studio Code**:
  1. Download the `.vsix` file from the **Open VSX Registry** (click the **Download** button on this page).
  2. Open VS Code and go to the **Extensions** view (`Ctrl+Shift+X` / `Cmd+Shift+X`).
  3. Click the **`...`** menu at the top-right of the Extensions sidebar and select **Install from VSIX...**.

## Usage

1. Open the **Command Pocket** view in the Activity Bar.
2. Click **`+`** in the view title bar to create a top-level group (optionally with a default working directory).
3. Use the title bar icons to:
   - **Import from Project (`package.json`)**: Pick scripts from your project to add as a group.
   - **Export / Import Groups (JSON)**: Back up or transfer your setup across machines.
4. Click **`+`** or right-click a group to add a **Command** or a **Sub-group**.
5. Click a command to copy it, or click the run icon to execute it in the integrated terminal.

## Import & Export

- **Export Groups (JSON)**: Export your command groups to a JSON file to back up or move your setup to another machine.
- **Import Groups (JSON)**: Load a previously exported JSON file to reuse your groups across machines without losing your existing setup.
- **Import from Project (`package.json`)**: Select scripts from your project's `package.json` and import them as a group of `npm run <script>` shortcuts.

## Shell Compatibility Note

- Imported `package.json` scripts are saved as `npm run <script>` so chained commands using `&&` are handled properly by `npm` across Windows, macOS, and Linux.
- If you manually add custom commands containing `&&` on Windows, note that **Windows PowerShell 5.1** does not support `&&`. Consider wrapping them in an npm script, or using **PowerShell 7 (`pwsh`)** / **Git Bash** as your default VS Code terminal.

## License

This extension is licensed under the [MIT License](./LICENSE).