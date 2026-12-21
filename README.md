# Command Pocket

A clean, hierarchical command pocket for Visual Studio Code and compatible editors. Organize frequently used commands in nested groups and sub-groups, inherit working directories cleanly, reorder via drag and drop, and copy or run commands right from the Explorer sidebar.

![Command Pocket Demo](https://githubusercontent.com)

## Features

- **Nested Groups & Sub-groups**: Create groups and sub-groups at any depth to keep project commands organized.
- **Working Directory Inheritance**: Set a default working directory (`cwd`) on a group, and let child commands or sub-groups inherit it automatically—or override `cwd` on individual commands when needed.
- **Drag & Drop**: Drag commands or sub-groups to reorder items, move commands across groups, or restructure sub-groups.
- **One-Click Copy & Run**:
  - Click a command item to copy it to the clipboard.
  - Use the inline run/stop action on a command item to run or stop it in a dedicated VS Code terminal, and toggle between long-running and short-lived modes when needed.
- **Streamlined Context Menu**: Right-click items or groups for `Add`, `Edit`, `Set Working Directory`, `Toggle Running Mode`, and `Delete`.

## Installation

- **Cursor / Windsurf / VSCodium / Trae**: Search for **Command Pocket** directly in the Extensions sidebar and click **Install**.
- **Visual Studio Code**:
  1. Download the `.vsix` file from the **Open VSX Registry** (click the **Download** button on this page).
  2. Open VS Code and go to the **Extensions** view (`Ctrl+Shift+X` / `Cmd+Shift+X`).
  3. Click the **`...`** menu at the top-right of the Extensions sidebar and select **Install from VSIX...**.

## Usage

1. Open the **Command Pocket** view in the Explorer sidebar.
2. Click **`+`** in the view title bar to create a top-level group (optionally with a default working directory).
3. Click **`+`** or right-click a group to add a **Command** or a **Sub-group**.
4. Click a command to copy it, or click the run icon to execute it in the integrated terminal.

## License

This extension is licensed under the MIT License.
