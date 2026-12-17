# Command Pocket

A clean, hierarchical command pocket for Visual Studio Code. Organize frequently used commands in nested groups and sub-groups, inherit working directories cleanly, reorder via drag and drop, and copy or run commands right from the Explorer sidebar.

![Command Pocket Demo](https://raw.githubusercontent.com/larry369/assets/main/extensions/command-pocket/readme/demo.gif)

## Features

- **Nested Groups & Sub-groups**: Create groups and sub-groups at any depth to keep project commands organized.
- **Working Directory Inheritance**: Set a default working directory (`cwd`) on a group, and let child commands or sub-groups inherit it automatically—or override `cwd` on individual commands when needed.
- **Drag & Drop**: Drag commands or sub-groups to reorder items, move commands across groups, or restructure sub-groups.
- **One-Click Copy & Run**:
  - Click a command item to copy it to the clipboard.
  - Use the inline run/stop action on a command item to run or stop it in a dedicated VS Code terminal, and toggle between long-running and short-lived modes when needed.
- **Streamlined Context Menu**: Right-click items or groups for `Add`, `Edit`, `Set Working Directory`, `Toggle Running Mode`, and `Delete`.

## Usage

1. Open the **Command Pocket** view in the Explorer sidebar.
2. Click **`+`** in the view title bar to create a top-level group (optionally with a default working directory).
3. Click **`+`** or right-click a group to add a **Command** or a **Sub-group**.
4. Click a command to copy it, or click the run icon to execute it in the integrated terminal.

## License

This extension is licensed under the [MIT License](LICENSE).