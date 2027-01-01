import * as path from 'path';
import * as vscode from 'vscode';
import { PocketGroup, PocketItem } from '../types';

interface PackageJsonShape {
    name?: unknown;
    scripts?: Record<string, unknown>;
}

function isLongRunningScript(name: string, cmd: string): boolean {
    const text = `${name} ${cmd}`.toLowerCase();
    return (
        /\b(dev|start|serve|watch|preview|up)\b/.test(text) ||
        /\b(vite|nodemon|webpack-dev-server|next|nuxt|astro)\b/.test(text)
    );
}

function createId(prefix: string): string {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function toRelativeCwd(pkgDir: string): string | undefined {
    const wsFolder = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    if (!wsFolder) return pkgDir;

    const rel = path.relative(wsFolder, pkgDir);
    if (!rel || rel === '.') return undefined; // 根目錄直接沿用 workspace
    if (rel.startsWith('..') || path.isAbsolute(rel)) return pkgDir;
    return rel;
}

export async function pickPackageJsonUri(): Promise<vscode.Uri | undefined> {
    const candidates = await vscode.workspace.findFiles(
        '**/package.json',
        '**/node_modules/**',
        50
    );

    if (candidates.length === 1) {
        return candidates[0];
    }

    if (candidates.length > 1) {
        const picked = await vscode.window.showQuickPick(
            candidates.map((uri) => ({
                label: vscode.workspace.asRelativePath(uri, false),
                description: uri.fsPath,
                uri
            })),
            { placeHolder: 'Select a package.json to import scripts from' }
        );
        return picked?.uri;
    }

    const opened = await vscode.window.showOpenDialog({
        canSelectFiles: true,
        canSelectMany: false,
        filters: { 'package.json': ['json'] },
        openLabel: 'Select package.json'
    });
    return opened?.[0];
}

export async function buildGroupFromPackageJsonInteractive(
    pkgJsonUri: vscode.Uri
): Promise<PocketGroup | undefined> {
    const bytes = await vscode.workspace.fs.readFile(pkgJsonUri);
    let parsed: unknown;
    try {
        parsed = JSON.parse(Buffer.from(bytes).toString('utf8'));
    } catch {
        throw new Error('Invalid package.json syntax.');
    }

    const pkg = (parsed && typeof parsed === 'object' ? parsed : {}) as PackageJsonShape;
    const scripts = pkg.scripts;
    if (!scripts || typeof scripts !== 'object') {
        throw new Error('No "scripts" found in package.json.');
    }

    const entries = Object.entries(scripts).filter(
        (entry): entry is [string, string] =>
            typeof entry[1] === 'string' && entry[1].trim().length > 0
    );
    if (entries.length === 0) {
        throw new Error('No runnable scripts found in package.json.');
    }

    const picked = await vscode.window.showQuickPick(
        entries.map(([scriptName, rawCmd]) => ({
            label: scriptName,
            description: `npm run ${scriptName}`,
            detail: rawCmd,
            picked: true,
            scriptName,
            rawCmd
        })),
        {
            canPickMany: true,
            placeHolder: 'Select scripts to import into Command Pocket'
        }
    );

    if (!picked || picked.length === 0) {
        return undefined;
    }

    const pkgDir = path.dirname(pkgJsonUri.fsPath);
    const pkgName =
        typeof pkg.name === 'string' && pkg.name.trim()
            ? pkg.name.trim()
            : path.basename(pkgDir);
    const cwd = toRelativeCwd(pkgDir);

    const items: PocketItem[] = picked.map(({ scriptName, rawCmd }) => ({
        id: createId('cmd'),
        content: `npm run ${scriptName}`,
        cwd,
        persistent: isLongRunningScript(scriptName, rawCmd)
    }));

    return {
        id: createId('grp'),
        name: `scripts: ${pkgName}`,
        cwd,
        items
    } as PocketGroup;
}