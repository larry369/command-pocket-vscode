"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const path = __importStar(require("path"));
const vscode = __importStar(require("vscode"));
const PocketTreeProvider_1 = require("./PocketTreeProvider");
function isLongRunningCommand(cmd) {
    const normalized = cmd.trim().toLowerCase();
    return (/\b(start|dev|serve|watch|preview|up)\b/.test(normalized) ||
        /\b(vite|nodemon|webpack-dev-server)\b/.test(normalized));
}
function resolveCwd(cwd) {
    if (!cwd || !cwd.trim())
        return undefined;
    const trimmed = cwd.trim();
    if (path.isAbsolute(trimmed))
        return trimmed;
    const workspaceFolder = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    return workspaceFolder ? path.join(workspaceFolder, trimmed) : trimmed;
}
async function promptForCwd(currentCwd, isItemLevel = false) {
    const workspaceFolder = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    const choice = await vscode.window.showQuickPick([
        {
            label: '$(folder-opened) Pick Folder...',
            description: 'Browse and select a directory',
            action: 'pick'
        },
        {
            label: '$(edit) Type Path Manually...',
            description: currentCwd ? `Current: ${currentCwd}` : 'e.g., D:\\app\\web',
            action: 'type'
        },
        {
            label: isItemLevel
                ? '$(clear-all) Inherit from Group (Clear)'
                : '$(clear-all) Clear / No Cwd',
            description: isItemLevel
                ? 'Follow parent group working directory'
                : 'Use default workspace or terminal directory',
            action: 'clear'
        }
    ], {
        placeHolder: isItemLevel
            ? 'Working directory (leave cleared to inherit from group)'
            : 'Default working directory for this group'
    });
    if (!choice) {
        return currentCwd;
    }
    if (choice.action === 'clear') {
        return undefined;
    }
    if (choice.action === 'pick') {
        const uris = await vscode.window.showOpenDialog({
            canSelectFiles: false,
            canSelectFolders: true,
            canSelectMany: false,
            defaultUri: workspaceFolder ? vscode.Uri.file(workspaceFolder) : undefined,
            openLabel: 'Select Working Directory'
        });
        if (!uris || uris.length === 0) {
            return currentCwd;
        }
        return uris[0].fsPath;
    }
    const input = await vscode.window.showInputBox({
        prompt: 'Enter working directory (full path or path)',
        placeHolder: 'e.g., D:\\app\\web',
        value: currentCwd ?? ''
    });
    if (input === undefined) {
        return currentCwd;
    }
    return input.trim() || undefined;
}
function getShellIntegration(terminal) {
    return terminal.shellIntegration;
}
async function waitForShellIntegration(terminal, timeoutMs = 2500) {
    const existing = getShellIntegration(terminal);
    if (existing)
        return existing;
    const winWithShellChange = vscode.window;
    if (!winWithShellChange.onDidChangeTerminalShellIntegration) {
        return undefined;
    }
    return new Promise((resolve) => {
        let settled = false;
        let disposable;
        const timer = setTimeout(() => {
            if (!settled) {
                settled = true;
                disposable?.dispose();
                resolve(getShellIntegration(terminal));
            }
        }, timeoutMs);
        disposable = winWithShellChange.onDidChangeTerminalShellIntegration((e) => {
            if (e.terminal === terminal && !settled) {
                settled = true;
                clearTimeout(timer);
                disposable?.dispose();
                resolve(e.shellIntegration);
            }
        });
    });
}
function activate(context) {
    const provider = new PocketTreeProvider_1.PocketTreeProvider(context);
    const terminalMap = new Map();
    const executionToItemMap = new Map();
    const treeView = vscode.window.createTreeView('commandPocketView', {
        treeDataProvider: provider,
        dragAndDropController: provider
    });
    context.subscriptions.push(treeView);
    // 1. Add Group or Sub-group
    context.subscriptions.push(vscode.commands.registerCommand('commandPocket.addGroup', async (node) => {
        const parentGroupId = node && node.kind === 'group' ? node.group.id : undefined;
        const prompt = parentGroupId
            ? `Enter sub-group name inside "${node.kind === 'group' ? node.group.name : ''}"`
            : 'Enter group name (e.g., group)';
        const name = await vscode.window.showInputBox({
            prompt,
            placeHolder: 'Group name'
        });
        if (!name || !name.trim())
            return;
        const cwd = await promptForCwd(undefined, false);
        provider.addGroup(name.trim(), parentGroupId, cwd);
    }));
    // 2. Add Command or Sub-group inside a Group
    context.subscriptions.push(vscode.commands.registerCommand('commandPocket.addItem', async (node) => {
        if (!node || node.kind !== 'group')
            return;
        const picked = await vscode.window.showQuickPick([
            { label: '$(terminal) Command', value: 'command' },
            { label: '$(new-folder) Sub-group', value: 'group' }
        ], { placeHolder: `Add to "${node.group.name}"` });
        if (!picked)
            return;
        if (picked.value === 'group') {
            await vscode.commands.executeCommand('commandPocket.addGroup', node);
            return;
        }
        const content = await vscode.window.showInputBox({
            prompt: `Add command to "${node.group.name}"`,
            placeHolder: 'e.g., npm run start or git status'
        });
        if (!content || !content.trim())
            return;
        const trimmedContent = content.trim();
        const cwd = await promptForCwd(undefined, true);
        provider.addItem(node.group.id, {
            content: trimmedContent,
            cwd: cwd?.trim() || undefined,
            persistent: isLongRunningCommand(trimmedContent)
        });
    }));
    // 3. Copy
    context.subscriptions.push(vscode.commands.registerCommand('commandPocket.copyItem', async (node) => {
        if (!node || node.kind !== 'item')
            return;
        await vscode.env.clipboard.writeText(node.item.content);
        vscode.window.setStatusBarMessage(`$(check) Copied: ${node.item.content}`, 2500);
    }));
    // 4. Run Command
    context.subscriptions.push(vscode.commands.registerCommand('commandPocket.runCommand', async (node) => {
        if (!node || node.kind !== 'item')
            return;
        const { item, groupId } = node;
        const effectiveCwd = provider.getEffectiveCwd(groupId, item.cwd);
        const resolvedCwd = resolveCwd(effectiveCwd);
        let terminal = terminalMap.get(item.id);
        if (!terminal || terminal.exitStatus !== undefined) {
            terminal = vscode.window.createTerminal({
                name: `Command Pocket: ${item.content}`,
                cwd: resolvedCwd
            });
            terminalMap.set(item.id, terminal);
        }
        else if (resolvedCwd) {
            terminal.sendText(`cd "${resolvedCwd}"`, true);
        }
        terminal.show(true);
        provider.setRunning(item.id, true);
        const shellIntegration = await waitForShellIntegration(terminal);
        if (shellIntegration && !item.persistent) {
            const execution = shellIntegration.executeCommand(item.content);
            executionToItemMap.set(execution, item.id);
        }
        else {
            terminal.sendText(item.content, true);
        }
    }));
    // 5. Stop Command（只有按下停止按鈕才呼叫）
    context.subscriptions.push(vscode.commands.registerCommand('commandPocket.stopCommand', (node) => {
        if (!node || node.kind !== 'item')
            return;
        const terminal = terminalMap.get(node.item.id);
        if (terminal) {
            terminal.sendText('\u0003', false);
            if (process.platform === 'win32') {
                setTimeout(() => {
                    terminal.sendText('y', true);
                }, 250);
            }
        }
        provider.setRunning(node.item.id, false);
    }));
    // 6. Set Working Directory (Group or Command)
    context.subscriptions.push(vscode.commands.registerCommand('commandPocket.setCwd', async (node) => {
        if (!node)
            return;
        if (node.kind === 'group') {
            const newCwd = await promptForCwd(node.group.cwd, false);
            provider.editNode(node, node.group.name, newCwd);
        }
        else {
            const newCwd = await promptForCwd(node.item.cwd, true);
            provider.editNode(node, node.item.content, newCwd);
        }
    }));
    // 7. Edit & Delete
    context.subscriptions.push(vscode.commands.registerCommand('commandPocket.editNode', async (node) => {
        if (!node)
            return;
        const current = node.kind === 'group' ? node.group.name : node.item.content;
        const updatedContent = await vscode.window.showInputBox({
            prompt: node.kind === 'group' ? 'Edit group name' : 'Edit command',
            value: current
        });
        if (!updatedContent || !updatedContent.trim())
            return;
        if (node.kind === 'group') {
            const updatedCwd = await promptForCwd(node.group.cwd, false);
            provider.editNode(node, updatedContent.trim(), updatedCwd);
        }
        else {
            const updatedCwd = await promptForCwd(node.item.cwd, true);
            provider.editNode(node, updatedContent.trim(), updatedCwd);
        }
    }), vscode.commands.registerCommand('commandPocket.deleteNode', (node) => {
        if (!node)
            return;
        provider.deleteNode(node);
    }));
    // 8. Export Groups to JSON
    context.subscriptions.push(vscode.commands.registerCommand('commandPocket.exportGroups', async () => {
        const workspaceFolder = vscode.workspace.workspaceFolders?.[0]?.uri;
        const defaultUri = workspaceFolder
            ? vscode.Uri.joinPath(workspaceFolder, 'command-pocket-groups.json')
            : vscode.Uri.file('command-pocket-groups.json');
        const uri = await vscode.window.showSaveDialog({
            defaultUri,
            filters: { 'JSON Files': ['json'] },
            saveLabel: 'Export Groups'
        });
        if (!uri)
            return;
        const payload = {
            version: 1,
            exportedAt: new Date().toISOString(),
            groups: provider.exportGroupsData()
        };
        await vscode.workspace.fs.writeFile(uri, Buffer.from(JSON.stringify(payload, null, 2), 'utf8'));
        vscode.window.setStatusBarMessage(`$(check) Exported to ${uri.fsPath}`, 3000);
    }));
    // 9. Import Groups from JSON
    context.subscriptions.push(vscode.commands.registerCommand('commandPocket.importGroups', async () => {
        const uris = await vscode.window.showOpenDialog({
            canSelectFiles: true,
            canSelectFolders: false,
            canSelectMany: false,
            filters: { 'JSON Files': ['json'] },
            openLabel: 'Import Groups'
        });
        if (!uris || uris.length === 0)
            return;
        const modePick = await vscode.window.showQuickPick([
            {
                label: 'Merge (Append)',
                description: 'Keep existing groups and append imported ones',
                value: 'merge'
            },
            {
                label: 'Replace All',
                description: 'Overwrite current groups with imported data',
                value: 'replace'
            }
        ], { placeHolder: 'How should imported groups be applied?' });
        if (!modePick)
            return;
        try {
            const rawBytes = await vscode.workspace.fs.readFile(uris[0]);
            const parsed = JSON.parse(Buffer.from(rawBytes).toString('utf8'));
            const groupsCandidate = Array.isArray(parsed) ? parsed : parsed?.groups;
            const count = provider.importGroupsData(groupsCandidate, modePick.value);
            vscode.window.showInformationMessage(`Command Pocket: Imported ${count} group(s) (${modePick.value}).`);
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            vscode.window.showErrorMessage(`Command Pocket import failed: ${message}`);
        }
    }));
    // Reset running state when short-lived command finishes
    const winWithShellEvents = vscode.window;
    if (winWithShellEvents.onDidEndTerminalShellExecution) {
        context.subscriptions.push(winWithShellEvents.onDidEndTerminalShellExecution((e) => {
            const itemId = executionToItemMap.get(e.execution);
            if (itemId) {
                executionToItemMap.delete(e.execution);
                provider.setRunning(itemId, false);
            }
        }));
    }
    // Reset running state when terminal closes
    context.subscriptions.push(vscode.window.onDidCloseTerminal((closedTerminal) => {
        for (const [itemId, term] of terminalMap.entries()) {
            if (term === closedTerminal) {
                terminalMap.delete(itemId);
                provider.setRunning(itemId, false);
                break;
            }
        }
    }));
    context.subscriptions.push(vscode.commands.registerCommand('commandPocket.togglePersistent', (node) => {
        if (!node || node.kind !== 'item')
            return;
        const next = provider.togglePersistent(node.item.id);
        if (next !== undefined) {
            vscode.window.setStatusBarMessage(`Running mode: ${next ? 'Long-running' : 'Short-lived'}`, 2500);
        }
    }));
}
function deactivate() { }
//# sourceMappingURL=extension.js.map